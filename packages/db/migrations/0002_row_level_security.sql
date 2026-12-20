-- Customer data walls. The app runs every request as keyhold_app inside a transaction that
-- sets app.org_id; policies then hide every other organization's rows.
-- An unset or empty app.org_id matches nothing, so a missed wrapper fails closed.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'keyhold_app') THEN
    CREATE ROLE keyhold_app NOLOGIN;
  END IF;
END $$;
GRANT keyhold_app TO CURRENT_USER;
GRANT USAGE ON SCHEMA public TO keyhold_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO keyhold_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO keyhold_app;

CREATE FUNCTION app_org_id() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT NULLIF(current_setting('app.org_id', true), '')::uuid $$;
CREATE FUNCTION app_user_id() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['memberships','id_counters','owners','properties','property_owners','tenants','dashboard_layouts'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY org_isolation ON %I USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id())', t);
  END LOOP;
END $$;

-- An organization row is visible only to itself.
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;
CREATE POLICY org_self ON organizations USING (id = app_org_id()) WITH CHECK (id = app_org_id());

-- People: you see yourself and members of the current organization. Not forced, so the
-- system connection can look a person up by email when they sign in.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_visible ON users USING (
  id = app_user_id()
  OR EXISTS (SELECT 1 FROM memberships m WHERE m.user_id = users.id AND m.org_id = app_org_id())
);

-- Signing in: a person can list their own memberships, and the organizations they belong to,
-- before an organization is chosen.
CREATE POLICY own_memberships ON memberships FOR SELECT USING (user_id = app_user_id());
CREATE POLICY member_orgs ON organizations FOR SELECT USING (
  EXISTS (SELECT 1 FROM memberships m WHERE m.org_id = organizations.id AND m.user_id = app_user_id())
);

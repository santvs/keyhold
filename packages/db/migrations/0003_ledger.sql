-- Double entry ledger. The legacy app's 16 LedgerTransaction types become entry kinds whose lines
-- always balance; the database refuses an entry that does not, and lines can never be edited.

-- Foreign key checks ignore row level security, so ledger rows reference (org_id, id) pairs:
-- an entry can only point at a property, tenant or owner in its own organization.
ALTER TABLE properties ADD CONSTRAINT properties_org_id_id_key UNIQUE (org_id, id);
ALTER TABLE tenants ADD CONSTRAINT tenants_org_id_id_key UNIQUE (org_id, id);

CREATE TYPE ledger_kind AS ENUM (
  'rent_collected', 'late_fee', 'pet_fee', 'security_deposit', 'other_income', 'fee_payment_received',
  'management_fee', 'leasing_fee', 'maintenance_bill', 'repair_cost', 'insurance', 'utilities', 'other_expense',
  'owner_draw', 'owner_disbursement', 'owner_refund'
);
CREATE TYPE entry_status AS ENUM ('posted', 'void');

CREATE TABLE journal_entries (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id            uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  display_id        text NOT NULL,
  kind              ledger_kind NOT NULL,
  entry_date        date NOT NULL,
  period_year       integer NOT NULL CHECK (period_year BETWEEN 2000 AND 2100),
  period_month      integer NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  property_id       uuid NOT NULL,
  tenant_id         uuid,
  memo              text,
  reference_no      text,
  status            entry_status NOT NULL DEFAULT 'posted',
  reverses_entry_id uuid REFERENCES journal_entries(id),
  void_reason       text,
  voided_by         uuid REFERENCES users(id),
  voided_at         timestamptz,
  idempotency_key   text,
  created_by        uuid NOT NULL REFERENCES users(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, display_id),
  UNIQUE (org_id, idempotency_key),
  FOREIGN KEY (org_id, property_id) REFERENCES properties (org_id, id),
  FOREIGN KEY (org_id, tenant_id) REFERENCES tenants (org_id, id)
);
CREATE INDEX journal_entries_property_period_idx ON journal_entries (org_id, property_id, period_year, period_month);

CREATE TABLE journal_lines (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  entry_id      uuid NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  account       text NOT NULL CHECK (account IN (
    'cash', 'deposits_held', 'owner_contributions', 'owner_distributions',
    'rent_income', 'late_fee_income', 'pet_fee_income', 'other_income',
    'management_fees', 'leasing_fees', 'maintenance', 'repairs', 'insurance', 'utilities', 'other_expenses')),
  debit_cents   integer NOT NULL DEFAULT 0 CHECK (debit_cents >= 0),
  credit_cents  integer NOT NULL DEFAULT 0 CHECK (credit_cents >= 0),
  CHECK ((debit_cents = 0) <> (credit_cents = 0))
);
CREATE INDEX journal_lines_entry_idx ON journal_lines (entry_id);

-- Checked at commit, so an entry and its lines can be written in any order inside one transaction.
CREATE FUNCTION check_entry_balances() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE e uuid := COALESCE(NEW.entry_id, OLD.entry_id); d bigint; c bigint; n int;
BEGIN
  SELECT COALESCE(sum(debit_cents), 0), COALESCE(sum(credit_cents), 0), count(*) INTO d, c, n FROM journal_lines WHERE entry_id = e;
  IF n < 2 OR d <> c THEN
    RAISE EXCEPTION 'Journal entry % does not balance (debits %, credits %, lines %)', e, d, c, n;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_lines_balance AFTER INSERT ON journal_lines
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_entry_balances();

CREATE FUNCTION check_entry_has_lines() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM journal_lines WHERE entry_id = NEW.id) THEN
    RAISE EXCEPTION 'Journal entry % does not balance (no lines)', NEW.id;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_entries_have_lines AFTER INSERT ON journal_entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_entry_has_lines();

ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries FORCE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON journal_entries USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());
ALTER TABLE journal_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_lines FORCE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON journal_lines USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());

-- History is permanent: lines are never changed or removed, entries are voided, not deleted.
GRANT SELECT, INSERT ON journal_lines TO keyhold_app;
REVOKE UPDATE, DELETE ON journal_lines FROM keyhold_app;
GRANT SELECT, INSERT, UPDATE ON journal_entries TO keyhold_app;
REVOKE DELETE ON journal_entries FROM keyhold_app;

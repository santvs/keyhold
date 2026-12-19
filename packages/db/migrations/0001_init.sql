-- Core tables for Phase 0. Every customer owned table carries org_id.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE member_role AS ENUM ('admin', 'manager', 'staff', 'owner', 'tenant', 'vendor');
CREATE TYPE property_type AS ENUM ('house', 'apartment', 'condo', 'townhouse', 'other');
CREATE TYPE property_status AS ENUM ('available', 'occupied', 'maintenance');
CREATE TYPE tenant_status AS ENUM ('pending', 'active', 'inactive', 'evicted');

CREATE TABLE organizations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  timezone    text NOT NULL DEFAULT 'America/Los_Angeles',
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- People are global: one login can belong to several organizations.
CREATE TABLE users (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL UNIQUE,
  first_name  text NOT NULL,
  last_name   text NOT NULL,
  phone       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE memberships (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        member_role NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, user_id)
);

-- Atomic counters behind display numbers such as PROP-2026-0001 (ported from harvinproperties-app Counter.js).
CREATE TABLE id_counters (
  org_id  uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  key     text NOT NULL,
  seq     integer NOT NULL DEFAULT 0,
  PRIMARY KEY (org_id, key)
);

CREATE TABLE owners (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  display_id    text NOT NULL,
  first_name    text NOT NULL,
  last_name     text NOT NULL,
  email         text,
  phone         text,
  company_name  text,
  user_id       uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, display_id)
);

CREATE TABLE properties (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  display_id  text NOT NULL,
  street      text NOT NULL,
  city        text NOT NULL,
  state       text NOT NULL,
  zipcode     text NOT NULL,
  type        property_type NOT NULL DEFAULT 'house',
  bedrooms    integer NOT NULL DEFAULT 1,
  bathrooms   numeric(3,1) NOT NULL DEFAULT 1,
  sqft        integer,
  rent_cents  integer CHECK (rent_cents >= 0),
  status      property_status NOT NULL DEFAULT 'available',
  details     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, display_id)
);
CREATE INDEX properties_org_status_idx ON properties (org_id, status);

-- Multi owner support (harvinproperties-app PropertyListing.owners[]), with share in basis points.
CREATE TABLE property_owners (
  org_id       uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  property_id  uuid NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  owner_id     uuid NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  share_bps    integer NOT NULL DEFAULT 10000 CHECK (share_bps BETWEEN 1 AND 10000),
  PRIMARY KEY (property_id, owner_id)
);

CREATE TABLE tenants (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  display_id   text NOT NULL,
  first_name   text NOT NULL,
  last_name    text NOT NULL,
  email        text NOT NULL,
  phone        text,
  property_id  uuid REFERENCES properties(id) ON DELETE SET NULL,
  status       tenant_status NOT NULL DEFAULT 'pending',
  user_id      uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, display_id),
  UNIQUE (org_id, email)
);

-- Per person dashboard tile layouts (the hybrid design's Edit mode).
CREATE TABLE dashboard_layouts (
  org_id      uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        member_role NOT NULL,
  tiles       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, user_id, role)
);

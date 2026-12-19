# Keyhold technical architecture

Dec 19, 2026 · Santosh

Keyhold should start as a **modular monolith in TypeScript**: one API and one worker, split into domain modules with strict boundaries, so any module can become its own service later without a rewrite. It reuses the product thinking and much of the UI from harvinproperties-app, but moves money and multi-tenant data onto PostgreSQL.

## Key decisions

| Area | Decision | Why |
| --- | --- | --- |
| Shape | Modular monolith in a pnpm + Turborepo monorepo | One developer can ship fast; modules can be pulled out later |
| Language | TypeScript everywhere, shared Zod schemas | One set of types from database to screen |
| Database | PostgreSQL with row level security; Drizzle ORM | Money needs real transactions; every row is fenced to one customer |
| Customers | Organization per customer; every row carries org\_id | Clean multi tenancy from day one |
| Sign in | Managed auth provider with organizations and invites (for example Clerk) | Invites, magic links and MFA without building them |
| Money | Stripe Billing for subscriptions; Stripe Connect for rent and payouts; internal double entry ledger | Keyhold never holds funds; books always balance |
| Background work | Redis + BullMQ worker, outbox table for domain events | Reminders, late fees, statements and AI briefs run reliably |
| AI | One AI module calling the Claude API, with permission checked tools | Answers only from data the user can see; people approve every action |
| Frontend | React + Vite portal driven by a module and tile registry; separate static marketing site | Every section appears in navigation, More and Add tile automatically |
| Hosting | Railway first, with a clear path to AWS or Google Cloud | Cheap and simple now, no lock in later |

## Goals and constraints

The architecture has to let one developer ship a paid product within months, then grow to thousands of customers without a rewrite.

**Goals**

- Many customers on one system, each fully walled off from the others
- Four roles in one app: manager, owner, tenant and vendor, each seeing only their own homes
- Money handled correctly: every dollar traceable, books that always balance
- New sections plug in once and appear in navigation, More and Add tile automatically
- Self serve from sign up to first rent payment, with no one from Keyhold involved
- An AI assistant that only uses data the person is allowed to see

**Constraints**

- One developer today, working part time, so fewer moving parts beats perfect separation
- Reuse what already works in harvinproperties-app: React, Express, Railway, Tigris storage, the ledger and messaging designs
- Low running cost until revenue arrives; no service that bills hundreds a month on day one
- Rent money must never sit in a Keyhold bank account; a licensed payments provider holds it

## System overview

![One modular API and a worker sit at the center of Keyhold](images/system-overview.png)

The portal and marketing site reach one API through the edge layer. The API and the worker share the same code, database and Redis, and pass work to each other through queued jobs. Every outside service sits behind one module, so swapping a provider touches one place.

## Repository layout

One repository, managed with pnpm workspaces and Turborepo, holds every app and shared package so a change to a type is caught everywhere at once.

```
keyhold/
  apps/
    web/        Portal: React + Vite + TypeScript, TanStack Router and Query
    site/       Marketing site: static pages, pricing, sign up (Astro)
    api/        Express + TypeScript: HTTP layer, auth, webhooks
    worker/     BullMQ jobs and schedules, same modules as api
    mobile/     Later: native shell around the portal
  modules/      One folder per domain, used by api and worker
    identity/  portfolio/  leasing/  residents/  charges/
    payments/  ledger/  maintenance/  messaging/  documents/
    listings/  insights/  ai/  subscriptions/  dashboard/  platform/
  packages/
    db/         Drizzle schema, migrations, row level security policies
    contracts/  Zod schemas shared by api and web; OpenAPI generated from them
    sdk/        Typed API client for web and mobile
    ui/         Design system: tokens, components, tile frame, icons
    config/     Shared TypeScript, lint and test settings
  infra/        Railway and Docker config, seed data, scripts
```

Each module folder has the same shape: `routes.ts` (HTTP), `service.ts` (the only public entry point), `repo.ts` (its tables), `events.ts` (what it publishes and listens to), `jobs.ts`, and `ui/` for its screens, tile and nav entry.

## Domain modules and boundaries

Each module owns its own tables and exposes one service interface; other modules call that interface or react to its events, and never read its tables directly.

| Module | Owns | Publishes events like | Comes from today |
| --- | --- | --- | --- |
| Identity | Users, organizations, memberships, roles, invites | MemberInvited, MemberJoined | AuthContext, UsersPanel |
| Portfolio | Properties, units, owners, ownership shares | PropertyAdded, OwnerLinked | PropertiesPanel, LandlordsPanel |
| Residents | Tenants, households, contacts | TenantMovedIn, TenantMovedOut | TenantsPanel |
| Leasing | Applications, leases, renewals, templates, signatures | LeaseSigned, LeaseEnding | LeaseBuilderPanel, ContractBuilderPanel |
| Rent charges | Rent schedules, charges, late fees, deposits | ChargePosted, ChargeOverdue | Rent schedule system |
| Payments | Payment methods, Stripe accounts, transfers, payouts | PaymentSucceeded, PaymentFailed, PayoutSent | PendingPaymentsPanel |
| Ledger | Accounts, journal entries, balances, statements | StatementReady | LedgerTransaction, LedgerPanel, OwnerFinancePanel |
| Maintenance | Requests, work orders, vendors, quotes, approvals | RequestOpened, QuoteNeedsApproval | AdminMaintenancePanel, MaintenanceReceipts |
| Messaging | Threads, messages, notification preferences | MessagePosted | MessageThread, Message, MessagesPanel |
| Documents | Files, folders, inspections, generated PDFs | DocumentAdded | ManagerDocumentsPanel, InspectionReportBuilder |
| Listings | Listings, syndication, leads, campaigns | LeadReceived | CampaignsPanel, Zillow plans |
| Insights | Read models, reports, analytics | none | ReportsPanel, AnalyticsPanel |
| AI | Assistant, briefs, drafts, usage metering | BriefReady | new |
| Subscriptions | Plans, entitlements, Keyhold billing | PlanChanged, TrialEnding | new |
| Dashboard | Tile registry, per user layouts | none | new |
| Platform | Audit log, feature flags, search, jobs, outbox | none | partly new |

**Rules that keep it modular**

1. A module may import another module’s `service.ts` and event types only. A lint rule blocks anything else.
2. Writes that touch two modules go through events, not shared transactions, except Payments to Ledger, which must post in the same transaction.
3. Insights may read from every module, but only through read models built from events.
4. A module that later needs to scale on its own (Payments, AI, Messaging are the likely first) moves to its own service behind the same interface.

## Accounts, multi tenancy and permissions

Every paying customer is an **organization**, every row carries its `org_id`, and the database itself refuses to return another organization’s rows.

- **Organization**: a landlord or a management company. Harvin Properties becomes the first one.
- **Membership**: links a person to an organization with a role. One person can belong to several organizations, for example an owner whose homes are run by two managers.
- **Roles**: admin, manager, staff, owner, tenant, vendor.
- **Scope**: on top of the role, each membership lists what it can see. An owner sees their properties; a tenant sees their lease and unit; a vendor sees work orders assigned to them.

**How it is enforced, in three layers**

1. The auth provider signs a token with the user and active organization.
2. The API turns it into a request context `{userId, orgId, role, scope}`, and every service call takes that context. Permission checks live in one `can(context, action, resource)` function per module.
3. PostgreSQL row level security uses `org_id` set on each connection, so a missed check in code still cannot leak another customer’s data.

Human readable IDs from today (OWN-, PROP-, TEN-) stay as display numbers, unique per organization; UUIDs are the real keys.

## Data model and storage

PostgreSQL replaces MongoDB for Keyhold, because rent, ledgers and permissions are relational data that need real transactions and database enforced walls between customers.

**Core tables, by module**

- Identity: `organizations`, `users`, `memberships`, `invites`
- Portfolio: `properties`, `units`, `owners`, `ownerships` (who owns what share of which property)
- Residents and leasing: `tenants`, `households`, `leases`, `lease_parties`, `lease_documents`
- Money: `charges`, `payments`, `ledger_accounts`, `journal_entries`, `journal_lines`, `payouts`
- Maintenance: `requests`, `work_orders`, `vendors`, `quotes`, `approvals`
- Messaging: `threads`, `thread_members`, `messages`
- Platform: `audit_events`, `outbox_events`, `feature_flags`, `dashboard_layouts`

**Conventions**

- UUID primary keys, `org_id` on every table, `created_at`, `updated_at`, `deleted_at` (soft delete)
- Money stored as integer cents with a currency code, never floats
- Rent periods stored as `year` and `month` columns, the same rule that already avoids time zone bugs today
- Schema changes only through Drizzle migrations, reviewed in pull requests
- Point in time recovery on the database, plus a nightly export to object storage

**Other stores**

| Store | Used for |
| --- | --- |
| Object storage (Tigris S3, kept from today) | Photos, leases, PDFs, inspection reports; private bucket, short lived signed links instead of the current image proxy |
| Redis | Job queues, caching, rate limits |
| pgvector inside PostgreSQL | Searchable chunks of leases and documents for the AI assistant |
| Browser storage (IndexedDB, kept from today) | Offline drafts of inspection reports |

## Payments, ledger and subscriptions

Two separate money flows run through Stripe: customers paying Keyhold for the software, and tenants paying rent that goes to owners and managers. Keyhold never holds rent in its own account.

**Keyhold subscriptions (Stripe Billing)**

- Plans: Solo (free), Landlord, Portfolio and Manager, monthly or yearly
- The Manager plan reports its home count to Stripe once a day as metered usage, so the price follows the portfolio
- The Subscriptions module turns the active plan into **entitlements**: home limits, AI question limits, features such as owner payouts. Every module checks entitlements, never plan names
- Trials, plan changes, failed card retries and invoices are handled by Stripe; the app listens to its webhooks

**Rent and payouts (Stripe Connect)**

- Each organization gets its own connected Stripe account, verified by Stripe
- Tenants link a bank account and pay by bank transfer, or by card with the card fee passed on
- Rent settles into the organization’s account. For managers, payouts to owners follow the owner statement
- Keyhold’s $2 bank payment fee on the free plan is taken as a platform fee on the transfer

**The ledger**

- Double entry: every event writes balanced lines (rent charged, rent paid, fee, repair cost, owner payout), so totals always tie out
- The 15 transaction types from today’s LedgerTransaction become templates that produce these entries
- Entries are never edited or deleted; mistakes are fixed with a reversing entry
- Every payment carries an idempotency key, so a webhook delivered twice posts once
- A nightly job compares the ledger with Stripe and flags any difference

**Open question for managers:** Washington expects property managers to keep client money in a trust account. Confirm with a lawyer or accountant whether Stripe Connect accounts satisfy that for your customers, or whether managers need to connect their own trust bank account for payouts.

## AI services

All AI goes through one AI module that calls the Claude API from the server, so keys, limits, logging and permissions live in one place.

| Feature | Model | When it runs |
| --- | --- | --- |
| Repair triage from text and photos | Claude Haiku | When a tenant submits a request |
| Drafted reminders and replies | Claude Haiku | When a manager opens the draft |
| Lease summary in plain words | Claude Sonnet | Once, when a lease is uploaded or signed; saved |
| Morning brief and “why net changed” | Claude Sonnet | Nightly job, saved for the dashboard tile |
| Ask Keyhold | Claude Sonnet | On demand |

**How it stays safe**

- The assistant never queries the database directly. It calls a small set of tools such as `getLedger`, `getLease` and `listWorkOrders`, and each tool runs with the asking user’s context, so it can only see what that user can see
- Lease and document answers use passages retrieved from that organization’s own documents only
- The AI drafts; a person sends. It cannot send messages, approve quotes or move money
- No tenant screening or approve and deny decisions by AI, to stay clear of fair housing problems
- Prompts are versioned files in the repository, so changes are reviewed like code
- Every call records organization, feature, model and tokens, which feeds plan limits (5 questions a month on Solo) and cost tracking

## Background jobs, events and notifications

Anything slow, scheduled or triggered by another module runs in the worker, so web requests stay fast and nothing is lost if a step fails.

**Events**

- A module that changes data also writes an event row to the **outbox** in the same database transaction
- The worker reads the outbox and hands each event to the modules that listen for it, with retries
- Example: PaymentSucceeded posts to the ledger, marks the charge paid, sends the receipt, and updates the dashboard tiles

**Scheduled jobs**

| Job | When |
| --- | --- |
| Create next month’s rent charges | 1st of the month, per organization’s time zone |
| Rent reminders | 3 days before due, on the due date |
| Late fees and late notices | After each lease’s grace period |
| Owner statements and payouts | Monthly, on each organization’s chosen day |
| AI morning brief | 6 am in each organization’s time zone |
| Ledger and Stripe reconciliation | Nightly |
| Report Manager plan home counts to Stripe | Daily |

**Notifications**

- One Notifications service inside Messaging decides who hears about what, honoring each person’s preferences
- Channels: in app, email (Plunk today, or Postmark), text (Twilio), and push once the mobile app exists
- Templates are versioned files; every notification sent is logged

## Frontend architecture

The portal is one React app whose navigation, More screen and Add tile list are all generated from a single registry that each module fills in.

**The module registry**

Each module’s `ui/` folder exports one entry:

```ts
export const maintenance: ModuleEntry = {
  id: 'maintenance',
  label: { manager: 'Work orders', owner: 'Maintenance', tenant: 'Repairs' },
  icon: 'wrench',
  group: 'Operations',
  roles: ['admin', 'manager', 'owner', 'tenant', 'vendor'],
  entitlement: null,               // or 'ownerPayouts', 'inspections', ...
  route: lazy(() => import('./WorkOrdersScreen')),
  tiles: [{ id: 'maintenance', sizes: ['s', 'w'], tone: 'repairs',
            component: lazy(() => import('./WorkOrdersTile')) }],
};
```

The app filters the registry by role and plan, then builds the side menu, the bottom tabs, More and Add tile from it. A new section is one entry; nothing else changes.

**Dashboard**

- Each person’s layout (tile id, size, order) is saved per role in `dashboard_layouts`, with role defaults for new users
- Tiles fetch their own small summary endpoint, so one slow tile never blocks the rest

**Shared pieces**

- `packages/ui`: design tokens (navy and brass, the muted meaning colours, type scale), components (ModalShell becomes Sheet, the live search picker rule for lists over 5 items, Tile frame) and the motion rules
- `packages/sdk`: a typed client generated from the API contracts; TanStack Query for caching
- The mobile conventions already in use stay: sticky top bar, bottom navigation, 44 px touch targets, 16 px inputs

**Other clients**

- Marketing site: a separate static site for speed and search ranking; sign up hands off to the portal
- Mobile: start as an installable web app; later wrap the same code in a native shell (Capacitor) for app stores, push and home screen widgets

## Infrastructure and scaling stages

Start small on Railway and grow in three stages; each stage is triggered by load or customer count, not by a date.

| Stage | Trigger | Setup |
| --- | --- | --- |
| 1. Launch | Up to about 500 organizations | Railway: API (2 instances), worker, managed database, Redis; Tigris storage; Cloudflare for DNS, CDN and firewall; static sites on a CDN |
| 2. Growth | Slow pages, long queues, or bigger customers | A database read replica for reports and Insights; separate worker pools for payments, notifications and AI; cache dashboard tile summaries |
| 3. Scale | Thousands of organizations or compliance demands | Move containers to AWS or Google Cloud; managed database with high availability; pull Payments, AI or Messaging out as their own services behind the same interfaces |

**Environments**

- Production, staging, and a short lived preview environment for every pull request (Railway supports this)
- Each environment has its own database, Stripe test account and keys
- Secrets live in the platform’s secret store, never in the repository

**Keeping it portable**

- Every app ships as a Docker image, so leaving Railway is a hosting change, not a code change
- Outside services are reached only through their owning module, so a provider swap touches one folder

## Security and compliance

The biggest risks are one customer seeing another’s data and money going to the wrong place, so those get defenses in more than one layer.

- **Data walls**: organization checks in code, plus database level enforcement (row level security on Postgres, or a required organization filter if Mongo stays)
- **No sensitive numbers stored**: bank and card details stay at Stripe; screening reports stay with the screening provider; Keyhold keeps only references
- **Sign in**: managed auth with multi factor for managers and admins, magic links for tenants and owners, short sessions on shared devices
- **Audit log**: every change to money, leases, permissions and payouts records who, what, when and from where; nobody can edit it
- **Files**: private bucket, signed links that expire in minutes, file type checks and a virus scan on upload
- **API**: rate limits per user and organization, input validation from the shared schemas, webhook signatures checked
- **Encryption**: HTTPS everywhere; encrypted database and backups
- **Privacy**: export and delete a person’s data on request (California and Washington privacy laws)
- **Later**: a SOC 2 audit once larger management companies ask for it

## Observability, testing and delivery

Every change goes through automated checks and a preview environment before it reaches customers, and every error in production is tied to an organization and a request.

**Seeing what happens**

- Error tracking with Sentry on web, API and worker
- Structured logs and traces (OpenTelemetry) tagged with organization, user and request ID
- Uptime checks on sign in, the API and payment webhooks; alerts for failed jobs, failed payouts and reconciliation differences
- A simple internal admin view of queues, failed jobs and Stripe webhook status

**Testing**

- Unit tests with Vitest for services and permission rules
- Integration tests against a real database in a container, including a test that one organization can never read another’s rows
- End to end tests with Playwright for sign up, pay rent, report a repair and the owner statement
- Ledger tests that every transaction type balances

**Delivery**

- GitHub Actions: type check, lint (including the module boundary rule), tests, build
- Preview environment per pull request; merge to main deploys staging; a tagged release deploys production
- Database migrations run automatically before the new version starts
- Feature flags to turn new sections on for Harvin Properties first, then everyone
- This replaces today’s step of committing the built `dist/` folder: the platform builds from source

## Migrating from harvinproperties-app

Keyhold is a new repository, and harvinproperties-app keeps running the public Harvin Properties site; Harvin’s portal data moves into Keyhold as its first customer.

**What carries over**

| From harvinproperties-app | Into Keyhold |
| --- | --- |
| Ledger design and its 15 transaction types | Ledger module templates, now double entry |
| Rent schedule matched by month and year | Rent charges module, same rule |
| MessageThread, Message, MessagesPanel | Messaging module and screens |
| Human readable IDs (OWN-, PROP-, TEN-) | Display numbers per organization |
| ModalShell, live search picker, mobile shell rules | packages/ui |
| Lease builder, contract builder, inspection report builder | Leasing and Documents modules |
| Tigris storage and the image proxy | Same bucket, signed links instead of the proxy |
| Plunk email | Notifications, behind a provider switch |

**What stays behind**: the public website pages, the admin analytics for harvinproperties.com, buyer marketing campaigns.

**Steps**

1. Build Keyhold alongside the current app; nothing changes for current users yet
2. Write a one time import script from the current MongoDB collections into Keyhold’s organization, properties, tenants, leases and ledger, checking that every balance matches
3. Run the import into staging and compare owner statements side by side for two months of history
4. Invite Harvin’s owners and tenants to Keyhold, run both for one rent cycle, then switch the portal links on harvinproperties.com to the Keyhold domain
5. Turn off the old portal routes

## Build phases and milestones

![Keyhold roadmap: 5 phases, 3 checkpoints](images/roadmap.png)

Each phase ends at a checkpoint that must pass before the next starts, so Harvin Properties tests every money flow before anyone else pays for Keyhold.

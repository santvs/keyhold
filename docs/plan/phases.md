# Keyhold build plan

Keyhold is built in five phases. Each phase ends at a gate that must pass before the next one starts, so every money flow is proven on Evergreen Rentals' own homes before outside customers pay for it.

Legacy feature audit: [legacy-audit.md](legacy-audit.md). Architecture: [docs/architecture.md](../architecture.md). Visual direction: [docs/design](../design) (the hybrid dashboard, `01-portal-hybrid-dashboard.html`, is the chosen design; `02-marketing-home.html` is the public site).

## How every phase is built

- **Test first.** Each feature starts with a failing test (Vitest), then the code. Money and permission rules get tests before anything else.
- **Real database in tests.** Integration tests run against a real PostgreSQL, never mocks, and every module has a test proving one organization cannot see another's rows.
- **Verify before done.** A task is done only when `pnpm test`, `pnpm typecheck` and `pnpm build` pass and the screen has been looked at in a browser (Playwright end to end tests from Phase 1).
- **Port, don't copy.** Logic from the legacy app is ported to TypeScript with tests that pin its current behavior first, then cleaned up (integer cents, organization scoping, no time zone drift).
- **Motion.** Follow the motion rules in `packages/ui`: one staggered entrance per screen, counting numbers and drawn rings on first load, sheets that slide, a pop when a tile is added, and everything off under "reduce motion".

## Phases at a glance

| Phase | Goal | Rough length (one full time developer) | Gate to move on |
| --- | --- | --- | --- |
| 0 Foundations | Repo, database with data walls, API skeleton, portal shell with tile dashboard | 3 weeks | Isolation tests pass; portal shell runs |
| 1 Core for landlords | Homes, tenants, leases, rent, ledger, payments, repairs, messages | 8 weeks | The pilot customer collects one month of rent in Keyhold |
| 2 Owners and managers | Owner portal, statements, payouts, Manager plan, lease builder, e signatures, inspections | 6 weeks | Owner statements match the old app for two months |
| 3 Public launch | Marketing site, self serve sign up, billing, imports, AI assistant, help | 4 weeks | First 10 paying customers beyond the pilot customer |
| 4 Scale | Performance, analytics, integrations, native app | Ongoing | Driven by load and customer asks |

Part time, roughly double the lengths.

---

## Phase 0: Foundations

**Goal:** a working skeleton where every later feature plugs in, with customer data walls proven by tests.

| Area | Work | Legacy source to reuse |
| --- | --- | --- |
| Repo | pnpm workspaces + Turborepo; `apps/api`, `apps/web`, `packages/db`, `packages/contracts`, `packages/ui`; shared TypeScript config; CI workflow | n/a |
| Database | Drizzle schema: organizations, users, memberships, owners, properties, tenants; row level security on every table; `keyhold_app` limited role | `models/User.js`, `Landlord.js`, `PropertyListing.js`, `Tenant.js` (fields) |
| Display IDs | OWN-, PROP-, TEN- numbers per organization and year from an atomic counter | `models/Counter.js` (`nextSequence`) |
| API | Express in TypeScript; request context `{userId, orgId, role}`; `withOrg` transaction wrapper; health and properties endpoints; error handling | `middleware/auth.js`, `requireRole.js` (become context + `can()` checks) |
| Auth (dev) | Signed development tokens so the app runs before the auth provider is chosen | `middleware/auth.js` |
| Portal shell | React + Vite; design tokens (navy and brass, meaning colours); module registry driving side menu, bottom tabs, More and Add tile; tile dashboard with edit mode, sizes and saved layout; animations | `client/src/components/PortalShell.jsx`, `ModalShell.jsx`, `SearchInput.jsx`; `docs/design/01-portal-hybrid-dashboard.html` |
| Local dev | `infra/docker-compose.yml` (Postgres 17, Redis); seed script with two sample organizations | n/a |

**Tests:** schema migrates cleanly; organization A cannot read, update or insert organization B's rows; display IDs never collide under concurrency; API returns only the caller's organization's properties; registry filters tiles by role; dashboard layout add, move, resize, remove and reset.

**Gate:** all tests green in CI; the portal shell runs locally with seeded data.

**Status (Dec 19, 2026):** built and verified locally: 39 tests pass (8 database, 9 API, 22 portal), type check and build clean, screens checked in a browser on desktop and phone. Carried into Phase 1:

- [ ] Move design tokens and shared components from `apps/web/src/styles` into `packages/ui` (needed once `apps/site` exists)
- [ ] Lint rule that blocks imports between modules other than `service.ts`
- [ ] Save dashboard layouts to the `dashboard_layouts` table instead of the browser
- [x] Confirm CI passes on GitHub (passed on the Phase 0 pull request)

---

## Phase 1: Core for landlords

**Goal:** a landlord can run their homes end to end, and the pilot customer collects real rent through Keyhold.

| Module | Work | Legacy source to reuse |
| --- | --- | --- |
| Portfolio | Properties and units with listing details, photos, owners and ownership shares; rent status and recurring fee schedule per property | `models/PropertyListing.js`, `routes/properties.js`, `routes/admin/properties.js`, `landlords.js` |
| Residents | Tenants, households, occupants, invites | `models/Tenant.js`, `routes/admin/tenants.js`, `lib/inviteUser.js` |
| Leasing (basic) | Lease records, parties, fee terms synced to charges, with a review step when a lease change conflicts with the tenant record | `lib/leaseParties.js`, `lib/leaseFeeSync.js`, `models/LeaseDocument.js` |
| Rent charges | Monthly charge generation, grace periods, late fees (flat or percent), recurring fees | `lib/rentSchedule.js` (ported to integer cents, no hard coded 2027 end date, organization time zone) |
| Ledger | Double entry journal; the 16 transaction types become posting templates; void by reversing entry; batch entries with several line items; drafts and clone; reconciliation of expected vs collected rent | `models/LedgerTransaction.js`, `routes/ledger.js` |
| Payments | Stripe Connect accounts per organization; bank and card rent payments; webhooks with idempotency; tenant autopay; pending manual payments (Zelle, check) to verify | `routes/payments.js`, `PendingPaymentsPanel.jsx` |
| Maintenance | Requests with photos, status flow, vendors, receipts | `models/MaintenanceRequest.js`, `lib/maintenanceReceipts.js`, `routes/admin/maintenance.js` |
| Messaging | Threads, messages, unread counts | `models/Message.js`, `routes/messages.js`, `MessagesPanel.jsx` |
| Documents | Uploads to Tigris with signed links; visibility to owner and tenant | `lib/storage.js`, `lib/storageKey.js`, `routes/imageProxy.js` |
| Notifications | Rent upcoming and overdue reminders, rent paid confirmation; per property toggles; delivery log per email | `jobs/rentReminders.js`, `lib/rentPaidNotification.js`, `utils/email.js` |
| Worker | BullMQ worker, outbox table, scheduled jobs | `jobs/rentReminders.js` |
| Sign in | Managed auth provider (moved up from Phase 3, since real tenants pay in this phase): sign in, sign out, forgot and reset password, change password, forced change on first sign in, invites | `routes/auth.js`, `ResetPasswordPage.jsx`, `ChangePasswordPanel.jsx`, `ForceChangePasswordModal.jsx` |
| Accounts | Profile editing; managers change a user's role, deactivate them or send a password reset | `owner PUT /me`, `manager PUT /users/:id/role`, `/active`, `POST /reset-user-password` |
| Tenant statement | Statement of charges and payments as a PDF | `TenantFinancialsPanel.jsx`, `tenant POST /reports/preview` |
| Portal | Tenant and landlord screens and tiles from the hybrid design: rent due, pay sheet, repairs, messages, ledger, late rent, pending payments | `TenantDashboard.jsx`, `OwnerPortal.jsx`, `ManagerPortal.jsx` |

**Not carried over:** bank account and routing numbers stored on `User` (Stripe holds these now); base64 files in MongoDB; the manual payment handles move to a separate payment settings table.

**Tests:** rent schedule matches the legacy app's current output for every existing tenant; every ledger template balances; duplicate Stripe webhooks post once; reminders never send twice for the same month; end to end: tenant pays rent, ledger posts, receipt sends, dashboard tile updates.

**Gate:** the pilot customer collects one full month of rent in Keyhold, and the ledger matches the bank deposit.

---

## Phase 2: Owners and managers

**Goal:** managers can run homes for other owners, and owners see their money clearly.

| Module | Work | Legacy source to reuse |
| --- | --- | --- |
| Owner portal | Owner dashboard tiles, properties, approvals of repair quotes; assigning a manager, owner invites and portal access | `OwnerPortal.jsx`, `routes/owner.js` |
| Statements | Monthly owner statements with management fee, reserves, net to owner; lock and unlock; annual report for taxes; emailed to owners; the manager's own fee income | `models/MonthlyStatement.js`, `rebuildStatement()` in `routes/ledger.js`, `OwnerFinancePanel.jsx` |
| Payouts | Owner payouts through Stripe Connect on a chosen day | `routes/admin/transfer.js`, `TransferPanel.jsx` |
| Management agreements | Fee percentages, leasing fee, maintenance approval limit per property | `AgreementSchema` in `PropertyListing.js` |
| Lease builder | Templates (upload your own, preview, reset, set default, sanitized HTML), generation, PDF, renewals; send, clone, void, signed copies for every party | `lib/leaseGenerator.js`, `leaseHtmlGenerator.js`, `leasePdfPipeline.js`, `leaseTemplateDefaults.js`, `LeaseBuilderPanel.jsx` |
| Contracts and e signatures | Contract builder, signing flow, signature certificate | `lib/contractGenerator.js`, `contractPdfPipeline.js`, `signatureCertificate.js`, `routes/sign.js`, `contractSign.js` |
| Inspections | Inspection builder with offline drafts, photo AI notes, PDF; publish, send and a share link | `InspectionReportBuilder.jsx`, `inspectionStorage.js`, `lib/inspectionPdfGenerator.js`, `inspectionPhotoAI.js` |
| Team | Staff members with roles inside a manager organization | `ManagerUsersPanel.jsx` |

**Tests:** statements equal the sum of ledger lines; payouts never exceed the owner's available balance; signing produces a tamper evident certificate; owners see only their own properties.

**Gate:** owner statements produced by Keyhold match the old app to the cent for two consecutive months.

---

## Phase 3: Public launch

**Goal:** anyone can find Keyhold, sign up and get value without talking to us.

| Area | Work | Source |
| --- | --- | --- |
| Marketing site | `apps/site` from `docs/design/02-marketing-home.html`; plans and price calculator | design file |
| Sign up and onboarding | Four step sign up, getting started checklist, help center | hybrid prototype |
| Subscriptions | Stripe Billing: Solo (free), Landlord, Portfolio, Manager (metered by home count); entitlements; trials | pricing decisions |
| Auth hardening | MFA and single sign on on top of the Phase 1 provider | n/a |
| Imports | Spreadsheet import; one time migration of the pilot customer's MongoDB data | `scripts/migrateProperties.js`, `auditDB.js` for checks |
| AI assistant | Repair triage, drafted reminders, lease summaries, morning brief, Ask Keyhold, usage limits | `lib/templateAI.js`, `inspectionPhotoAI.js` |
| Mobile | Installable web app, push notifications | n/a |
| Add a home by address | Address suggestions, details filled in, rent estimate; AI listing description; light and dark theme | `routes/propertyLookup.js` (OpenStreetMap, RentCast), `PropertyLookupPanel.jsx`, `generate-description`, `ThemeSwitcher.jsx` |

**Tests:** sign up to first rent payment end to end; plan limits enforced; AI tools refuse data outside the caller's organization.

**Gate:** 10 paying customers beyond the pilot customer, with no data incidents.

---

## Phase 4: Scale

Driven by load and customer requests: read replica for reports, separate worker pools, listing syndication to Zillow and Redfin (`routes/propertyListings.js`), analytics (`AnalyticsPanel.jsx`, repair analytics, daily snapshots), email open tracking, QuickBooks export, native app with home screen widgets, public API.

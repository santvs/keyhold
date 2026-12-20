# Legacy app audit

Checked on Dec 19, 2026 against every server route (about 300 endpoints across 33 route files), model, library, scheduled job and portal panel in the legacy app. Each function is either **built** in Keyhold, **planned** in a phase of [phases.md](phases.md), **added** to the plan by this audit, or **not carried over** with a reason.

## Built so far (Phases 0 and 1, part 1)

| Function | Legacy source | Keyhold |
| --- | --- | --- |
| Properties list and create, scoped by role | `routes/properties.js`, `manager GET/POST /properties` | `modules/portfolio` |
| Display IDs (OWN, PROP, TEN, TXN) | `models/Counter.js` | `packages/db/src/displayId.ts` |
| Roles and permission checks | `middleware/auth.js`, `requireRole.js` | `context.ts`, `policy.ts` per module |
| Rent schedule with grace and late fees | `lib/rentSchedule.js`, `tenant GET /rent-schedule`, `manager GET /tenants/:id/rent-schedule` | `modules/charges/schedule.ts` (pinned to legacy output) |
| Ledger post, void, list, owner balance | `routes/ledger.js` transactions, void | `modules/ledger` (double entry, balance enforced by the database) |
| Portal shell, dashboard, navigation | `PortalShell.jsx`, `ManagerDashboard.jsx` | `apps/web` tile dashboard |

## Gaps found and where they now sit

### Moved earlier: real sign in (Phase 3 → Phase 1)

The Phase 1 gate has real tenants paying real rent, which development tokens cannot support. The managed auth provider moves into Phase 1, with what the legacy app already has: sign in, sign out, forgot and reset password, change password, forced change on first sign in (`routes/auth.js`, `ResetPasswordPage.jsx`, `ChangePasswordPanel.jsx`, `ForceChangePasswordModal.jsx`).

### Added to Phase 1

| Function | Legacy source |
| --- | --- |
| Ledger batch entry: several line items in one entry | `POST /ledger/batch` |
| Draft entries, edit a draft, then post it | `PATCH /ledger/transactions/:id` |
| Clone an entry for recurring costs | `POST /ledger/transactions/:id/clone` |
| Reconciliation: expected vs collected rent per tenant per month | `GET /ledger/reconciliation` |
| Rent status per property (paid, due, late) for the dashboard | `GET /manager/properties/rent-status` |
| Recurring fee schedule per property | `GET /manager/properties/:id/fee-schedule` |
| Tenant autopay: set up, status, cancel | `routes/payments.js` autopay |
| Lease and tenant sync conflicts: review, apply or keep current | `POST /leases/:id/apply-sync`, `dismiss-sync`, `lib/leaseFeeSync.js` |
| Property photos: upload, remove | `owner POST/DELETE /properties/:id/photos`, `admin/upload.js` |
| Owner and tenant profile editing | `owner PUT /me` |
| Tenant statement of charges and payments (PDF) | `tenant POST /reports/preview`, `TenantFinancialsPanel.jsx` |
| Email delivery log per message (sent or failed) | `models/EmailLog.js` |
| Users: change role, deactivate, send password reset | `manager PUT /users/:id/role`, `/active`, `POST /reset-user-password` |

### Added to Phase 2

| Function | Legacy source |
| --- | --- |
| Lock and unlock a monthly statement | `PATCH /ledger/statements/:id/finalise`, `unfinalise` |
| Annual owner report for taxes | `GET /ledger/reports/annual/:landlordId/:year` |
| Email statements and reports to owners | `POST /ledger/reports/send`, `/reports/preview` |
| Manager's own fee income across owners | `GET /ledger/revenue` |
| Assign a manager to an owner; owner portal access and invites | `landlords PUT /:id/assign-manager`, `POST /:id/portal-access`, `/invite` |
| Lease and contract: send, clone, void, preview, signed PDF for every party | `routes/leases.js`, `contracts.js`, owner and tenant preview routes |
| Templates: upload your own, preview, reset, set default; HTML sanitized | `leaseTemplateConfig.js`, `contractTemplateConfig.js`, `lib/sanitizeTemplateHtml.js` |
| Inspections: publish, send, public view and download link | `inspectionReports.js`, `inspectionReportPublic.js` |

### Added to Phase 3

| Function | Legacy source |
| --- | --- |
| Add a home by address: address suggestions, details filled in, rent estimate | `routes/propertyLookup.js` (OpenStreetMap, RentCast), `PropertyLookupPanel.jsx` |
| AI listing description | `POST /properties/generate-description` |
| Light and dark theme | `ThemeSwitcher.jsx` |
| In app user guide | `UserGuidePanel.jsx` (part of the help center) |

### Added to Phase 4

| Function | Legacy source |
| --- | --- |
| Email open tracking | `routes/emailTrack.js` |
| Repair analytics for managers | `manager GET /analytics/maintenance`, `ManagerAnalytics.jsx` |
| Daily analytics snapshots | `models/AnalyticsSnapshot.js` |

## Already planned (no change)

Tenants and invites, owners and shares, maintenance with receipts, messages and unread counts, documents with visibility, rent reminders and rent paid notices, pending manual payments, Stripe payments and webhooks (Phase 1). Owner portal, statements, payouts and transfer preview, management agreements, lease and contract builders, e signatures, inspections with AI photo notes, team members (Phase 2). Manager AI chat (becomes Ask Keyhold), imports and the pilot data migration (Phase 3). Listing syndication (Phase 4).

## Not carried over

| Function | Why |
| --- | --- |
| Buyers, campaign links and redirects, website analytics and beacon, contact form, honeypot log, public pages (Buy, Sell, Neighborhoods, About) | These serve the real estate brokerage website, not the property management product. They stay on that site. |
| Image proxy and making the storage bucket public | Replaced by short lived signed links; nothing in Keyhold is public by default. |
| Bank account and routing numbers on the user record | Stored in plain text in the legacy app. Stripe holds them in Keyhold. |
| Debug, fix and backfill scripts (`scripts/debug*.js`, `fixAll.js`, `backfill*.js`) | One time repairs for the legacy database; the Phase 3 import replaces them. |
| `POST /migrate-properties`, `/migrate-picture-urls` | Legacy data migrations. |

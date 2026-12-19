# Working on Keyhold

- Read docs/plan/phases.md for the current phase and its gate; docs/architecture.md for the shape of the system.
- Test first. Write the failing test, watch it fail, then write the code. Money and permission rules get tests before anything else.
- Integration tests use a real PostgreSQL (`TEST_DATABASE_URL`), never mocks. Every module adds a test that one organization cannot see another's rows.
- All request work goes through `withOrg(db, ctx, tx => ...)`. `db.system` bypasses the data walls and is only for migrations, seeding and sign up.
- Money is integer cents. Rent periods are `year` and `month` columns.
- A module only imports another module's `service.ts`. Permission checks live in that module's `policy.ts`.
- New portal sections and tiles are entries in `apps/web/src/registry/modules.tsx`; navigation, More and Add tile follow automatically.
- Motion: one staggered entrance per screen, motion that answers actions, nothing under prefers-reduced-motion.
- Port logic from harvinproperties-app with tests that pin its current behavior first (see the Harvin source column in the plan).
- Done means `pnpm typecheck`, `pnpm test` and `pnpm build` pass and the screen was checked in a browser.

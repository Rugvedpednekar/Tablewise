# Secure startup and Pritam integration

## Changes prepared on integration/pritam-tablewise

- `bun run start` and `bun run dev` now use `src/secure-start.ts`. It forces signed staff sessions before the server starts, even if TABLEWISE_REQUIRE_LOGIN was unset or false. Unsigned visitors and invalid/expired cookies no longer receive the shared manager workspace through this startup path.
- Owner username, password-hash format and a session signing secret of at least 32 characters are required. Invalid configuration stops startup rather than enabling anonymous access. Existing valid signed staff sessions remain supported; inactive staff are rejected by the existing database-backed validator.
- The website bridge validates and projects permanent restaurant IDs, integer paise, unique item IDs and allowed order-status changes. It cannot transmit unrelated payroll/billing fields or change a website payment to paid. It refuses to run without required sign-in and uses a bounded timeout with redirects disabled.
- Existing POS and customer data are not reset or replaced. No fictional restaurant IDs, branch mappings, shared credentials or online payments are created.

## Deployment is still required

Deploy this existing integration branch to the Railway Online POS with Root Directory `/pos` and Start Command `bun run start`. Preserve the existing PostgreSQL service, production variables and extension source variables. Do not invoke `src/server.ts` directly, which bypasses the secure startup policy. Confirm the current owner can sign in before changing the live deployment; use the existing valid configuration, not placeholder credentials.

After deployment, unauthenticated `GET /api/session` and `GET /api/state` must return 401, the home page must offer staff sign-in, and a real owner/manager session must still load its correct POS records. Verify the website-order routes refuse unsigned users and ordinary cashier accounts. Do not run a signed-out browser smoke test that expects billing access; test the sign-in gate instead.

## Synchronization remains staging-only

The existing bridge expects `PRITAM_SUPABASE_URL`, `PRITAM_SUPABASE_PUBLISHABLE_KEY`, `PRITAM_BRIDGE_SECRET` and a website `tablewise_bridge` RPC with explicit verified permanent restaurant mappings. None of those names authorize direct public access to customer tables. Store the shared credential securely on both services; never commit it or include it in customer JavaScript.

The Pritam website database does not yet have this RPC. A bridge credential and real outlet mappings have not been configured or tested in this task. Therefore deploying these security changes alone does not activate synchronization.

The branch's manual menu publishing/order viewing/status bridge is not yet a complete central Tablewise system. Automatic branch/settings/catalog synchronization, durable order ingestion into Tablewise, billing reconciliation and recovery retries still require implementation and real end-to-end tests. Missing addresses, GST, operating hours and delivery/pickup settings must be configured in Tablewise rather than invented here.

Keep the Pritam site's existing staff controls, stored orders and receipt prices until the real sync succeeds. Do not claim the live POS is secured, that credentials are configured or that synchronization is operational before the deployed checks pass.

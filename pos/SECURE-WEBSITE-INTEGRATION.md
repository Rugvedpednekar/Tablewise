# Secure startup and Pritam integration

## Changes prepared on integration/pritam-tablewise

- `bun run start` and `bun run dev` now use `src/secure-start.ts`. It forces signed staff sessions before the server starts, even if TABLEWISE_REQUIRE_LOGIN was unset or false. Unsigned visitors and invalid/expired cookies no longer receive the shared manager workspace through this startup path.
- Owner username, password-hash format and a session signing secret of at least 32 characters are required. Invalid configuration stops startup rather than enabling anonymous access. Existing valid signed staff sessions remain supported; inactive staff are rejected by the existing database-backed validator.
- The website bridge validates and projects permanent restaurant IDs, integer paise, unique item IDs and allowed order-status changes. It cannot transmit unrelated payroll/billing fields or change a website payment to paid. It refuses to run without required sign-in and uses a bounded timeout with redirects disabled.
- Existing POS and customer data are not reset or replaced. No fictional restaurant IDs, branch mappings, shared credentials or online payments are created.

## Deployment is still required

Deploy this existing integration branch to the Railway Online POS with Root Directory `/pos` and Start Command `bun run start`. Preserve the existing PostgreSQL service, production variables and extension source variables. Do not invoke `src/server.ts` directly, which bypasses the secure startup policy. Confirm the current owner can sign in before changing the live deployment; use the existing valid configuration, not placeholder credentials.

After deployment, unauthenticated `GET /api/session` and `GET /api/state` must return 401, the home page must offer staff sign-in, and a real owner/manager session must still load its correct POS records. Verify the website-order routes refuse unsigned users and ordinary cashier accounts. Do not run a signed-out browser smoke test that expects billing access; test the sign-in gate instead.

## Configure the working synchronization

Set `PRITAM_WEBSITE_URL=https://pritam-quickbite-order-tracker.lovable.app` and the same `PRITAM_BRIDGE_SECRET` on both services. The website exposes `/api/public/tablewise`; every POST needs a timestamped HMAC over its exact body and request ID. No website database URL, publishable key, customer-table grant or owner browser session is used for server-to-server synchronization. Never commit the signing secret or include it in customer JavaScript.

Sign in as owner, select the actual Tablewise restaurant, open Website Orders → Connection settings, choose the matching website outlet and explicit price section, review all settings, assign the allowed manager accounts, and save. Mapping identifiers must come from real saved records, not names or array positions. Existing links cannot be reassigned silently. Empty/unconfirmed delivery coordinates block delivery configuration rather than widening coverage.

For the initial Pritam cutover, use **Import current website menu**. This creates a dedicated **Website** price section, imports the 137 owner-supplied dishes with their current exact paise prices, and registers explicit links to the existing website menu IDs. Existing Tablewise sections and dishes are retained. Repeating the import updates those stable imported IDs instead of duplicating them, and website photos/descriptions/historical receipt prices are preserved. Orders-only connections leave menu synchronization off until the owner explicitly enables it or imports the website menu.

Automatic synchronization runs every 15 seconds with durable database retries and a per-outlet lease. Saved catalog/availability/operational settings are published atomically by version; deleted restaurants and removed items are soft-retired. Prices use the explicitly selected section, integer paise and matching exclusive GST; incompatible inclusive or mixed-tax catalogs are rejected, while already-placed orders continue to synchronize. Catalog errors never erase historical customer receipts.

Incoming orders are committed to `tw_website_inbox` before website acknowledgment, and each website order keeps a permanent Tablewise external UUID. Delivery, immediate pickup, scheduled pickup, line prices, totals and customer delivery details stay separate from shared POS snapshots/payroll. Status commands are persisted with stable request IDs, survive restarts and retry outages; conflicts are visible rather than silently overriding newer fulfillment state. Only owners and explicitly assigned active managers may handle a linked outlet. Cashier access is denied.

Website orders remain `unpaid` or `pending settlement`; fulfillment does not collect payment. They are deliberately not inserted into Tablewise's paid-bill reports or assigned invented Cash/UPI tenders. Any offline settlement workflow is separate and must validate real payment evidence before producing a paid invoice.

Local verification includes the complete Tablewise suite plus dedicated PostgreSQL inbox/replay/restart tests. Pritam separately tests its actual transactional migration, immutable receipt prices, delivery rules and anonymous-access restrictions. Preserve stored orders and receipt prices; do not claim production synchronization until actual mappings and order/status read-back are verified on the deployed services.

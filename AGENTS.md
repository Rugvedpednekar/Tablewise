# Tablewise architecture
- Start production and development through `pos/src/secure-start.ts`; it validates login configuration and forces signed staff sessions before importing the POS server so anonymous visitors cannot inherit manager access.
- Validate and whitelist bridge payloads in `pos/src/bridge-contract.ts` before transmission; this keeps unrelated payroll and billing state out of the website integration.
- Keep website mappings explicit and owner-configured; synchronize only projected catalogs/settings using a timestamped HMAC and replay-safe request IDs, so unrelated POS/payroll records never reach the website.
- Persist website order inboxes and status-command retries separately from POS snapshots and paid bills; acknowledgment follows database commit, so outages cannot lose orders or invent payment settlement.
- Publish only an explicit exclusive-price section with consistent outlet GST; conflicting inclusive or per-item taxes fail closed rather than silently changing checkout totals.
- Decode saved workspaces through `parseRestaurantSnapshot` before catalog publication, imports and mapping checks; existing PostgreSQL JSONB strings and object snapshots must behave identically without losing historical data.
- Normalize website JSON database columns on read before using settings, inboxes, commands or manager assignments; the production driver may return serialized JSON rather than parsed objects.

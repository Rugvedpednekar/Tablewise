# Tablewise architecture
- Start production and development through `pos/src/secure-start.ts`; it validates login configuration and forces signed staff sessions before importing the POS server so anonymous visitors cannot inherit manager access.
- Validate and whitelist bridge payloads in `pos/src/bridge-contract.ts` before transmission; this keeps unrelated payroll and billing state out of the website integration.
- Keep the bridge pending until the website RPC, secure shared credential and verified permanent outlet mapping are configured; a staging bridge is not proof of central synchronization.

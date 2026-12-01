import { enforceSecureConfiguration } from './secure-configuration';

// Run before server.ts reads flags or creates its database / HTTP server.
enforceSecureConfiguration(Bun.env);
await import('./server');

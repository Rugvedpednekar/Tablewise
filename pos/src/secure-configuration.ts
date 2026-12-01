export type SecureEnvironment = Record<string, string | undefined>;

// This is the only supported production startup policy. No anonymous manager mode.
export function enforceSecureConfiguration(env: SecureEnvironment) {
  if (!env['DEMO_SESSION_SECRET'] || env['DEMO_SESSION_SECRET'].length < 32) {
    throw new Error('Configure a session secret containing at least 32 characters before starting Tablewise.');
  }
  if (!env['DEMO_USERNAME']?.trim() || !/^[a-f0-9]{32,}:[a-f0-9]{64}$/i.test(env['DEMO_PASSWORD_SCRYPT'] ?? '')) {
    throw new Error('Configure a valid owner username and scrypt password hash before starting Tablewise.');
  }
  env['TABLEWISE_REQUIRE_LOGIN'] = 'true';
}

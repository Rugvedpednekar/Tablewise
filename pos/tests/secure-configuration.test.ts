import { test, expect } from 'bun:test';
import { enforceSecureConfiguration, type SecureEnvironment } from '../src/secure-configuration';
const env = (): SecureEnvironment => ({ DEMO_USERNAME: 'test-owner', DEMO_PASSWORD_SCRYPT: 'a'.repeat(32) + ':' + 'b'.repeat(64), DEMO_SESSION_SECRET: 'c'.repeat(32) });
test('Startup requires sign-in even when anonymous access was explicitly requested', () => {
  const config = { ...env(), TABLEWISE_REQUIRE_LOGIN: 'false' };
  enforceSecureConfiguration(config);
  expect(config.TABLEWISE_REQUIRE_LOGIN).toBe('true');
});
test('Missing login flag cannot grant anonymous manager access', () => {
  const config = env(); enforceSecureConfiguration(config);
  expect(config['TABLEWISE_REQUIRE_LOGIN']).toBe('true');
});
test('Short session signing secrets fail closed', () => {
  expect(() => enforceSecureConfiguration({ ...env(), DEMO_SESSION_SECRET: 'c'.repeat(31) })).toThrow();
});
test('Malformed owner password configuration fails closed', () => {
  expect(() => enforceSecureConfiguration({ ...env(), DEMO_PASSWORD_SCRYPT: 'invalid' })).toThrow();
});

import { test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { enforceSecureConfiguration } from '../src/secure-configuration';

// Exercise the deployed server's actual session validator with the startup policy.
const source = readFileSync(new URL('../src/server.ts', import.meta.url), 'utf8');
const stub = source.match(/async function auth\(req, strict=false\):Promise<StaffIdentity\|null>\{[\s\S]*?\n\}/)?.[0];
if (!stub) throw new Error('Session validator implementation missing');
const runtime = stub.replace('async function auth(req, strict=false):Promise<StaffIdentity|null>', 'async function auth(req, strict=false)');
const secret = 'test-only-signing-material-32-characters';
const user = 'test-owner';
const env = { DEMO_USERNAME: user, DEMO_PASSWORD_SCRYPT: 'a'.repeat(32) + ':' + 'b'.repeat(64), DEMO_SESSION_SECRET: secret, TABLEWISE_REQUIRE_LOGIN: 'false' };
enforceSecureConfiguration(env);
const sign = (value: string) => createHmac('sha256', secret).update(value).digest('hex');
const validate = new Function('Bun', 'cookie', 'user', 'sign', 'same', 'staffReady', 'db', 'sharedWorkspaceIdentity', runtime + '; return auth;')(
  { env }, 'tw_demo_session', user, sign, (a: string, b: string) => a === b,
  async () => {}, { unsafe: async (_query: string, values: string[]) => values[0] === 'active-manager' ? [{ role: 'manager' }] : [] },
  () => ({ username: 'shared-workspace', role: 'manager' }),
) as (request: Request, strict?: boolean) => Promise<{ username: string; role: string } | null>;
const request = (token = '') => new Request('https://pos.example.test/api/session', { headers: token ? { cookie: 'tw_demo_session=' + token } : {} });
const token = (claims: string) => claims + '.' + sign(claims);

test('Anonymous requests cannot inherit manager access', async () => {
  expect(await validate(request(), false)).toBeNull();
});
test('Forged cookies do not grant owner or manager access', async () => {
  for (const value of ['invalid', '0.invalid', '9999999999999.fake']) expect(await validate(request(value))).toBeNull();
});
test('Expired but correctly signed owner sessions are rejected', async () => {
  expect(await validate(request(token(String(Date.now() - 1000))))).toBeNull();
});
test('Valid signed owner sessions retain owner access', async () => {
  expect(await validate(request(token(String(Date.now() + 600000))))).toEqual({ username: user, role: 'owner' });
});
test('A signed manager token requires an active matching database account', async () => {
  const expiry = Date.now() + 600000;
  expect(await validate(request(token(expiry + '.active-manager.manager')))).toEqual({ username: 'active-manager', role: 'manager' });
  expect(await validate(request(token(expiry + '.revoked-manager.manager')))).toBeNull();
});
test('Signed unsupported roles are rejected', async () => {
  expect(await validate(request(token((Date.now() + 600000) + '.test-user.admin')))).toBeNull();
});

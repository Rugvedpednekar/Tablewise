import { validateBridgePayload } from './bridge-contract';

// Server-side only. Explicit mapping and a configured website RPC are required.
export async function websiteBridge(action: string, payload: unknown) {
  const clean = validateBridgePayload(action, payload);
  if (Bun.env.TABLEWISE_REQUIRE_LOGIN !== 'true') throw new Error('Website integration requires staff sign-in');
  const url = Bun.env.PRITAM_SUPABASE_URL, key = Bun.env.PRITAM_SUPABASE_PUBLISHABLE_KEY, secret = Bun.env.PRITAM_BRIDGE_SECRET;
  if (!url || !key || !secret || secret.length < 48) throw new Error('Website bridge not configured');
  const base = new URL(url);
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) throw new Error('Invalid bridge URL');
  const response = await fetch(new URL('/rest/v1/rpc/tablewise_bridge', base), {
    method: 'POST', headers: { apikey: key, 'content-type': 'application/json' },
    body: JSON.stringify({ secret, action, payload: clean }),
    signal: AbortSignal.timeout(10000), redirect: 'manual',
  });
  if (!response.ok) throw new Error('Website bridge request failed (' + response.status + ')');
  return await response.json();
}

import { validateBridgePayload } from './bridge-contract';
import { createHmac, randomUUID } from 'node:crypto';

// Server-side only. Explicit mapping and a configured website RPC are required.
export async function websiteBridge(action: string, payload: unknown, requestId: string = randomUUID()) {
  const clean = validateBridgePayload(action, payload);
  if (Bun.env.TABLEWISE_REQUIRE_LOGIN !== 'true') throw new Error('Website integration requires staff sign-in');
  const url = Bun.env.PRITAM_WEBSITE_URL, secret = Bun.env.PRITAM_BRIDGE_SECRET;
  if (!url || !secret || secret.length < 48) throw new Error('Website bridge not configured');
  const base = new URL(url);
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) throw new Error('Invalid bridge URL');
  const body=JSON.stringify({action,...clean}),timestamp=String(Date.now());
  const signature=createHmac('sha256',secret).update(`${timestamp}.${requestId}.${body}`).digest('hex');
  const response = await fetch(new URL('/api/public/tablewise', base), {
    method: 'POST', headers: { 'content-type': 'application/json','x-tablewise-timestamp':timestamp,'x-tablewise-request-id':requestId,'x-tablewise-signature':signature },
    body,
    signal: AbortSignal.timeout(10000), redirect: 'manual',
  });
  if (!response.ok) {
    const result=await response.json().catch(()=>({error:'Website response unavailable'}));
    const error=Object.assign(new Error(`Website request failed (${response.status}): ${typeof result.error==='string'?result.error:'Unknown error'}`),{status:response.status});
    throw error;
  }
  return await response.json();
}

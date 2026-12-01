const statuses = new Set(['accepted', 'rejected', 'preparing', 'ready', 'out_for_delivery', 'collected', 'delivered', 'cancelled']);
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const identifier = (value: unknown, max = 90): value is string => typeof value === 'string' && value.length <= max && /^[-A-Za-z0-9_]+$/.test(value);
const text = (value: unknown, max: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const integer = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

// Return a whitelist projection: unrelated POS, payroll and billing fields never travel.
export function validateBridgePayload(action: string, payload: unknown): Record<string, unknown> {
  if (!record(payload) || !identifier(payload['pos_id'])) throw new Error('Invalid permanent restaurant ID');
  const pos_id = payload['pos_id'];
  if (action === 'orders') return { pos_id };
  if (action === 'status') {
    const id = payload['id'], status = payload['status'], prep = payload['prep'];
    if (typeof id !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id) || typeof status !== 'string' || !statuses.has(status) || !integer(prep, 5, 180)) throw new Error('Invalid website order update');
    return { pos_id, id, status, prep };
  }
  if (action === 'catalog') {
    const version = payload['version'], active = payload['active'], items = payload['items'];
    if (!integer(version, 1, Number.MAX_SAFE_INTEGER) || typeof active !== 'boolean' || !Array.isArray(items) || items.length > 2000) throw new Error('Invalid saved catalog');
    const seen = new Set<string>();
    const clean = items.map((item: unknown) => {
      if (!record(item) || !identifier(item['id'], 100) || !text(item['name'], 200) || !text(item['category'], 100) || !integer(item['price'], 0, 1000000) || typeof item['active'] !== 'boolean' || seen.has(item['id'])) throw new Error('Invalid or duplicated catalog item');
      seen.add(item['id']);
      return { id: item['id'], name: item['name'], category: item['category'], price: item['price'], active: item['active'] };
    });
    return { pos_id, version, active, items: clean };
  }
  throw new Error('Unsupported website integration action');
}

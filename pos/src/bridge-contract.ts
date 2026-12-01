const statuses = new Set(['accepted', 'rejected', 'preparing', 'ready', 'out_for_delivery', 'collected', 'delivered', 'cancelled']);
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const identifier = (value: unknown, max = 90): value is string => typeof value === 'string' && value.length <= max && /^[-A-Za-z0-9_]+$/.test(value);
const text = (value: unknown, max: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const integer = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

export function validateWebsiteSettings(value: unknown): Record<string, unknown> {
  if (!record(value) || !text(value['name'],100) || !text(value['address'],500) || typeof value['phone']!=='string' || value['phone'].length>100 || typeof value['active']!=='boolean') throw new Error('Complete website outlet settings required');
  const clean: Record<string, unknown>={name:value['name'],address:value['address'],phone:value['phone'],active:value['active']};
  for (const [key,min,max] of [['preparation_minutes',5,180],['schedule_days',1,30],['slot_capacity',1,100],['delivery_paise',0,100000],['gst_basis_points',0,3000],['grace_hours',1,168]] as const) {
    if (!integer(value[key],min,max)) throw new Error('Invalid website setting: '+key);
    clean[key]=value[key];
  }
  const hours=value['hours'],zones=value['zones'];
  if (!Array.isArray(hours)||hours.length!==7||new Set(hours.map(h=>h?.weekday)).size!==7||!Array.isArray(zones)||zones.length>100) throw new Error('Seven operating days and delivery coverage required');
  clean['hours']=hours.map(h=>{
    if(!record(h)||!integer(h['weekday'],0,6)||typeof h['opens']!=='string'||typeof h['closes']!=='string'||!/^\d{2}:\d{2}(:\d{2})?$/.test(h['opens'])||!/^\d{2}:\d{2}(:\d{2})?$/.test(h['closes'])||h['opens']>=h['closes']||typeof h['closed']!=='boolean') throw new Error('Invalid operating hours');
    return {weekday:h['weekday'],opens:h['opens'],closes:h['closes'],closed:h['closed']};
  });
  if(new Set(zones.map(z=>z?.pin_code)).size!==zones.length) throw new Error('Duplicate delivery PIN');
  clean['zones']=zones.map(z=>{
    if(!record(z)||typeof z['pin_code']!=='string'||!/^\d{6}$/.test(z['pin_code'])||typeof z['radius_km']!=='number'||!Number.isFinite(z['radius_km'])||z['radius_km']<=0||z['radius_km']>100||typeof z['latitude']!=='number'||!Number.isFinite(z['latitude'])||Math.abs(z['latitude'])>90||typeof z['longitude']!=='number'||!Number.isFinite(z['longitude'])||Math.abs(z['longitude'])>180) throw new Error('Confirm each delivery PIN, radius and restaurant map coordinates');
    return {pin_code:z['pin_code'],radius_km:z['radius_km'],latitude:z['latitude'],longitude:z['longitude']};
  });
  return clean;
}

// Return a whitelist projection: unrelated POS, payroll and billing fields never travel.
export function validateBridgePayload(action: string, payload: unknown): Record<string, unknown> {
  if(action==='verify'||action==='outlets')return {};
  if (!record(payload) || !identifier(payload['pos_id'])) throw new Error('Invalid permanent restaurant ID');
  const pos_id = payload['pos_id'];
  if (action === 'orders') return { pos_id };
  if(action==='link'||action==='bootstrap'){
    if(!identifier(payload['outlet_id']))throw new Error('Invalid website outlet ID');
    if(action==='bootstrap')return {pos_id,outlet_id:payload['outlet_id']};
    const result:Record<string,unknown>={pos_id,outlet_id:payload['outlet_id']};
    if(payload['menu_links']!==undefined){
      if(!Array.isArray(payload['menu_links'])||payload['menu_links'].length>2000)throw new Error('Invalid menu ID mappings');
      result['menu_links']=payload['menu_links'].map(l=>{
        if(!record(l)||!identifier(l['external_item_id'])||typeof l['menu_id']!=='string'||l['menu_id'].length>100)throw new Error('Invalid menu ID mapping');
        return {external_item_id:l['external_item_id'],menu_id:l['menu_id']};
      });
    }
    return result;
  }
  if(action==='ack'){
    if(!Array.isArray(payload['events'])||payload['events'].length>100)throw new Error('Invalid order acknowledgments');
    return {pos_id,events:payload['events'].map(e=>{
      if(!record(e)||!integer(e['sequence'],1,Number.MAX_SAFE_INTEGER)||typeof e['external_id']!=='string'||!/^[a-f0-9-]{36}$/i.test(e['external_id']))throw new Error('Invalid order acknowledgment');
      return {sequence:e['sequence'],external_id:e['external_id']};
    })};
  }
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
      if (!record(item) || !identifier(item['id'], 90) || !text(item['name'], 160) || !text(item['category'], 80) || !integer(item['price'], 0, 10000000) || typeof item['active'] !== 'boolean' || seen.has(item['id'])) throw new Error('Invalid or duplicated catalog item');
      seen.add(item['id']);
      return { id: item['id'], name: item['name'], category: item['category'], price: item['price'], active: item['active'] };
    });
    return { pos_id, version, active, items: clean, settings:validateWebsiteSettings(payload['settings']) };
  }
  throw new Error('Unsupported website integration action');
}

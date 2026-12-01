import { createHash, randomUUID } from 'node:crypto';
import { websiteBridge } from './website-bridge';
import { parseRestaurantSnapshot } from './day-end';

export function decodeWebsiteJson(raw: any) {
 let value=raw;
 for(let i=0;i<4&&typeof value==='string';i++)value=JSON.parse(value);
 if(!value||typeof value!=='object')throw new Error('Invalid stored website record');
 return value;
}

export function projectWebsiteCatalog(snapshot: any, pos_id: string, settings: any, section: string, allowArchive = false) {
 snapshot = parseRestaurantSnapshot(snapshot);
 const outlet = snapshot.restaurants?.find((r: any) => r.id === pos_id);
 if (!outlet && allowArchive) return {pos_id,active:false,items:[],settings:{...settings,active:false}};
 if (!outlet) throw new Error('Saved Tablewise restaurant not found');
 const selectedItems=(snapshot.menus?.[pos_id] ?? []).filter((m:any)=>!section||m.sectionPrices?.[section]!==null&&m.sectionPrices?.[section]!==undefined);
 if(section&&!allowArchive&&!selectedItems.length)throw new Error('Set every website section price before publishing');
 const items = selectedItems.map((m: any) => {
  const price = section ? m.sectionPrices?.[section] : m.price;
  if (!Number.isSafeInteger(price) || price < 0) throw new Error('Set every website section price before publishing');
  if (m.priceType === 'inclusive') throw new Error('Website uses GST-exclusive prices; configure an exclusive website price section first');
  if ((m.cgstBP ?? 0) + (m.sgstBP ?? 0) !== settings.gst_basis_points) throw new Error('Website GST must match every published item tax rate');
  return { id: m.id, name: m.name, category: m.category, price, active: m.active !== false && m.available !== false };
 });
 return { pos_id, active: outlet.active !== false, items, settings };
}

export function importWebsiteMenuIntoSnapshot(snapshot: any, pos_id: string, source: any) {
 snapshot = parseRestaurantSnapshot(snapshot);
 if(!snapshot.restaurants?.some((r:any)=>r.id===pos_id)||!Array.isArray(source.items)||source.items.length>2000)throw new Error('Invalid website menu import');
 const state=structuredClone(snapshot),sectionId=pos_id+'-website';
 state.sections??={};state.sections[pos_id]??=[];
 const section=state.sections[pos_id].find((s:any)=>s.id===sectionId);
 if(section&&section.name!=='Website')throw new Error('Website section identifier is already in use');
 if(!section)state.sections[pos_id].push({id:sectionId,name:'Website',kind:'takeaway',active:true});
 state.menus[pos_id]??=[];
 const links:any[]=[];
 for(const m of source.items){
  if(typeof m.id!=='string'||!/^[-A-Za-z0-9_]{1,86}$/.test(m.id)||typeof m.name!=='string'||typeof m.category!=='string'||!Number.isSafeInteger(m.price_paise)||m.price_paise<0)throw new Error('Invalid source menu item');
  const id='web-'+m.id,existing=state.menus[pos_id].find((i:any)=>i.id===id);
  if(existing&&existing.websiteMenuId!==m.id)throw new Error('Imported item identifier is already in use');
  const item={...existing,id,name:m.name,category:m.category,code:existing?.code??('WEB'+m.id.replace(/[^A-Za-z0-9]/g,'').toUpperCase()),price:m.price_paise,priceType:'exclusive',cgstBP:Math.floor(source.settings.gst_basis_points/2),sgstBP:source.settings.gst_basis_points-Math.floor(source.settings.gst_basis_points/2),active:m.available,available:m.available,websiteMenuId:m.id,sectionPrices:{...existing?.sectionPrices,[sectionId]:m.price_paise}};
  if(existing)Object.assign(existing,item);else state.menus[pos_id].push(item);
  links.push({external_item_id:id,menu_id:m.id});
 }
 return {state,sectionId,links};
}

// Dedicated durable records, never included in shared POS snapshots or payroll exports.
export function createWebsiteSync(db: any, bridge = websiteBridge, enabled = () => Boolean(Bun.env.PRITAM_BRIDGE_SECRET && Bun.env.PRITAM_WEBSITE_URL)) {
 let initialization: Promise<void> | undefined;
 let busy = false;
 async function ready() {
  if (!initialization) initialization = (async () => {
   await db.unsafe('CREATE TABLE IF NOT EXISTS tw_website_links(pos_id text PRIMARY KEY, website_outlet_id text NOT NULL UNIQUE, settings jsonb NOT NULL, price_section text NOT NULL DEFAULT \'\', revision bigint NOT NULL DEFAULT 1, published_digest text, attempts int NOT NULL DEFAULT 0, next_attempt_at timestamptz NOT NULL DEFAULT now(), last_error text, last_synced_at timestamptz)');
   await db.unsafe('ALTER TABLE tw_website_links ADD COLUMN IF NOT EXISTS sync_catalog boolean NOT NULL DEFAULT false');
   await db.unsafe('CREATE TABLE IF NOT EXISTS tw_website_inbox(external_id uuid PRIMARY KEY, website_order_id uuid NOT NULL UNIQUE, pos_id text NOT NULL REFERENCES tw_website_links(pos_id), sequence bigint NOT NULL, payload jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
   await db.unsafe('CREATE INDEX IF NOT EXISTS tw_website_inbox_outlet ON tw_website_inbox(pos_id,updated_at DESC)');
   await db.unsafe('CREATE TABLE IF NOT EXISTS tw_website_commands(id uuid PRIMARY KEY, pos_id text NOT NULL REFERENCES tw_website_links(pos_id), website_order_id uuid NOT NULL, payload jsonb NOT NULL, state text NOT NULL DEFAULT \'pending\', attempts int NOT NULL DEFAULT 0, next_attempt_at timestamptz NOT NULL DEFAULT now(), last_error text, created_at timestamptz NOT NULL DEFAULT now())');
   await db.unsafe('CREATE INDEX IF NOT EXISTS tw_website_commands_pending ON tw_website_commands(next_attempt_at) WHERE state=\'pending\'');
   await db.unsafe('CREATE TABLE IF NOT EXISTS tw_website_access(pos_id text NOT NULL REFERENCES tw_website_links(pos_id), username text NOT NULL REFERENCES demo_staff(username), PRIMARY KEY(pos_id,username))');
  })().catch((e: unknown) => { initialization = undefined; throw e; });
  await initialization;
 }
 async function link(pos_id: string, outlet_id: string, settings: unknown, section: string, managers: string[] = [], syncCatalog = false, menuLinks?: any[]) {
  await ready();
  const existing = await db.unsafe('SELECT website_outlet_id FROM tw_website_links WHERE pos_id=$1',[pos_id]);
  if (existing[0] && existing[0].website_outlet_id !== outlet_id) throw new Error('Changing an existing outlet mapping requires review');
  await bridge('link',{pos_id,outlet_id,...(menuLinks?{menu_links:menuLinks}:{})});
  await db.unsafe('INSERT INTO tw_website_links(pos_id,website_outlet_id,settings,price_section) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT(pos_id) DO UPDATE SET settings=EXCLUDED.settings,price_section=EXCLUDED.price_section,revision=tw_website_links.revision+1,next_attempt_at=now(),last_error=NULL',[pos_id,outlet_id,JSON.stringify(settings),section]);
  await db.unsafe('UPDATE tw_website_links SET sync_catalog=$2 WHERE pos_id=$1',[pos_id,syncCatalog]);
  await db.begin(async (tx: any) => {
   for(const username of managers){
    const [account]=await tx.unsafe('SELECT username FROM demo_staff WHERE username=$1 AND role=\'manager\' AND active',[username]);
    if(!account)throw new Error('Select active manager accounts only');
   }
   await tx.unsafe('DELETE FROM tw_website_access WHERE pos_id=$1',[pos_id]);
   for(const username of managers)await tx.unsafe('INSERT INTO tw_website_access(pos_id,username) VALUES($1,$2) ON CONFLICT DO NOTHING',[pos_id,username]);
  });
 }
 async function orders(pos_id: string) {
  await ready();
  const rows = await db.unsafe('SELECT i.external_id,i.payload,(SELECT jsonb_build_object(\'state\',c.state,\'error\',c.last_error,\'status\',c.payload->>\'status\') FROM tw_website_commands c WHERE c.website_order_id=i.website_order_id AND c.state<>\'done\' ORDER BY c.created_at DESC LIMIT 1) AS pending FROM tw_website_inbox i WHERE i.pos_id=$1 ORDER BY i.updated_at DESC LIMIT 200',[pos_id]);
 return rows.map((r: any) => ({...decodeWebsiteJson(r.payload),external_id:r.external_id,pending:r.pending?decodeWebsiteJson(r.pending):null}));
 }
 async function command(pos_id: string, payload: any) {
  await ready();
  const id = randomUUID();
  await db.begin(async (tx: any) => {
   const [order] = await tx.unsafe('SELECT payload FROM tw_website_inbox WHERE pos_id=$1 AND website_order_id=$2 FOR UPDATE',[pos_id,payload.id]);
   if (!order) throw new Error('Order not found in linked Tablewise restaurant');
   const [pending] = await tx.unsafe('SELECT id FROM tw_website_commands WHERE website_order_id=$1 AND state=\'pending\' LIMIT 1',[payload.id]);
   if (pending) throw new Error('An update is already pending for this order');
   await tx.unsafe('INSERT INTO tw_website_commands(id,pos_id,website_order_id,payload) VALUES($1,$2,$3,$4::jsonb)',[id,pos_id,payload.id,JSON.stringify(payload)]);
  });
  void cycle();
  return {ok:true,pending:true};
 }
 async function cycle() {
  if (busy || !enabled()) return;
  busy=true;
  try {
   await ready();
   const links = await db.unsafe('SELECT * FROM tw_website_links WHERE next_attempt_at<=now() ORDER BY pos_id LIMIT 100');
   for (const link of links) {
    const claimed=await db.unsafe('UPDATE tw_website_links SET next_attempt_at=now()+interval \'90 seconds\' WHERE pos_id=$1 AND next_attempt_at<=now() RETURNING pos_id',[link.pos_id]);
    if(!claimed.length)continue;
    try {
     const [row] = await db.unsafe('SELECT payload FROM demo_snapshots WHERE account_key=\'owner\'');
     if (!row) throw new Error('Save the Tablewise workspace first');
     let catalogError: string | null = null;
     if(link.sync_catalog)try {
      const clean = projectWebsiteCatalog(row.payload,link.pos_id,decodeWebsiteJson(link.settings),link.price_section,true);
      const digest = createHash('sha256').update(JSON.stringify(clean)).digest('hex');
      if (digest !== link.published_digest) {
      // Persist a monotonically increasing version before sending; retry uses the same revision.
      const [current] = await db.unsafe('UPDATE tw_website_links SET revision=revision+1 WHERE pos_id=$1 RETURNING revision',[link.pos_id]);
      await bridge('catalog',{...clean,version:Number(current.revision)});
      await db.unsafe('UPDATE tw_website_links SET published_digest=$2 WHERE pos_id=$1',[link.pos_id,digest]);
      }
     }
     catch(e: any) { catalogError=e.message; }
     const result: any = await bridge('orders',{pos_id:link.pos_id});
     if (!Array.isArray(result.orders) || result.orders.length > 100) throw new Error('Invalid order delivery response');
     const acknowledgments: any[]=[];
     await db.begin(async (tx: any) => {
      for (const order of result.orders) {
       if (!Number.isSafeInteger(order.sequence) || !/^[a-f0-9-]{36}$/i.test(order.id)) throw new Error('Invalid website order identity');
       const external=randomUUID();
       const [stored] = await tx.unsafe('INSERT INTO tw_website_inbox(external_id,website_order_id,pos_id,sequence,payload) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT(website_order_id) DO UPDATE SET sequence=EXCLUDED.sequence,payload=EXCLUDED.payload,updated_at=now() WHERE tw_website_inbox.pos_id=EXCLUDED.pos_id AND tw_website_inbox.sequence<=EXCLUDED.sequence RETURNING external_id',[external,order.id,link.pos_id,order.sequence,JSON.stringify(order)]);
       const identity=stored??(await tx.unsafe('SELECT external_id,pos_id FROM tw_website_inbox WHERE website_order_id=$1',[order.id]))[0];
       if (!identity || identity.pos_id && identity.pos_id!==link.pos_id) throw new Error('Conflicting order mapping');
       acknowledgments.push({sequence:order.sequence,external_id:identity.external_id});
      }
     });
     if (acknowledgments.length) await bridge('ack',{pos_id:link.pos_id,events:acknowledgments});
     await db.unsafe('UPDATE tw_website_links SET attempts=0,last_error=$2,next_attempt_at=now(),last_synced_at=now() WHERE pos_id=$1',[link.pos_id,catalogError]);
    } catch (e: any) {
     await db.unsafe('UPDATE tw_website_links SET attempts=attempts+1,last_error=$2,next_attempt_at=now()+least(300,power(2,least(attempts+1,8))) * interval \'1 second\' WHERE pos_id=$1',[link.pos_id,e.message]);
    }
   }
   const commands = await db.unsafe('SELECT * FROM tw_website_commands WHERE state=\'pending\' AND next_attempt_at<=now() ORDER BY created_at LIMIT 100');
   for (const c of commands) {
    try {
     await bridge('status',decodeWebsiteJson(c.payload),c.id);
     await db.unsafe('UPDATE tw_website_commands SET state=\'done\',last_error=NULL WHERE id=$1',[c.id]);
    } catch (e: any) {
     await db.unsafe('UPDATE tw_website_commands SET attempts=attempts+1,state=CASE WHEN $3 THEN \'failed\' ELSE state END,last_error=$2,next_attempt_at=now()+least(300,power(2,least(attempts+1,8))) * interval \'1 second\' WHERE id=$1',[c.id,e.message,e.status===409||e.status===422]);
    }
   }
  } finally { busy=false; }
 }
 async function configuration(pos_id: string) {
  await ready();
  const [row]=await db.unsafe('SELECT website_outlet_id,settings,price_section,sync_catalog,last_error,last_synced_at,(SELECT coalesce(jsonb_agg(username),\'[]\'::jsonb) FROM tw_website_access a WHERE a.pos_id=l.pos_id) AS managers FROM tw_website_links l WHERE pos_id=$1',[pos_id]);
  return row?{...row,settings:decodeWebsiteJson(row.settings),managers:decodeWebsiteJson(row.managers)}:null;
 }
 async function linkedOutlets(username: string, role: string) { await ready(); const rows=role==='owner'?await db.unsafe('SELECT pos_id FROM tw_website_links ORDER BY pos_id'):await db.unsafe('SELECT a.pos_id FROM tw_website_access a JOIN demo_staff s ON s.username=a.username WHERE a.username=$1 AND s.active AND s.role=\'manager\' ORDER BY a.pos_id',[username]); return rows.map((r: any)=>String(r.pos_id)); }
 async function canAccess(pos_id: string, username: string, role: string) { if(role==='owner')return true; if(role!=='manager')return false; await ready(); return (await db.unsafe('SELECT 1 FROM tw_website_access a JOIN demo_staff s ON s.username=a.username WHERE a.pos_id=$1 AND a.username=$2 AND s.active AND s.role=\'manager\'',[pos_id,username])).length===1; }
 async function importMenu(pos_id:string,outlet_id:string){
  await ready();
  const source:any=await bridge('bootstrap',{pos_id,outlet_id});
  const [current]:any=await db.unsafe('SELECT payload FROM demo_snapshots WHERE account_key=\'owner\'');
  if(!current)throw new Error('Save your Tablewise workspace first');
  let imported=importWebsiteMenuIntoSnapshot(current.payload,pos_id,source);
  // Establish exact item-ID mappings before enabling publication; retries keep both sides idempotent.
  await link(pos_id,outlet_id,source.settings,imported.sectionId,[],false,imported.links);
  await db.begin(async(tx:any)=>{
   await tx.unsafe('SELECT pg_advisory_xact_lock(741621901)');
   const [latest]=await tx.unsafe('SELECT payload FROM demo_snapshots WHERE account_key=\'owner\' FOR UPDATE');
   if(!latest)throw new Error('Saved workspace not found');
   imported=importWebsiteMenuIntoSnapshot(latest.payload,pos_id,source);
   await tx.unsafe('UPDATE demo_snapshots SET payload=$1::jsonb,version=version+1 WHERE account_key=\'owner\'',[JSON.stringify(imported.state)]);
   await tx.unsafe('UPDATE tw_website_links SET sync_catalog=true,next_attempt_at=now(),published_digest=NULL WHERE pos_id=$1',[pos_id]);
  });
  await cycle();
  return {ok:true,items:source.items.length,section:imported.sectionId,connection:await configuration(pos_id)};
 }
 return {ready,link,orders,command,cycle,configuration,canAccess,linkedOutlets,importMenu};
}
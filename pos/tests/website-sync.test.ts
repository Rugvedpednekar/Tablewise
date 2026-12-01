import { afterAll, beforeAll, expect, test } from 'bun:test';
import { PGlite } from '@electric-sql/pglite';
import { createWebsiteSync, projectWebsiteCatalog, importWebsiteMenuIntoSnapshot } from '../src/website-sync';
import { validateBridgePayload } from '../src/bridge-contract';

const pg=new PGlite();
const sql={
 unsafe:async (query:string,values:unknown[]=[]) => (await pg.query(query,values)).rows,
 begin:async (fn:(tx:any)=>Promise<unknown>)=>{await pg.exec('BEGIN');try{const r=await fn(sql);await pg.exec('COMMIT');return r;}catch(e){await pg.exec('ROLLBACK');throw e;}},
};
const settings={name:'Test restaurant',address:'Confirmed test restaurant address',phone:'02229270046',active:true,preparation_minutes:25,schedule_days:7,slot_capacity:8,delivery_paise:4000,gst_basis_points:500,grace_hours:24,hours:Array.from({length:7},(_,weekday)=>({weekday,opens:'08:00',closes:'24:00',closed:false})),zones:[{pin_code:'400063',radius_km:2,latitude:19.166096,longitude:72.852022}]};
const snapshot={bills:[],closings:[],openDays:{},branchSettings:{},restaurants:[{id:'pos-test',name:'Test restaurant',active:true}],menus:{'pos-test':[{id:'item-42',name:'Dosa',category:'South Indian',price:9500,priceType:'exclusive',cgstBP:250,sgstBP:250,active:true,available:true,sectionPrices:{website:10500}}]}};
let unavailable=false, events:any[]=[],published:any[]=[],statusRequests:string[]=[];
const bridge=async (action:string,payload:unknown,id?:string):Promise<any>=>{
 const clean=validateBridgePayload(action,payload);
 if(unavailable)throw Object.assign(new Error('Simulated network outage'),{status:503});
 if(action==='link')return {ok:true};
 if(action==='catalog'){published.push(clean);return {ok:true};}
 if(action==='orders')return {orders:structuredClone(events)};
 if(action==='ack'){events=events.filter(e=>!(clean['events'] as any[]).some(a=>a.sequence===e.sequence));return {ok:true};}
 if(action==='status'){if(id)statusRequests.push(id);return {ok:true};}
 throw new Error('Unsupported test action');
};
let sync=createWebsiteSync(sql,bridge,()=>true);
beforeAll(async()=>{
 await pg.exec('CREATE TABLE demo_staff(username text PRIMARY KEY,role text,active boolean); CREATE TABLE demo_snapshots(account_key text PRIMARY KEY,payload jsonb);');
 await pg.query('INSERT INTO demo_snapshots VALUES($1,$2::jsonb)',['owner',JSON.stringify(snapshot)]);
 await pg.exec("INSERT INTO demo_staff VALUES('assigned','manager',true),('other','manager',true)");
 await sync.link('pos-test','central',settings,'website',['assigned'],true);
},30000);
afterAll(()=>pg.close());
test('Website publication uses the selected section, exact paise and both availability flags',()=>{
 const result=projectWebsiteCatalog(snapshot,'pos-test',settings,'website');
 expect(result.items[0].price).toBe(10500);
 const hidden=structuredClone(snapshot);hidden.menus['pos-test'][0].available=false;
 expect(projectWebsiteCatalog(hidden,'pos-test',settings,'website').items[0].active).toBe(false);
});
test('Inclusive or inconsistent taxes cannot silently change website totals',()=>{
 const inclusive=structuredClone(snapshot);inclusive.menus['pos-test'][0].priceType='inclusive';
 expect(()=>projectWebsiteCatalog(inclusive,'pos-test',settings,'website')).toThrow('GST-exclusive');
 expect(()=>projectWebsiteCatalog(snapshot,'pos-test',{...settings,gst_basis_points:1200},'website')).toThrow('GST must match');
 expect(()=>projectWebsiteCatalog(snapshot,'pos-test',settings,'missing')).toThrow('every website section price');
});
test('All 137 website dishes enter a dedicated section without replacing the existing 16-item menu',()=>{
 const original=structuredClone(snapshot);
 original.menus['pos-test']=Array.from({length:16},(_,i)=>({...snapshot.menus['pos-test'][0],id:'old-'+i,name:'Existing dish '+i}));
 const source={settings,items:Array.from({length:137},(_,i)=>({id:'central-m'+(i+1),name:i===0?'Aam Ras':'Supplied dish '+i,category:'snacks',price_paise:i===0?22000:9500+i,available:true}))};
 const imported=importWebsiteMenuIntoSnapshot(original,'pos-test',source);
 expect(imported.state.menus['pos-test'].slice(0,16)).toEqual(original.menus['pos-test']);
 expect(imported.state.menus['pos-test']).toHaveLength(153);
 expect(imported.links).toHaveLength(137);
 expect(imported.links[0]).toEqual({external_item_id:'web-central-m1',menu_id:'central-m1'});
 const clean=projectWebsiteCatalog(imported.state,'pos-test',settings,imported.sectionId);
 expect(clean.items).toHaveLength(137);expect(clean.items[0].price).toBe(22000);
 expect(importWebsiteMenuIntoSnapshot(imported.state,'pos-test',source).state.menus['pos-test']).toHaveLength(153);
});
test('Only explicitly assigned managers can access the linked outlet',async()=>{
 expect(await sync.canAccess('pos-test','assigned','manager')).toBe(true);
 expect(await sync.canAccess('pos-test','other','manager')).toBe(false);
 expect(await sync.canAccess('pos-test','assigned','cashier')).toBe(false);
 expect(await sync.canAccess('pos-test','owner','owner')).toBe(true);
});
test('Legacy JSONB-string workspaces import and publish the same exact prices as object workspaces',()=>{
 const source={settings,items:[{id:'central-m1',name:'Aam Ras',category:'snacks',price_paise:22000,available:true}]};
 const imported=importWebsiteMenuIntoSnapshot(JSON.stringify(snapshot),'pos-test',source);
 expect(imported.state.menus['pos-test']).toHaveLength(2);
 expect(projectWebsiteCatalog(JSON.stringify(imported.state),'pos-test',settings,imported.sectionId).items).toEqual([{id:'web-central-m1',name:'Aam Ras',category:'snacks',price:22000,active:true}]);
});
test('Durable synchronization decodes the real legacy workspace representation',async()=>{
 await pg.query('UPDATE demo_snapshots SET payload=$1::jsonb',[JSON.stringify(JSON.stringify(snapshot))]);
 const legacy=createWebsiteSync(sql,bridge,()=>true);
 await legacy.cycle();
 expect(published).toHaveLength(1);
 expect(published[0].items[0].price).toBe(10500);
 const [connection]:any=await sql.unsafe('SELECT last_error FROM tw_website_links');
 expect(connection.last_error).toBeNull();
 await pg.query('UPDATE demo_snapshots SET payload=$1::jsonb',[JSON.stringify(snapshot)]);
});
test('String-valued JSON database columns retain taxes, customer orders and pending commands',async()=>{
 const driver={...sql,unsafe:async(query:string,values:unknown[]=[])=>{
  const rows=await sql.unsafe(query,values);
  return rows.map((row:any)=>Object.fromEntries(Object.entries(row).map(([key,value])=>[key,['settings','payload','pending','managers'].includes(key)&&value!==null?JSON.stringify(value):value])));
 }};
 const real=createWebsiteSync(driver,bridge,()=>true);
 const config=await real.configuration('pos-test');
 expect(config.settings.gst_basis_points).toBe(500);
 expect(config.managers).toEqual(['assigned']);
 await pg.exec('UPDATE tw_website_links SET published_digest=NULL,next_attempt_at=now()');
 await real.cycle();
 expect(published).toHaveLength(2);
 expect(published[1].items[0].price).toBe(10500);
 const [connection]:any=await sql.unsafe('SELECT last_error FROM tw_website_links');expect(connection.last_error).toBeNull();
 const id='56b5f687-a3cb-443b-bf44-73986c890ef2';
 await sql.unsafe('INSERT INTO tw_website_inbox(external_id,website_order_id,pos_id,sequence,payload) VALUES($1,$2,$3,$4,$5::jsonb)',[id,id,'pos-test',2,JSON.stringify({id,status:'received',payment_status:'unpaid',name:'Driver regression',items:[]})]);
 const record=(await real.orders('pos-test'))[0];expect(record.name).toBe('Driver regression');expect(record.payment_status).toBe('unpaid');
 await real.command('pos-test',{pos_id:'pos-test',id,status:'accepted',prep:25});
 for(let i=0;i<50;i++){const [r]:any=await sql.unsafe('SELECT state FROM tw_website_commands WHERE website_order_id=$1',[id]);if(r?.state==='done')break;await Bun.sleep(10);}
 const [command]:any=await sql.unsafe('SELECT state FROM tw_website_commands WHERE website_order_id=$1',[id]);expect(command.state).toBe('done');
 await sql.unsafe('DELETE FROM tw_website_commands WHERE website_order_id=$1',[id]);await sql.unsafe('DELETE FROM tw_website_inbox WHERE website_order_id=$1',[id]);statusRequests=[];published.pop();
});
test('Inbox commits before acknowledgment and retains a permanent identity on replay',async()=>{
 const order={id:'48b5f687-a3cb-443b-bf44-73986c890ef2',sequence:1,reference:'PF-123456789A',status:'received',payment_status:'unpaid',total_paise:11025,items:[{name:'Dosa',quantity:1,price_paise:10500}]};
 events=[order];await sync.cycle();
 const first=(await sync.orders('pos-test'))[0];
 expect(first.payment_status).toBe('unpaid');expect(first.total_paise).toBe(11025);expect(events).toHaveLength(0);
 events=[order];await sync.cycle();
 expect((await sync.orders('pos-test'))[0].external_id).toBe(first.external_id);
 expect((await sync.orders('pos-test')).length).toBe(1);
 expect(published).toHaveLength(1);
});
test('An outage retains inbox orders and status commands across a process restart',async()=>{
 unavailable=true;
 await sync.command('pos-test',{pos_id:'pos-test',id:'48b5f687-a3cb-443b-bf44-73986c890ef2',status:'accepted',prep:25});
 // Wait for the fire-and-forget attempt by observing durable state, not by relying on a process timer.
 for(let i=0;i<50;i++){const r:any=await sql.unsafe('SELECT attempts FROM tw_website_commands');if(r[0]?.attempts>0)break;await Bun.sleep(10);}
 expect((await sync.orders('pos-test'))[0].pending.state).toBe('pending');
 const [stored]:any=await sql.unsafe('SELECT id FROM tw_website_commands');
 sync=createWebsiteSync(sql,bridge,()=>true);unavailable=false;
 await pg.exec("UPDATE tw_website_commands SET next_attempt_at=now(); UPDATE tw_website_links SET next_attempt_at=now()");
 await sync.cycle();
 expect(statusRequests).toEqual([stored.id]);
 expect((await sync.orders('pos-test'))[0].pending).toBeNull();
 expect((await sql.unsafe("SELECT state FROM tw_website_commands"))[0]?.state).toBe('done');
});
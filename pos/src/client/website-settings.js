(function(){
 window.twWebsiteSettings=async function(root,outlet,info){
  const response=await cloudReq('/api/website-orders/config?outlet='+encodeURIComponent(outlet));
  if(!response.ok){info.textContent=response.body.error||'Connection unavailable';return;}
  const accounts=await cloudReq('/api/staff/accounts');
  const record=response.body,form=document.createElement('form');form.className='panel';root.append(form);
  function element(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
  function field(label,type,value,change){const l=element('label',label),i=element('input');i.className='input';i.type=type;i.value=value??'';i.oninput=()=>change(type==='number'?Number(i.value):i.value);l.append(i);form.append(l);return i;}
  const title=element('h3','Pritam connection · '+selectedName());form.append(title);
  const label=element('label','Website outlet'),select=element('select');select.className='input';label.append(select);form.append(label);
  select.append(new Option('Select the matching website outlet',''));
  for(const o of record.outlets)select.append(new Option(o.settings.name,o.id));
  select.value=record.connection?.website_outlet_id||'';
  const sectionLabel=element('label','Website price section'),section=element('select');section.className='input';section.append(new Option('Saved base price',''));
  for(const s of data.sections?.[outlet]||[])section.append(new Option(s.name,s.id));
  section.value=record.connection?.price_section||'';sectionLabel.append(section);form.append(sectionLabel);
  const catalogLabel=element('label','Synchronize saved Tablewise menu and settings'),catalog=element('input');catalog.type='checkbox';catalog.checked=record.connection?.sync_catalog===true;catalogLabel.prepend(catalog);form.append(catalogLabel);
  const fields=element('div');form.append(fields);
  let settings=record.connection?.settings?structuredClone(record.connection.settings):null;
  function render(){
   fields.replaceChildren();if(!settings)return;
   function f(label,type,key,scale=1){const l=element('label',label),i=element('input');i.className='input';i.type=type;i.value=type==='number'?settings[key]/scale:settings[key];i.oninput=()=>settings[key]=type==='number'?Math.round(Number(i.value)*scale):i.value;l.append(i);fields.append(l);}
   f('Restaurant name','text','name');f('Full address','text','address');f('Phone','tel','phone');
   f('Preparation time · minutes','number','preparation_minutes');f('Pickup scheduling · days','number','schedule_days');f('Orders per pickup slot','number','slot_capacity');f('Delivery charge · ₹','number','delivery_paise',100);f('GST · %','number','gst_basis_points',100);f('Receipt access after completion · hours','number','grace_hours');
   const activeLabel=element('label','Accept website orders'),active=element('input');active.type='checkbox';active.checked=settings.active;active.onchange=()=>settings.active=active.checked;activeLabel.prepend(active);fields.append(activeLabel);
   fields.append(element('h4','Operating hours · India time'));
   for(const h of settings.hours){
    const row=element('div');row.append(element('strong',['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][h.weekday]));
    for(const key of ['opens','closes']){const l=element('label',key==='opens'?'Opens':'Closes'),i=element('input');i.className='input';i.value=h[key].slice(0,5);i.setAttribute('aria-label',key+' '+h.weekday);i.oninput=()=>h[key]=i.value;l.append(i);row.append(l);}
    const l=element('label','Closed'),i=element('input');i.type='checkbox';i.checked=h.closed;i.onchange=()=>h.closed=i.checked;l.prepend(i);row.append(l);fields.append(row);
   }
   fields.append(element('h4','Delivery coverage'));
   for(const [index,z] of settings.zones.entries()){
    const row=element('div');for(const [key,label,type] of [['pin_code','PIN code','text'],['radius_km','Radius · km','number'],['latitude','Restaurant latitude','number'],['longitude','Restaurant longitude','number']]){
     const l=element('label',label),i=element('input');i.className='input';i.type=type;i.step='any';i.value=z[key]??'';i.oninput=()=>z[key]=type==='number'?Number(i.value):i.value;l.append(i);row.append(l);
    }
    const remove=element('button','Remove delivery area');remove.type='button';remove.className='btn';remove.onclick=()=>{settings.zones.splice(index,1);render();};row.append(remove);fields.append(row);
   }
   const add=element('button','Add delivery area');add.type='button';add.className='btn';add.onclick=()=>{settings.zones.push({pin_code:'',radius_km:null,latitude:null,longitude:null});render();};fields.append(add);
  }
  select.onchange=()=>{settings=structuredClone(record.outlets.find(o=>o.id===select.value)?.settings??null);render();};render();
  form.append(element('h4','Managers allowed to handle this outlet'));
  const managers=new Set(record.connection?.managers||[]);
  for(const a of accounts.ok?accounts.body.accounts.filter(a=>a.role==='manager'&&a.active):[]){const l=element('label',a.username),i=element('input');i.type='checkbox';i.checked=managers.has(a.username);i.onchange=()=>i.checked?managers.add(a.username):managers.delete(a.username);l.prepend(i);form.append(l);}
  const save=element('button','Save connection & synchronize');save.type='submit';save.className='btn primary';form.append(save);
  const importMenu=element('button','Import current website menu');importMenu.type='button';importMenu.className='btn';form.append(importMenu);
  importMenu.onclick=async()=>{
   if(!select.value){info.textContent='Select the matching website outlet';return;}
   if(cloudDirty||cloudBusy){info.textContent='Save or synchronize your register before importing';return;}
   if(!await uxConfirm('Import the current website menu into a dedicated Website section, preserve other sections, and enable menu/order synchronization?'))return;
   importMenu.disabled=true;
   try{const r=await cloudReq('/api/website-orders/import',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({outlet,website_outlet_id:select.value})});if(!r.ok){info.textContent=r.body.error||'Import failed';return;}info.textContent=r.body.items+' menu items imported';await cloudLoad(true);form.remove();}catch(e){info.textContent='Import unavailable; refresh and retry safely';}finally{importMenu.disabled=false;}
  };
  const cancel=element('button','Close');cancel.type='button';cancel.className='btn';cancel.onclick=()=>form.remove();form.append(cancel);
  form.onsubmit=async e=>{
   e.preventDefault();if(!settings||!select.value){info.textContent='Select the matching website outlet';return;}
   if(!await uxConfirm('Link this real Tablewise restaurant to '+settings.name+(catalog.checked?' and replace the website menu with its saved Tablewise menu and these settings?':' for order and status synchronization, keeping both menus unchanged?')))return;
   save.disabled=true;
   try{const r=await cloudReq('/api/website-orders/config',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({outlet,website_outlet_id:select.value,settings,price_section:section.value,sync_catalog:catalog.checked,managers:[...managers]})});info.textContent=r.ok?(r.body.connection?.last_error||'Connection saved; synchronization active'):r.body.error||'Save failed';if(r.ok&&!r.body.connection?.last_error)form.remove();}catch(e){info.textContent='Connection unavailable; no customer order was discarded';}finally{save.disabled=false;}
  };
 };
})();
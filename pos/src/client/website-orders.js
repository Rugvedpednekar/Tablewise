// Separate from shared workspace snapshots; all customer fields rendered as text.
(function(){
 navnames.websiteOrders="Website Orders";icons.websiteOrders="▤";
 const previous=draw;let generation=0,timer=null;
 const transitions={received:["accepted","rejected"],accepted:["preparing","cancelled"],preparing:["ready","out_for_delivery","cancelled"],ready:["collected","cancelled"],out_for_delivery:["delivered","cancelled"]};
 function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);return n;}
 function button(text,fn){const b=node("button",text);b.className="btn";b.type="button";b.onclick=fn;return b;}
 async function request(path,body){return cloudReq(path,body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});}
 // Accepted website orders become open, unpaid parcel orders; billing happens when staff completes them.
 function openWebsiteParcel(outlet,order){
  data.orders=data.orders||[];
  const existing=data.orders.find(o=>o.websiteOrderId===order.id||o.id==="o-web-"+order.id)||(data.bills||[]).find(b=>b.checkoutOrderId==="o-web-"+order.id);if(existing)return existing;
  const menu=data.menus[outlet]||[],missing=[];
  const lines=(order.items||[]).map(i=>{const m=menu.find(x=>x.id===i.external_item_id);if(!m){missing.push(i.name);return null;}return{id:m.id,name:m.name,code:m.code,price:i.price_paise,qty:i.quantity,note:[i.customization&&i.customization!=="Regular"?i.customization:"",i.instructions||""].filter(Boolean).join(" · ")};}).filter(Boolean);
  if(missing.length)throw Error("Not in the Tablewise menu: "+missing.join(", "));
  const sec=(data.sections[outlet]||[]).find(x=>x.id===outlet+"-website")||(data.sections[outlet]||[]).find(x=>x.kind==="takeaway");
  if(!sec)throw Error("Add a takeaway section first");
  const old=JSON.stringify(data),now=new Date().toISOString(),day=getOpenDay(true);
  const o={id:"o-web-"+order.id,customer:{name:order.name,mobile:order.mobile,address:order.address||null},websiteInstructions:order.instructions||"",websiteTotalPaise:order.total_paise,paymentStatus:"unpaid",restaurantId:outlet,sectionId:sec.id,tableId:"",status:"open",label:"Parcel",websiteOrderId:order.id,websiteReference:order.reference,websiteType:order.order_type,note:"Website "+order.reference+" · "+order.name+" · "+order.mobile+(order.instructions?" · "+order.instructions:""),parcelDayId:day.id,parcelDay:day.date,createdAt:now,updatedAt:now,cart:lines};
  data.orders.push(o);
  if(typeof window.twParcelOrderNumber==="function"&&outlet===selected)window.twParcelOrderNumber(o,day);
  if(!saveTheData(old))throw Error("Could not save the parcel");
  return o;
 }
 window.twOpenWebsiteParcel=openWebsiteParcel;
 draw=function(){
  previous.apply(this,arguments);clearTimeout(timer);const seq=++generation;
  if(tab!=="websiteOrders")return;
  let outlet=selected;const root=document.getElementById("content");root.replaceChildren();
  const title=node("h2","Website Orders · "+selectedName());root.append(title);
  const info=node("p","Loading website orders…");root.append(info);
  const controls=node("div");root.append(controls);
  controls.append(button("Refresh",()=>draw()));
  if(staffRole==='owner')controls.append(button('Connection settings',()=>twWebsiteSettings(root,outlet,info)));
  controls.append(button("Publish saved menu",async()=>{const r=await request("/api/website-orders/catalog",{outlet});info.textContent=r.ok?"Catalog published.":r.body.error||"Publish failed";}));
  const list=node("div");root.append(list);
  async function load(){
   try{
    const r=await request("/api/website-orders?outlet="+encodeURIComponent(outlet));
    if(seq!==generation||tab!=="websiteOrders")return;
    if(!r.ok){info.textContent=r.body.error||"Unable to load orders";list.replaceChildren();return;}
    if(!r.body.connection&&(r.body.linked||[]).length){const linked=r.body.linked;const known=linked.find(id=>data.restaurants.some(x=>x.id===id));if(known&&known!==selected){selected=known;const pick=document.getElementById("restaurant");if(pick)pick.value=selected;draw();return;}outlet=linked[0];return load();}
    info.textContent=r.body.orders.length+" orders · Payment not collected online"+(r.body.connection?.last_error?' · '+r.body.connection.last_error:r.body.connection?.last_synced_at?' · Last synced '+new Date(r.body.connection.last_synced_at).toLocaleTimeString(): ' · Connection not configured');list.replaceChildren();
    const recover=r.body.orders.filter(o=>['accepted','preparing','ready','out_for_delivery'].includes(o.status)&&!(data.orders||[]).some(x=>x.websiteOrderId===o.id));let recovered=0;for(const o of recover){try{openWebsiteParcel(outlet,o);recovered++;}catch(e){info.textContent='Could not open '+o.reference+' for billing: '+e.message;}}if(recovered)showToast(recovered+' accepted website order'+(recovered>1?'s':'')+' added to Open Parcel Orders');
    for(const order of r.body.orders){
     const card=node("section");card.className="panel";card.append(node("h3",order.reference+" · "+order.status));
     card.append(node("p",order.order_type+(order.scheduled?" · "+new Date(order.pickup_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}):"")));
     card.append(node("p",order.name+" · "+order.mobile));
     if(order.address)card.append(node("p",Object.values(order.address).filter(v=>typeof v==="string").join(", ")));
     for(const item of order.items)card.append(node("p",item.quantity+" × "+item.name+" · "+(item.instructions||"")));
     card.append(node("p","₹"+(order.total_paise/100).toFixed(2)+" · "+order.payment_status));
     if(order.pending)card.append(node('p',order.pending.state==='failed'?'Update failed: '+order.pending.error:'Update pending: '+order.pending.status));
     if(['accepted','preparing','ready','out_for_delivery'].includes(order.status)){const open=(data.orders||[]).find(o=>o.websiteOrderId===order.id);card.append(open?node('p','Billing: '+(open.status==='open'?'open parcel '+(open.parcelSeq?"P-"+open.parcelSeq:""):open.status)):button('Open for billing',()=>{try{openWebsiteParcel(outlet,order);draw();}catch(e){info.textContent=e.message;}}));}
     for(const status of (transitions[order.status]||[])){
      if(order.pending?.state==='pending')continue;
      if(status==="ready"&&order.order_type!=="pickup"||status==="out_for_delivery"&&order.order_type!=="delivery")continue;
      card.append(button(status.replaceAll("_"," "),async()=>{if((status==="cancelled"||status==="rejected")&&!await uxConfirm("Confirm "+status+"?"))return;const r=await request("/api/website-orders/status",{outlet,id:order.id,status,prep:order.preparation_minutes});if(!r.ok){info.textContent=r.body.error||"Update failed";return;}if(status==="accepted"){try{const p=openWebsiteParcel(outlet,order);showToast("Accepted · opened as "+(p.parcelSeq?"P-"+p.parcelSeq:p.label)+" for billing");}catch(e){info.textContent="Accepted, but not opened for billing: "+e.message;return;}}draw();}));
     }
     list.append(card);
    }
    timer=setTimeout(load,15000);
   }catch(err){if(seq===generation){info.textContent="Connection unavailable · showing last loaded orders";timer=setTimeout(load,15000);}}
  }
  load();
 };
})();

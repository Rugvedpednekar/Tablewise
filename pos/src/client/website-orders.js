// Separate from shared workspace snapshots; all customer fields rendered as text.
(function(){
 navnames.websiteOrders="Website Orders";icons.websiteOrders="▤";
 const previous=draw;let generation=0,timer=null;
 const transitions={received:["accepted","rejected"],accepted:["preparing","cancelled"],preparing:["ready","out_for_delivery","cancelled"],ready:["collected","cancelled"],out_for_delivery:["delivered","cancelled"]};
 function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);return n;}
 function button(text,fn){const b=node("button",text);b.className="btn";b.type="button";b.onclick=fn;return b;}
 async function request(path,body){return cloudReq(path,body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});}
 draw=function(){
  previous.apply(this,arguments);clearTimeout(timer);const seq=++generation;
  if(tab!=="websiteOrders")return;
  const outlet=selected,root=document.getElementById("content");root.replaceChildren();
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
    if(!r.body.connection){const linked=(r.body.linked||[]).filter(id=>data.restaurants.some(x=>x.id===id));if(linked.length===1&&linked[0]!==selected){selected=linked[0];const pick=document.getElementById("restaurant");if(pick)pick.value=selected;draw();return;}if(linked.length){info.textContent="Website orders are linked to "+linked.map(id=>data.restaurants.find(x=>x.id===id).name).join(", ")+". Select it above.";list.replaceChildren();timer=setTimeout(load,15000);return;}}
    info.textContent=r.body.orders.length+" orders · Payment not collected online"+(r.body.connection?.last_error?' · '+r.body.connection.last_error:r.body.connection?.last_synced_at?' · Last synced '+new Date(r.body.connection.last_synced_at).toLocaleTimeString(): ' · Connection not configured');list.replaceChildren();
    for(const order of r.body.orders){
     const card=node("section");card.className="panel";card.append(node("h3",order.reference+" · "+order.status));
     card.append(node("p",order.order_type+(order.scheduled?" · "+new Date(order.pickup_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}):"")));
     card.append(node("p",order.name+" · "+order.mobile));
     if(order.address)card.append(node("p",Object.values(order.address).filter(v=>typeof v==="string").join(", ")));
     for(const item of order.items)card.append(node("p",item.quantity+" × "+item.name+" · "+(item.instructions||"")));
     card.append(node("p","₹"+(order.total_paise/100).toFixed(2)+" · "+order.payment_status));
     if(order.pending)card.append(node('p',order.pending.state==='failed'?'Update failed: '+order.pending.error:'Update pending: '+order.pending.status));
     for(const status of (transitions[order.status]||[])){
      if(order.pending?.state==='pending')continue;
      if(status==="ready"&&order.order_type!=="pickup"||status==="out_for_delivery"&&order.order_type!=="delivery")continue;
      card.append(button(status.replaceAll("_"," "),async()=>{if((status==="cancelled"||status==="rejected")&&!await uxConfirm("Confirm "+status+"?"))return;const r=await request("/api/website-orders/status",{outlet,id:order.id,status,prep:order.preparation_minutes});if(r.ok)draw();else info.textContent=r.body.error||"Update failed";}));
     }
     list.append(card);
    }
    timer=setTimeout(load,15000);
   }catch(err){if(seq===generation){info.textContent="Connection unavailable · showing last loaded orders";timer=setTimeout(load,15000);}}
  }
  load();
 };
})();

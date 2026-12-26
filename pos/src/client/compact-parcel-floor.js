/* Compact occupied tables and day-scoped P-1, P-2 parcel keyboard workflow. */
(function(){
"use strict";
var css=document.createElement("style");
css.id="tw-compact-occupied-parcels-v1";
css.textContent=[
 // The old floor remains responsible for hit targets/order state.
 "#content .fl-root:not(.fl-billing) .fl-table-grid{display:grid!important;grid-template-columns:repeat(auto-fill,96px)!important;justify-content:start!important;align-items:start!important;gap:12px!important}",
 "#content .fl-root:not(.fl-billing) .fl-table-grid>button{box-sizing:border-box!important;width:96px!important;min-width:96px!important;max-width:96px!important;height:102px!important;min-height:102px!important;max-height:102px!important;padding:9px 7px!important;border-radius:10px!important;overflow:hidden!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:0!important;line-height:1.1!important;text-align:center!important}",
"#content .fl-root:not(.fl-billing) .fl-table-grid>button.tw-table-hidden{display:none!important}",
"#content .fl-root:not(.fl-billing) .fl-table-grid>button.tw-table-number-card{font-size:0!important;color:transparent!important}",
"#content .fl-root:not(.fl-billing) .fl-table-grid>button.tw-table-number-card>*:not(.tw-table-only-number){display:none!important}",
"#content .fl-root:not(.fl-billing) .fl-table-grid>button.tw-table-number-card .tw-table-only-number{display:block!important;width:100%;color:#f1fff8!important;font-weight:850!important;font-size:32px!important;line-height:1!important;text-align:center!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}",
 "#content .fl-root:not(.fl-billing) .fl-table-grid>button :is(strong,b){font-size:26px!important;line-height:1.1!important}",
 "#content .fl-root:not(.fl-billing) .fl-table-grid>button :is(small,span){font-size:11px!important;max-width:100%;overflow:hidden!important;text-overflow:ellipsis!important}",
 // Free tables are reachable by typing the table number; only active orders show tiles.
 "#content .fl-root:not(.fl-billing) .fl-table-grid>button:not(.tw-table-occupied):not(.occupied):not([data-status='occupied']){display:none!important}",
 "#content .fl-root:not(.fl-billing) button[hidden]{display:none!important}",
 "#content .fl-root:not(.fl-billing) .tw-open-table-action{margin:8px 0 0 10px;padding:10px 15px;border:1px solid #45b88c;border-radius:9px;background:#126b52;color:white;font-size:13px;font-weight:800;min-height:43px;cursor:pointer}",
 "#content .fl-root:not(.fl-billing) .tw-table-open-entry{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 16px}",
 "#content .fl-root:not(.fl-billing) .tw-table-open-entry input{width:110px;min-height:42px;padding:8px;border:1px solid #6a9b8d;border-radius:8px}",
"#content .fl-root:not(.fl-billing) .fl-parcels{display:grid!important;grid-template-columns:repeat(auto-fill,110px)!important;justify-content:start!important;align-items:start!important;gap:12px!important;background:transparent!important;border:0!important;box-shadow:none!important}",
 "#content .fl-root:not(.fl-billing) .fl-parcels>button[data-fl='parcel-open']{box-sizing:border-box!important;width:110px!important;min-width:110px!important;max-width:110px!important;height:68px!important;min-height:68px!important;max-height:68px!important;padding:9px 10px!important;display:flex!important;align-items:center!important;justify-content:center!important;text-align:center!important;border:1px solid #4aa48a!important;border-radius:9px!important;background:#193b38!important;color:#f3fff8!important;box-shadow:none!important;font-size:20px!important;font-weight:850!important;letter-spacing:.3px!important}",
 "#content .fl-root:not(.fl-billing) .fl-parcels>button[data-fl='parcel-open']:hover{background:#21664e!important;border-color:#71dfaa!important}",
 "#content .fl-root:not(.fl-billing) .fl-parcels .tw-parcel-card-number{font-size:19px!important;font-weight:850!important;color:inherit!important}",
 "@media(max-width:760px){#content .fl-root:not(.fl-billing) .fl-parcels{grid-template-columns:repeat(auto-fill,110px)!important;gap:10px!important}#content .fl-root:not(.fl-billing) .fl-parcels>button[data-fl='parcel-open']{width:110px!important;min-width:110px!important;max-width:110px!important;height:68px!important;min-height:68px!important;max-height:68px!important;justify-content:center!important}}"
].join("");
document.head.appendChild(css);
function twOrderType(order){
 var sec=(data.sections?.[selected]||[]).find(function(x){return x&&x.id===order?.sectionId;});
 var name=String(sec?.name||"").toLowerCase().replace(/[^a-z0-9]+/g,"");
 var channel=String(order?.channel||order?.source||"").toLowerCase().replace(/[^a-z0-9]+/g,"");
 var explicit=String(order?.orderType||"").toLowerCase();
 if(explicit==="zomato"||explicit==="takeaway"||explicit==="parcel")return explicit;
 if(name==="parcel")return "parcel";
 if(name==="zomato")return "zomato";
 if(name==="takeaway")return "takeaway";
 if(channel==="zomato")return "zomato";
 if(channel==="takeaway")return "takeaway";
 return "parcel";
}
window.twOrderType=twOrderType;
function twPrefix(type){return type==="zomato"?"Z":type==="takeaway"?"T":"P";}
function isTakeaway(order){
 if(!order||order.restaurantId!==selected)return false;
 var sec=(data.sections[selected]||[]).find(function(x){return String(x.id)===String(order.sectionId);});
 if(sec&&(/^(takeaway|takeout|parcel|zomato)$/i.test(String(sec.kind||""))||/parcel|takeaway|zomato/i.test(String(sec.name||""))))return true;
 // Older orders may retain the Parcel label even if a section was renamed or deleted.
 return !order.tableId&&(/^(parcel|p-\d+)(\s|$)/i.test(String(order.label||""))||
  /^(parcel|takeaway)$/i.test(String(order.channel||order.type||"")));
}
function isParcelSection(sec){
 return !!sec&&(/^(takeaway|takeout|parcel|zomato)$/i.test(String(sec.kind||""))||
  /parcel|takeaway|zomato/i.test(String(sec.name||"")));
}
window.twIsParcelSection=isParcelSection;
function dayFor(iso){
 var d=new Date(iso||Date.now());
 return Number.isFinite(d.getTime())?new Date(d.getTime()+330*60000).toISOString().slice(0,10):"";
}
function keyFor(order){
 if(order.parcelDayId)return String(order.parcelDayId);
 if(order.parcelDay)return String(order.parcelDay);
 var active=data.openDays&&data.openDays[selected];
 // Historical, unnumbered orders use their actual date, not the current day.
 return dayFor(order.createdAt)||active?.date||"";
}
function currentDay(){
 var day=data.openDays&&data.openDays[selected];
 return day||getOpenDay(false)||{id:selected+"@"+dayFor(),date:dayFor()};
}
function parcelOrders(){
 return (data.orders||[]).filter(isTakeaway);
}
function parcelSequence(order,dayId){
 var value=Number(order.parcelSeq);
 return Number.isSafeInteger(value)&&value>0&&String(order.parcelDayId||order.parcelDay)===String(dayId)?value:0;
}
function sequenceFor(dayId,existing,type){
 type=type||"parcel";
 var used=new Set();
 parcelOrders().forEach(function(order){
  // An empty, unused reservation does not consume the daily P-number.
  // Completed, occupied and explicitly cancelled parcels keep their numbers.
  if(order.status==="open"&&!hasSavedParcelItems(order))return;
  if(order.status==="void"&&/^(Empty parcel abandoned|Empty table closed)$/i.test(String(order.voidReason||"")))return;
  if(twOrderType(order)!==type)return;
  var value=parcelSequence(order,dayId);
  if(value)used.add(value);
 });
 (data.bills||[]).filter(function(b){return b.restaurantId===selected;}).forEach(function(b){
  if(String(b.parcelDayId||b.businessDayId||b.day)!==String(dayId))return;
  // Older invoices may have used P-n as bill.number; treat those as historical
 // parcel references only, never as the normal invoice sequence.
 if(String(b.orderType||b.channel||"").toLowerCase()==="zomato"&&type!=="zomato")return;
 if(String(b.orderType||b.channel||"").toLowerCase()==="takeaway"&&type!=="takeaway")return;
 var token=String(b.parcelNumber||b.orderNumber||b.number||"");
 var prefix=twPrefix(type);
 if(token&&!token.startsWith(prefix+"-")&&String(b.orderType||b.channel||"").toLowerCase()!==type)return;
 var n=Number(b.parcelSeq)||Number(token.match(/^[PTZ]-(\d+)$/i)?.[1]);
  if(Number.isSafeInteger(n)&&n>0)used.add(n);
 });
 if(existing)used.delete(existing);
 var next=1;while(used.has(next))next++;
 return next;
}
function ensureNumbers(opts){
 opts=opts||{};
 // Assign all currently unnumbered open parcel orders before sync. Existing
 // tokens never change when a bill or a new order is created.
 var orders=parcelOrders().filter(function(o){return o.status==="open";}).sort(function(a,b){
  return String(a.createdAt||"").localeCompare(String(b.createdAt||""));
 });
 var changed=false,activeDay=null;
 orders.forEach(function(o){
  // Only a parcel holding an item is occupied; opening and leaving an
  // unused editor must not reserve a sequence number.
  if(!hasSavedParcelItems(o)||o.parcelSeq&&o.parcelDayId)return;
  if(!activeDay)activeDay=currentDay();
  var oldDate=dayFor(o.createdAt);
  // An explicitly reserved parcel uses its business-day key even when day-end
  // crossed midnight or the active business date differs from the wall clock.
  var dayId=o.parcelDayId||o.businessDayId||(oldDate&&activeDay.date!==oldDate?oldDate:activeDay.id);
  o.parcelSeq=sequenceFor(dayId,undefined,twOrderType(o));
  o.parcelDayId=dayId;
  o.parcelDay=dayId===activeDay.id?activeDay.date:oldDate||activeDay.date;
  o.label=twPrefix(twOrderType(o))+"-"+o.parcelSeq;
  o.orderType=twOrderType(o);
  changed=true;
 });
 return changed;
}
function hasSavedParcelItems(order){
 // Legacy reservations may be missing cart altogether. A reserved P token
 // alone must never count as a pending order or render a clickable card.
 if(!order||!Array.isArray(order.cart))return false;
 return order.cart.some(function(line){
  if(!line||typeof line!=="object")return false;
  var quantity=Number(line.qty??line.quantity??1);
  return Number.isFinite(quantity)&&quantity>0&&
   !!(line.id||line.code||line.name||line.itemId);
 });
}
function isEmptyParcel(order){
 return isTakeaway(order)&&order.status==="open"&&!hasSavedParcelItems(order);
}
function cleanupEmptyParcels(){
 var floor=findFloor();if(!floor)return 0;
 // Empty reserved P-n orders have no items and are not pending bills. Void
 // their records instead of deleting history or reusing reserved sequences.
 var stale=parcelOrders().filter(function(o){
  return isEmptyParcel(o)&&String(o.id)!==String(activeOrderId||"")&&
   !(data.bills||[]).some(function(b){return b.checkoutOrderId===o.id||b.orderId===o.id;});
 });
 if(!stale.length)return 0;
 var previous=JSON.stringify(data),stamp=new Date().toISOString();
 stale.forEach(function(o){
  o.status="void";o.voidAt=stamp;o.voidReason="Empty parcel abandoned";
  data.audit.push({action:"empty_parcel_discarded",restaurantId:selected,
   orderId:o.id,parcelSeq:o.parcelSeq||null,at:stamp});
 });
 if(!saveTheData(previous))return 0;
 return stale.length;
}
function readPending(){
 var seen=new Set();
 var list=parcelOrders().filter(function(o){
  if(o.status!=="open"||!hasSavedParcelItems(o))return false;
  var key=String(o.id||"");
  if(!key||seen.has(key))return false;
  seen.add(key);return true;
 });
 return list.sort(function(a,b){return String(a.createdAt||"").localeCompare(String(b.createdAt||""));});
}
function displayNumbers(){
 var tokens=new Map(),active=data.openDays&&data.openDays[selected];
 // Display only persisted parcel identities. Never manufacture P-1/P-2/P-3
 // placeholder labels for pending orders that have not received a sequence.
 readPending().forEach(function(o){
  var day=o.parcelDayId||keyFor(o)||"unknown";
  var n=parcelSequence(o,day);
  var type=twOrderType(o),prefix=twPrefix(type);
  tokens.set(String(o.id),{order:o,number:n,type:type,
   label:n?prefix+"-"+n:(type==="zomato"?"Zomato":type==="takeaway"?"Takeaway":"Parcel"),day:day,
   dayDate:o.parcelDay||dayFor(o.createdAt)||active?.date||""});
 });
 return tokens;
}
function findFloor(){
 if(tab!=="pos")return null;
 return document.querySelector("#content .fl-root:not(.fl-billing)");
}
function tableInput(floor){
 if(!floor)return null;
 var candidates=floor.querySelectorAll("input");
 for(var i=0;i<candidates.length;i++){
  var input=candidates[i];
  var hint=(input.getAttribute("placeholder")||"")+" "+(input.getAttribute("aria-label")||"");
  if(/table\s*(?:number|no\.?)/i.test(hint)||/^\s*1\s*,\s*2\s*,\s*3/i.test(hint))return input;
  var wrapper=input.parentElement;
  if(wrapper&&/table\s*(?:number|no\.?)/i.test(wrapper.textContent||"")&&
    wrapper.querySelectorAll("input").length===1)return input;
 }
 return null;
}
function applyTableNumbers(floor){
 var grid=floor.querySelector(".fl-table-grid");if(!grid)return;
 var tables=data.tables[selected]||[];
 var openIds=new Set((data.orders||[]).filter(function(o){
  return o.restaurantId===selected&&o.status==="open"&&o.tableId;
 }).map(function(o){return String(o.tableId);}));
 Array.from(grid.querySelectorAll("button")).forEach(function(btn){
  var id=btn.dataset.tableId||btn.dataset.id||btn.getAttribute("data-table-id")||
   btn.getAttribute("data-id")||"";
  var first=btn.querySelector("strong,b");
  var displayed=first?first.textContent.trim():btn.textContent.trim().match(/^\d+/)?.[0]||"";
  var table=tables.find(function(t){return String(t.id)===String(id);})||
   tables.find(function(t){return String(t.name).trim()===displayed;});
  if(!table)return;
  var occupied=openIds.has(String(table.id));
  btn.classList.toggle("tw-table-number-card",occupied);
  btn.classList.toggle("tw-table-occupied",occupied);
  btn.classList.toggle("tw-table-hidden",!occupied);
  if(!occupied)return;
  var label=btn.querySelector(".tw-table-only-number");
  if(!label){label=document.createElement("span");label.className="tw-table-only-number";btn.appendChild(label);}
  if(label.textContent!==String(table.name))label.textContent=String(table.name);
  btn.setAttribute("aria-label","Open occupied table "+table.name);
 });
}
function scrubStaleParcelButtons(floor,validIds){
 // Legacy floor layouts can leave P-1 etc. outside .fl-parcels even when the
 // heading's pending count is zero. Hide orphan labels instead of modifying
 // invoice/order history. Valid card click targets are preserved.
 if(!floor||typeof floor.querySelectorAll!=="function")return;
 Array.from(floor.querySelectorAll("button")).forEach(function(button){
  if(!/^P-\d+$/i.test(String(button.textContent||"").trim()))return;
  var id=String(button.dataset?.twParcelOrderId||button.dataset?.orderId||
   button.dataset?.id||button.getAttribute("data-order-id")||"");
  var valid=!!id&&validIds.has(id);
  if(!valid)button.hidden=true;
 });
}
function renderFloor(){
 var floor=findFloor();if(!floor)return;
 cleanupEmptyParcels();
 applyTableNumbers(floor);
 var lookup=tableInput(floor);
 if(lookup){
  lookup.setAttribute("autocomplete","off");
  lookup.setAttribute("aria-label","Table number or P parcel number");
  lookup.setAttribute("placeholder","Table no. / P / P1 / Z");
 }
 ensureTableOpenButton(floor,lookup);
 var orders=readPending(),tokens=displayNumbers();
 var validIds=new Set(orders.map(function(o){return String(o.id);}));
 // Scrub stale legacy P cards even if the floor uses another container name.
 scrubStaleParcelButtons(floor,validIds);
 var parcels=floor.querySelector(".fl-parcels");if(!parcels)return;
 var existing=Array.from(parcels.querySelectorAll('button[data-fl="parcel-open"]'));
 var used=new Set();
 var cards=orders.map(function(order,i){
  var id=String(order.id);
  var original=existing.find(function(b){return b.dataset.id===id||b.dataset.orderId===id||
   b.dataset.twParcelOrderId===id||b.getAttribute("data-order-id")===id;});
  if(!original&&existing.length===orders.length)original=existing[i];
  if(original&&used.has(original))original=null;
  var btn=original||document.createElement("button");
  used.add(btn);
  btn.type="button";btn.dataset.fl="parcel-open";btn.dataset.id=id;
  btn.dataset.orderId=id;btn.dataset.twParcelOrderId=id;
  if(!btn.dataset.twParcelBound){
   btn.dataset.twParcelBound="yes";
   btn.addEventListener("click",function(ev){
    // Handle original and generated cards identically, before old delegated
    // listeners can overwrite the active parcel or create an unsaved draft.
    if(ev&&typeof ev.stopImmediatePropagation==="function")ev.stopImmediatePropagation();
    openPendingParcel(id);
   },true);
  }
  var token=tokens.get(id);
  var cardLabel=token?token.label:"Parcel";
  // Avoid childList mutations when the displayed label is already correct.
  // The floor observer would otherwise trigger itself continuously.
  if(btn.textContent!==cardLabel)btn.textContent=cardLabel;
  btn.title=(token?token.label:"Parcel")+" · "+(order.cart||[]).length+" item lines";
  btn.setAttribute("aria-label","Open pending parcel "+btn.textContent);
  return btn;
 });
 if(typeof parcels.replaceChildren==="function"){
  var next=cards;
  if(!next.length){
   var empty=document.createElement("span");
   empty.className="tw-empty-parcel-message";
   empty.textContent="No open parcel orders.";
   next=[empty];
  }
  // Do not replace unchanged children; that would cause observer feedback.
  var now=Array.from(parcels.children||[]);
  if(now.length!==next.length||now.some(function(node,i){
    if(node===next[i])return false;
    return !(node.className==="tw-empty-parcel-message"&&
      next[i].className==="tw-empty-parcel-message");
  }))parcels.replaceChildren.apply(parcels,next);
 }
 scrubStaleParcelButtons(floor,new Set(orders.map(function(o){return String(o.id);})));
}
function openPendingParcel(orderId){
 var order=(data.orders||[]).find(function(o){return String(o.id)===String(orderId)&&o.status==="open"&&isTakeaway(o)&&!isEmptyParcel(o);});
 if(!order){showToast("This parcel is no longer pending.");return false;}
 // Use the keyboard billing module's saved-order entry point when available.
 if(typeof window.twOpenSavedParcelOrder==="function"){
  return !!window.twOpenSavedParcelOrder(order);
 }
 sectionId=order.sectionId;tableId="";
 activeOrderId=order.id;cart=JSON.parse(JSON.stringify(order.cart||[]));
 draw();
 return true;
}
function nextOrderCandidate(number){
 var all=Array.from(displayNumbers().values()).filter(function(x){return x.number===number&&x.type==="parcel"});
 if(!all.length)return null;
 var active=data.openDays&&data.openDays[selected];
 return all.sort(function(a,b){
  var aToday=active&&(a.day===active.id||a.dayDate===active.date)?1:0;
  var bToday=active&&(b.day===active.id||b.dayDate===active.date)?1:0;
  return bToday-aToday||String(b.order.createdAt||"").localeCompare(String(a.order.createdAt||""));
 })[0];
}
function clickParcelButton(floor,orderId){
 var buttons=Array.from(floor.querySelectorAll('.fl-parcels button[data-fl="parcel-open"]'));
 var match=buttons.find(function(btn){
  return btn.dataset.twParcelOrderId===orderId||
   btn.dataset.id===orderId||btn.dataset.orderId===orderId||
   btn.getAttribute("data-order-id")===orderId;
 });
 if(!match){renderFloor();match=Array.from(floor.querySelectorAll('.fl-parcels button[data-fl="parcel-open"]')).find(function(btn){return btn.dataset.twParcelOrderId===orderId;});}
 if(!match)return openPendingParcel(orderId);
 return openPendingParcel(orderId);
}
function newParcel(floor){
 var parcel=Array.from(floor.querySelectorAll("button")).find(function(el){
  return /(?:\+\s*|＋\s*)?new\s+parcel\b/i.test(el.textContent||"");
 });
 if(!parcel){showToast("New Parcel action is unavailable.");return false;}
 parcel.click();
 // Reserve P-n as soon as the parcel editor opens. The receipt's bill number
 // is allocated only on final checkout, from the independent invoice counter.
 if(typeof window.twReserveParcelOrder==="function"){
  return !!window.twReserveParcelOrder();
 }
 return true;
}
// Empty table cards stay hidden, but table-number entry must always open billing.
function cleanTableNumber(value){
 return String(value==null?"":value).trim().replace(/^(?:table|t)[\s-]*/i,"").replace(/^0+(?=\d)/,"");
}
function openTableByNumber(value){
 if(tab!=="pos")return false;
 var n=cleanTableNumber(value);
 if(!/^\d+$/.test(n)){showToast("Enter a valid table number.");return false;}
 var sections=data.sections&&data.sections[selected]||[];
 var all=Array.isArray(data.tables&&data.tables[selected])?data.tables[selected]:[];
 var valid=all.filter(function(t){return t&&t.active!==false&&sections.some(function(sec){return sec&&sec.id===t.sectionId&&sec.kind==="dine-in"&&sec.active!==false;});});
 var matches=valid.filter(function(t){return cleanTableNumber(t.name)===n;});
 var table=matches.find(function(t){return t.sectionId===sectionId;})||matches[0];
 if(!table){showToast("Table "+n+" is unavailable.");return false;}
 var order=(data.orders||[]).find(function(o){return o&&o.restaurantId===selected&&o.status==="open"&&String(o.tableId)===String(table.id);});
 if(cart.length&&(String(tableId)!==String(table.id)||(activeOrderId&&activeOrderId!==order?.id))){
  showToast("Save or close the current order before switching tables.");return false;
 }
 sectionId=table.sectionId;tableId=table.id;activeOrderId=order?.id||"";
 cart=order&&Array.isArray(order.cart)?JSON.parse(JSON.stringify(order.cart)):[];
 draw();return true;
}
window.twOpenTableByNumber=openTableByNumber;
function ensureTableOpenButton(floor,input){
 if(!floor||!document.createElement)return;
 if(!input&&typeof floor.insertBefore==="function"){
  var bar=document.createElement("div");bar.className="tw-table-open-entry";
  var label=document.createElement("label");label.textContent="Table number";bar.appendChild(label);
  input=document.createElement("input");input.type="text";input.inputMode="numeric";
  input.setAttribute("placeholder","Table number");
  input.setAttribute("aria-label","Table number or P parcel number");
  bar.appendChild(input);floor.insertBefore(bar,floor.firstChild);
 }
 if(!input||!input.parentElement||typeof input.parentElement.appendChild!=="function")return;
 if(floor.querySelector?.("#tw-open-table-action"))return;
 var btn=document.createElement("button");btn.id="tw-open-table-action";btn.type="button";
 btn.className="tw-open-table-action";btn.textContent="Open Table";
 btn.addEventListener("click",function(ev){
  ev?.preventDefault?.();ev?.stopImmediatePropagation?.();
  var number=input.value;input.value="";openTableByNumber(number);
 });
 input.parentElement.appendChild(btn);
}
function jump(value){
 var floor=findFloor();if(!floor)return;
 var text=String(value).trim().toUpperCase();
 if(!/^P\d*$/.test(text))return;
 if(text==="P"){newParcel(floor);return;}
 var number=Number(text.slice(1));
 if(!Number.isSafeInteger(number)||number<1){showToast("Use P1, P2, etc. to open a pending parcel.");return;}
 var match=nextOrderCandidate(number);
 if(!match){showToast("No pending parcel P-"+number+" found.");return;}
 if(!clickParcelButton(floor,String(match.order.id))){
  showToast("Could not open parcel P-"+number+". Select its card to resume.");
 }
}
window.twFloorParcelShortcut=function(ev){
 var floor=findFloor();if(!floor||ev.ctrlKey||ev.altKey||ev.metaKey||
   document.querySelector("dialog[open],#cloudGate:not(.hidden)"))return false;
 var input=tableInput(floor);if(!input)return false;
 var key=ev.key,active=ev.target,focused=active===input;
 // Other text fields retain native typing; only the table-number input is special.
 if(key.toLowerCase()==="p"&&(!active||active===document.body||focused||
  (typeof active.closest==="function"&&active.closest("#content .fl-root:not(.fl-billing)")&&!/^(INPUT|TEXTAREA|SELECT)$/i.test(active.tagName||"")))){
  ev.preventDefault();ev.stopImmediatePropagation();
  // Do not fire a synthetic input event for P: older POS listeners can
  // treat that as an immediate Parcel shortcut. Enter is the only opener.
  input.value="P";
  input.focus({preventScroll:true});
  return true;
 }
 // Z + Enter starts a Zomato order, collecting its external order ID first.
 if(key.toLowerCase()==="z"&&(!active||active===document.body||focused||
  (typeof active.closest==="function"&&active.closest("#content .fl-root:not(.fl-billing)")&&!/^(INPUT|TEXTAREA|SELECT)$/i.test(active.tagName||"")))){
  ev.preventDefault();ev.stopImmediatePropagation();
  input.value="Z";input.focus({preventScroll:true});return true;
 }
 if(key==="Enter"&&focused&&/^\s*z\s*$/i.test(input.value)){
  ev.preventDefault();ev.stopImmediatePropagation();
  var zomato=document.getElementById("tw-new-zomato");
  if(!zomato){showToast("Zomato is unavailable on this screen.");return true;}
  input.value="";zomato.click();return true;
 }
 if(key==="Enter"&&focused&&/^\s*p\d*\s*$/i.test(input.value)){
  ev.preventDefault();ev.stopImmediatePropagation();
  var v=input.value;input.value="";input.dispatchEvent(new Event("input",{bubbles:true}));
  jump(v);return true;
 }
 // Numeric Enter is handled before unreliable legacy global shortcuts.
 if(key==="Enter"&&focused&&/^\s*\d+\s*$/.test(input.value)){
  ev.preventDefault();ev.stopImmediatePropagation();
  var tableNumber=input.value;input.value="";
  openTableByNumber(tableNumber);return true;
 }
 return false;
};
window.twFloorParcelKeyup=function(ev){
 var floor=findFloor();if(!floor)return false;
 var input=tableInput(floor);if(!input)return false;
 if(["p","z"].includes(ev.key.toLowerCase())&&ev.target===input){
  ev.preventDefault();ev.stopImmediatePropagation();return true;
 }
 return false;
};
window.twParcelOrderNumber=function(order,day){
 if(!order||!isTakeaway(order))return "";
 // Show a provisional number while empty, without reserving/consuming it.
 // It becomes permanent when the first item is saved.
 if(order.status==="open"&&!hasSavedParcelItems(order)){
  var type=twOrderType(order);
  return twPrefix(type)+"-"+sequenceFor(order.parcelDayId||day?.id||currentDay().id,undefined,type);
 }
 ensureNumbers();
 var seq=Number(order.parcelSeq);
 if(!seq){
  var dayId=order.parcelDayId||day?.id||currentDay().id;
  seq=sequenceFor(dayId,undefined,twOrderType(order));order.parcelSeq=seq;order.parcelDayId=dayId;
  order.parcelDay=day?.date||dayFor(order.createdAt);
 }
 return twPrefix(twOrderType(order))+"-"+seq;
};
var baseSave=saveTheData;
saveTheData=function(before){
 // Tag open parcel orders in the same atomic snapshot write that stores them.
 if(tab==="pos"&&parcelOrders().some(function(o){return o.status==="open"&&!o.parcelSeq;})){
  ensureNumbers();
 }
 return baseSave.apply(this,arguments);
};
var previousDraw=draw;
draw=function(){
 var result=previousDraw.apply(this,arguments);
 renderFloor();return result;
};
// Some injected legacy floor components update asynchronously after draw.
// Reconcile their child-list changes without producing a DOM mutation loop.
if(typeof MutationObserver==="function"){
 var pending=false;
 var observer=new MutationObserver(function(){
  if(pending)return;
  pending=true;
  Promise.resolve().then(function(){
   pending=false;
   if(tab==="pos")renderFloor();
  });
 });
 var root=document.getElementById("content");
 if(root)observer.observe(root,{subtree:true,childList:true});
}
renderFloor();
})();
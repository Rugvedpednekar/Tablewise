import {test,expect} from "bun:test";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../src/client/compact-parcel-floor.js",import.meta.url),"utf8");
const server=readFileSync(new URL("../src/server.ts",import.meta.url),"utf8");
const index=readFileSync(new URL("../src/client/index.html",import.meta.url),"utf8");
function harness(){
 const data:any={schema:1,seq:100,sections:{r1:[{id:"s1",name:"Non AC",kind:"dine-in"},{id:"parcel",name:"Parcel",kind:"takeaway"}]},
  tables:{r1:[{id:"t1",name:"1",sectionId:"s1"},{id:"t21",name:"21",sectionId:"s1"}]},
  openDays:{r1:{id:"r1d1",date:"2026-11-28"}},orders:[],bills:[],audit:[],closings:[]};
 const logs:any={style:"",clicks:[],toasts:[],saves:0,oldDraw:0,events:[],value:"",focused:false};
 const input:any={
  value:"",tagName:"INPUT",disabled:false,readOnly:false,
  getAttribute:(name:string)=>name==="placeholder"?"1, 2, 3...":name==="aria-label"?"Table number":null,
  setAttribute:()=>{},
  dispatchEvent:(ev:any)=>{logs.events.push(ev.type);return true;},
  focus:()=>{logs.focused=true;},
  parentElement:{textContent:"Table number",querySelectorAll:()=>[input]}
 };
 const parcelButtons:any[]=[],tableButtons:any[]=[],ghostButtons:any[]=[];
 const parcels:any={
  querySelectorAll:(selector:string)=>selector==='button[data-fl="parcel-open"]'?parcelButtons:[],
  replaceChildren:(...nodes:any[])=>{
   parcelButtons.splice(0,parcelButtons.length,...nodes.filter(n=>n.dataset?.fl==="parcel-open"));
  }
 };
 const tables:any={querySelectorAll:(selector:string)=>selector==="button"?tableButtons:[]};
 const newParcel:any={textContent:"+ New parcel",click:()=>logs.clicks.push("new")};
 const floor:any={
  querySelector:(q:string)=>q===".fl-parcels"?parcels:q===".fl-table-grid"?tables:null,
  querySelectorAll:(q:string)=>q==="input"?[input]:q==="button"?[newParcel,...ghostButtons]:
   q==='.fl-parcels button[data-fl="parcel-open"]'?parcelButtons:[]
 };
 const doc:any={
  body:{tagName:"BODY"},
  head:{appendChild:(n:any)=>logs.style=n.textContent},
  getElementById:(id:string)=>id==="tw-new-zomato"?{click:()=>logs.clicks.push("zomato")}:null,
  createElement:(tag:string)=>{
   const handlers:Record<string,Function>={};
   return {id:"",tagName:tag.toUpperCase(),textContent:"",dataset:{},className:"",
    title:"",attributes:{} as Record<string,string>,
    setAttribute:function(k:string,v:string){this.attributes[k]=v;},
    getAttribute:function(k:string){return this.attributes[k]||null;},
    addEventListener:function(k:string,fn:Function){handlers[k]=fn;},
    click:function(){logs.clicks.push(this.dataset.id);handlers.click?.({stopImmediatePropagation:()=>{}});}
   };
  },
  querySelector:(q:string)=>q==="#content .fl-root:not(.fl-billing)"?floor:null
 };
 const window:any={};
 class EventMock{type:string;constructor(type:string){this.type=type;}}
 const src=source.replace(/\}\)\(\);\s*$/,
  "return {ensureNumbers,sequenceFor,parcelOrders,displayNumbers,nextOrderCandidate,renderFloor,tableInput,keyFor,dayFor,jump, getDraw:function(){return draw;},getSave:function(){return saveTheData;},getSelection:function(){return {sectionId,tableId,activeOrderId,cart};}};})();");
 if(src===source)throw Error("Missing module footer");
 const args=["document","window","Event","tab","data","selected","draw","saveTheData","getOpenDay","showToast",
  "sectionId","tableId","activeOrderId","cart"];
 const api:any=new Function(...args,"return "+src.replace(/^\s*\/\*[\s\S]*?\*\/\s*/,""))(
  doc,window,EventMock,"pos",data,"r1",()=>{logs.oldDraw++;},
  ()=>{logs.saves++;return true;},
  (create:boolean)=>data.openDays.r1,
  (msg:string)=>logs.toasts.push(msg),"s1","","",[]
 );
 function add(id:string,when:string,day="r1d1"){
  data.orders.push({id,restaurantId:"r1",sectionId:"parcel",tableId:"",
   status:"open",label:"Parcel",createdAt:when,cart:[{id:"m1",name:"Item",qty:1,price:100}]});
 }
 function pendingButton(id:string){
  let onClick:Function|null=null;
  const b:any={dataset:{id},textContent:"Parcel · 1 items",title:"",
   setAttribute:()=>{},getAttribute:()=>null,
   addEventListener:(kind:string,handler:Function)=>{if(kind==="click")onClick=handler;},
   click:()=>{logs.clicks.push(id);onClick?.({stopImmediatePropagation:()=>{}});}};
  parcelButtons.push(b);return b;
 }
 function key(k:string,target:any=input){
  let prevented=0,stopped=0;
  const ev={key:k,target,ctrlKey:false,altKey:false,metaKey:false,
   preventDefault:()=>prevented++,stopImmediatePropagation:()=>stopped++};
  const result=window.twFloorParcelShortcut(ev);
  return {result,prevented,stopped};
 }
 return {api,data,logs,input,window,doc,add,pendingButton,key,floor,parcelButtons,tableButtons,ghostButtons};
}
test("Occupied table cards match the red outline size and free tiles remain hidden",()=>{
 const h=harness();
 expect(h.logs.style).toContain("grid-template-columns:repeat(auto-fill,96px)");
 expect(h.logs.style).toContain("width:96px!important");
 expect(h.logs.style).toContain("height:102px!important");
 expect(h.logs.style).toContain("button:not(.tw-table-occupied):not(.occupied)");
 expect(h.logs.style).toContain("grid-template-columns:repeat(auto-fill,110px)");
 expect(h.logs.style).toContain("width:110px!important");
 expect(h.logs.style).toContain("height:68px!important");
});
test("Assign P-1, P-2 per restaurant business day, retaining existing order numbers",()=>{
 const h=harness();
 h.add("a","2026-11-28T09:00:00Z");
 h.add("b","2026-11-28T10:00:00Z");
 expect(h.api.ensureNumbers()).toBe(true);
 expect(h.data.orders.map((o:any)=>o.parcelSeq)).toEqual([1,2]);
 expect(h.data.orders.map((o:any)=>o.parcelDayId)).toEqual(["r1d1","r1d1"]);
 expect(h.api.ensureNumbers()).toBe(false);
 h.add("c","2026-11-28T11:00:00Z");
 h.api.getSave()("{}");
 expect(h.data.orders.map((o:any)=>o.parcelSeq)).toEqual([1,2,3]);
 expect(h.logs.saves).toBe(1);
});
test("Day-end changes the business-day key and P numbering restarts from 1",()=>{
 const h=harness();
 h.add("old","2026-11-28T09:00:00Z");h.api.ensureNumbers();
 expect(h.data.orders[0].parcelSeq).toBe(1);
 h.data.orders[0].status="billed";
 h.data.bills.push({restaurantId:"r1",number:"P-1",businessDayId:"r1d1",parcelSeq:1});
 h.data.openDays.r1={id:"r1d2",date:"2026-11-29"};
 h.add("new","2026-11-29T10:00:00Z");
 h.api.ensureNumbers();
 expect(h.data.orders.find((o:any)=>o.id==="new").parcelSeq).toBe(1);
 expect(h.data.orders.find((o:any)=>o.id==="new").parcelDayId).toBe("r1d2");
 expect(h.data.orders.find((o:any)=>o.id==="old").parcelSeq).toBe(1);
 const result=h.window.twParcelOrderNumber(h.data.orders.find((o:any)=>o.id==="new"),h.data.openDays.r1);
 expect(result).toBe("P-1");
});
test("P only fills the floor lookup field; Enter on P opens New Parcel",()=>{
 const h=harness();
 const start=h.key("p",h.doc.body);
 expect(start).toEqual({result:true,prevented:1,stopped:1});
 expect(h.input.value).toBe("P");
 expect(h.logs.focused).toBe(true);
 expect(h.logs.clicks).toHaveLength(0);
 expect(h.logs.events).toHaveLength(0); // P alone must not trigger legacy input listeners.
 const entered=h.key("Enter");
 expect(entered).toEqual({result:true,prevented:1,stopped:1});
 expect(h.logs.clicks).toEqual(["new"]);
 expect(h.input.value).toBe("");
});
test("Typing P2 then Enter reopens only the matching pending parcel",()=>{
 const h=harness();
 h.add("a","2026-11-28T09:00:00Z");
 h.add("b","2026-11-28T10:00:00Z");
 h.api.ensureNumbers();
 const a=h.pendingButton("a"),b=h.pendingButton("b");
 h.api.renderFloor();
 expect(a.textContent).toBe("P-1");
 expect(b.textContent).toBe("P-2");
 h.input.value="p2";
 const entered=h.key("Enter");
 expect(entered.result).toBe(true);
 expect(h.api.getSelection()).toMatchObject({activeOrderId:"b",sectionId:"parcel",tableId:""});
 expect(h.logs.oldDraw).toBe(1);
 expect(h.input.value).toBe("");
 expect(h.logs.clicks).not.toContain("new");
});
test("Missing parcel token is not allowed to accidentally start a new order",()=>{
 const h=harness();h.input.value="P8";const r=h.key("Enter");
 expect(r.result).toBe(true);
 expect(h.logs.clicks).toHaveLength(0);
 expect(h.logs.toasts.at(-1)).toContain("No pending parcel P-8");
});
test("Number Enter opens an empty table in Billing without saving a ghost order",()=>{
 const h=harness();
 h.input.value="21";const r=h.key("Enter");
 expect(r).toEqual({result:true,prevented:1,stopped:1});
 expect(h.input.value).toBe("");
 expect(h.api.getSelection()).toMatchObject({tableId:"t21",sectionId:"s1",activeOrderId:"",cart:[]});
 expect(h.logs.oldDraw).toBe(1);
 expect(h.logs.saves).toBe(0);
 expect(h.data.orders).toHaveLength(0);
});
test("Number Enter resumes an occupied table and saved cart",()=>{
 const h=harness();
 h.data.orders.push({id:"o21",restaurantId:"r1",sectionId:"s1",tableId:"t21",status:"open",cart:[{id:"m1",code:"7",name:"Masala Dosa",qty:2,price:8000}]});
 h.input.value="21";const r=h.key("Enter");
 expect(r.result).toBe(true);
 expect(h.api.getSelection()).toMatchObject({tableId:"t21",activeOrderId:"o21",cart:[{id:"m1",qty:2}]});
 expect(h.logs.saves).toBe(0);
});
test("Missing table number is rejected without touching state",()=>{
 const h=harness();
 h.input.value="999";const r=h.key("Enter");
 expect(r.result).toBe(true);
 expect(h.api.getSelection().tableId).toBe("");
 expect(h.logs.oldDraw).toBe(0);
 expect(h.logs.toasts.at(-1)).toContain("unavailable");
 expect(h.logs.saves).toBe(0);
});
test("Shared host captures parcel keys ahead of the legacy P hotkey",()=>{
 expect(index).toContain('window.twFloorParcelShortcut==="function"&&window.twFloorParcelShortcut(ev)');
 expect(index).toContain('window.twFloorParcelKeyup==="function"&&window.twFloorParcelKeyup(ev)');
 expect(server).toContain("./client/compact-parcel-floor.js");
});
test("Parcel order tracking and the ordinary invoice number are independent",()=>{
 const kb=readFileSync(new URL("../src/client/keyboard-billing.js",import.meta.url),"utf8");
 expect(kb).toContain('window.twParcelOrderNumber(open,day)');
 expect(kb).toContain('var number=cloudOffline?twCheckoutNumber():newInvoiceNumber(day);');
 expect(kb).not.toContain('var number=cloudOffline?twCheckoutNumber():parcel&&!parcelNumberUsed');
 expect(kb).toContain('parcelNumber:parcel||""');
 expect(kb).toContain('parcelDayId:parcel?open?.parcelDayId:null');
 expect(kb).toContain('e(b.orderType==="zomato"?"Zomato":b.orderType==="takeaway"?"Takeaway":"Parcel")');
 expect(kb).toContain("e(b.parcelNumber)");
});

test("An open parcel is rendered as a P-number card even when legacy floor has no cards",()=>{
 const h=harness();
 h.add("saved-parcel","2026-11-28T09:00:00Z");
 h.api.ensureNumbers();h.api.renderFloor();
 expect(h.parcelButtons).toHaveLength(1);
 expect(h.parcelButtons[0].textContent).toBe("P-1");
 expect(h.parcelButtons[0].dataset.twParcelOrderId).toBe("saved-parcel");
 expect(h.parcelButtons[0].attributes["aria-label"]).toContain("Open pending parcel P-1");
 expect(h.logs.clicks).toHaveLength(0);
});
test("Newly rendered P-1 parcel card restores the saved order for continuing the bill",()=>{
 const h=harness();h.add("saved","2026-11-28T09:00:00Z");
 h.data.orders[0].cart=[{id:"m1",code:"615",name:"Item",qty:4,price:1500}];
 h.api.ensureNumbers();h.api.renderFloor();
 h.parcelButtons[0].click();
 expect(h.api.getSelection()).toMatchObject({
  sectionId:"parcel",tableId:"",activeOrderId:"saved",
  cart:[{code:"615",qty:4}]
 });
 expect(h.logs.oldDraw).toBe(1);
});
test("Occupied table cards show only their table number and free tables stay hidden",()=>{
 const h=harness();
 function table(id:string,number:string){
  const classes=new Set<string>(),el:any={dataset:{id},textContent:number+" NON AC · 5 items · ₹550.00",
   labels:[] as any[],
   classList:{toggle:(name:string,active:boolean)=>{active?classes.add(name):classes.delete(name);}},
   querySelector:(selector:string)=>selector==="strong,b"?{textContent:number}:
       selector===".tw-table-only-number"?el.labels[0]||null:null,
   appendChild:(label:any)=>{el.labels.push(label);},
   setAttribute:()=>{},getAttribute:()=>null};
  return {el,classes};
 }
 const a=table("t1","1"),b=table("t21","21");
 h.tableButtons.push(a.el,b.el);
 h.data.orders.push({id:"dine",restaurantId:"r1",sectionId:"s1",tableId:"t1",
  status:"open",cart:[{id:"m1",qty:5}]});
 h.api.renderFloor();
 expect(a.classes.has("tw-table-number-card")).toBe(true);
 expect(a.classes.has("tw-table-occupied")).toBe(true);
 expect(a.el.labels).toHaveLength(1);
 expect(a.el.labels[0].textContent).toBe("1");
 expect(b.classes.has("tw-table-hidden")).toBe(true);
 expect(h.logs.style).toContain(">*:not(.tw-table-only-number){display:none!important}");
 expect(h.logs.style).toContain(".fl-table-grid>button.tw-table-hidden{display:none!important}");
 expect(h.logs.style).toContain("button.tw-table-number-card{font-size:0!important;color:transparent!important}");
});
test("Legacy parcel orders without a matching section remain accessible without invented numbers",()=>{
 const h=harness();
 h.add("legacy","2026-11-28T09:00:00Z");
 h.data.orders[0].sectionId="old-deleted-parcel-section";
 expect(h.api.parcelOrders()).toHaveLength(1);
 h.api.renderFloor();
 expect(h.parcelButtons).toHaveLength(1);
 expect(h.parcelButtons[0].textContent).toBe("Parcel");
 h.api.ensureNumbers();h.api.renderFloor();
 expect(h.parcelButtons[0].textContent).toBe("P-1");
});

test("Original legacy parcel cards also open through the same saved-order route",()=>{
 const h=harness();h.add("existing","2026-11-28T09:00:00Z");
 const card=h.pendingButton("existing");
 h.api.ensureNumbers();h.api.renderFloor();
 card.click();
 expect(h.api.getSelection().activeOrderId).toBe("existing");
 expect(h.api.getSelection().sectionId).toBe("parcel");
 expect(h.logs.oldDraw).toBe(1);
});
test("The saved-order bridge is preferred over legacy floor rendering when present",()=>{
 const h=harness();h.add("bridge","2026-11-28T09:00:00Z");
 let got:any=null;
 h.window.twOpenSavedParcelOrder=(order:any)=>{got=order;return true;};
 h.api.ensureNumbers();h.api.renderFloor();
 h.parcelButtons[0].click();
 expect(got?.id).toBe("bridge");
 expect(h.logs.oldDraw).toBe(0);
});

test("Unnumbered pending parcels are not presented as fake P-1/P-2/P-3 cards",()=>{
 const h=harness();
 h.add("pending-one","2026-11-28T09:00:00Z");
 h.add("pending-two","2026-11-28T10:00:00Z");
 // Do not allocate numbers merely to paint the floor.
 h.api.renderFloor();
 expect(h.data.orders.some((o:any)=>!!o.parcelSeq)).toBe(false);
 expect(h.parcelButtons.map((b:any)=>b.textContent)).toEqual(["Parcel","Parcel"]);
 expect(h.parcelButtons.some((b:any)=>/^P-\d+$/.test(b.textContent))).toBe(false);
});
test("P Enter reserves a parcel number only upon opening the new order",()=>{
 const h=harness();
 let reserves=0;
 h.window.twReserveParcelOrder=()=>{reserves++;return true;};
 h.key("p",h.doc.body);
 expect(reserves).toBe(0);
 h.key("Enter");
 expect(reserves).toBe(1);
 expect(h.logs.clicks).toEqual(["new"]);
});


test("Legacy P-n orders with missing cart do not appear despite retained sequence numbers",()=>{
 const h=harness();
 h.add("legacy-missing","2026-11-28T09:00:00Z");
 const order=h.data.orders[0];
 delete order.cart;
 order.parcelSeq=1;order.parcelDayId="r1d1";order.label="P-1";
 h.api.renderFloor();
 expect(h.parcelButtons).toHaveLength(0);
 expect(order.status).toBe("void");
 expect(order.voidReason).toBe("Empty parcel abandoned");
 expect(h.api.nextOrderCandidate(1)).toBeNull();
});
test("A parcel placeholder with empty or zero-quantity lines is not pending",()=>{
 const h=harness();
 h.add("zero","2026-11-28T09:00:00Z");
 h.data.orders[0].cart=[{id:"m1",qty:0,price:100}];
 h.data.orders[0].parcelSeq=1;h.data.orders[0].parcelDayId="r1d1";
 h.api.renderFloor();
 expect(h.parcelButtons).toHaveLength(0);
 expect(h.data.orders[0].status).toBe("void");
});
test("Valid saved orders survive ghost-card reconciliation",()=>{
 const h=harness();
 h.add("real","2026-11-28T09:00:00Z");
 h.data.orders[0].parcelSeq=2;h.data.orders[0].parcelDayId="r1d1";
 h.api.renderFloor();
 expect(h.parcelButtons.map((b:any)=>b.textContent)).toEqual(["P-2"]);
 expect(h.data.orders[0].status).toBe("open");
 expect(h.logs.saves).toBe(0);
});
test("Repeated floor rendering does not duplicate a pending parcel card",()=>{
 const h=harness();
 h.add("first","2026-11-28T09:00:00Z");
 h.data.orders[0].parcelSeq=1;h.data.orders[0].parcelDayId="r1d1";
 h.api.renderFloor();h.api.renderFloor();h.api.renderFloor();
 expect(h.parcelButtons).toHaveLength(1);
 expect(h.parcelButtons[0].textContent).toBe("P-1");
});

test("Empty P-1 to P-4 reservations are voided and removed from Open Parcel Orders",()=>{
 const h=harness();
 for(let n=1;n<=4;n++){
  h.add("empty-"+n,"2026-11-28T0"+n+":00:00Z");
  const o=h.data.orders.at(-1);
  o.cart=[];o.parcelSeq=n;o.parcelDayId="r1d1";o.label="P-"+n;
 }
 h.api.renderFloor();
 expect(h.parcelButtons).toHaveLength(0);
 expect(h.data.orders.every((o:any)=>o.status==="void")).toBe(true);
 expect(h.data.orders.every((o:any)=>o.voidReason==="Empty parcel abandoned")).toBe(true);
 expect(h.data.audit.filter((a:any)=>a.action==="empty_parcel_discarded")).toHaveLength(4);
 expect(h.logs.saves).toBe(1);
 h.api.renderFloor(); // idempotent: no second mutation or audit records
 expect(h.logs.saves).toBe(1);
 expect(h.data.audit).toHaveLength(4);
});
test("Real saved parcels remain visible while empty ones are discarded",()=>{
 const h=harness();
 h.add("empty","2026-11-28T09:00:00Z");
 h.data.orders[0].cart=[];
 h.data.orders[0].parcelSeq=1;h.data.orders[0].parcelDayId="r1d1";
 h.add("with-item","2026-11-28T09:01:00Z");
 h.data.orders[1].parcelSeq=2;h.data.orders[1].parcelDayId="r1d1";
 h.api.renderFloor();
 expect(h.parcelButtons.map((b:any)=>b.textContent)).toEqual(["P-2"]);
 expect(h.data.orders[0].status).toBe("void");
 expect(h.data.orders[1].status).toBe("open");
 const match=h.api.nextOrderCandidate(1);
 expect(match).toBeNull();
 expect(h.api.nextOrderCandidate(2)?.order.id).toBe("with-item");
});
test("Never void a parcel associated with a saved bill even if its cart is empty",()=>{
 const h=harness();
 h.add("linked","2026-11-28T09:00:00Z");
 h.data.orders[0].cart=[];
 h.data.orders[0].parcelSeq=1;h.data.orders[0].parcelDayId="r1d1";
 h.data.bills.push({id:"invoice1",restaurantId:"r1",checkoutOrderId:"linked",
  number:"INV/26/000001",parcelNumber:"P-1"});
 h.api.renderFloor();
 expect(h.data.orders[0].status).toBe("open");
 expect(h.parcelButtons).toHaveLength(0);
 expect(h.logs.saves).toBe(0);
});

test("Parcel counter respects the reserved business day rather than the wall-clock date",()=>{
 const h=harness();
 h.data.openDays.r1={id:"business-day-next",date:"2026-11-29"};
 h.add("reserved","2026-11-28T10:00:00Z");
 h.data.orders[0].parcelDayId="business-day-next";
 h.api.ensureNumbers();
 expect(h.data.orders[0].parcelDayId).toBe("business-day-next");
 expect(h.data.orders[0].parcelSeq).toBe(1);
});

test("Stale P-1...P-6 legacy buttons are hidden when pending count is zero",()=>{
 const h=harness();
 const ghosts=[1,2,3,4,1,2].map((n,i)=>({
  textContent:"P-"+n,hidden:false,dataset:{},getAttribute:()=>null
 }));
 h.ghostButtons.push(...ghosts);
 h.api.renderFloor();
 expect(h.parcelButtons).toHaveLength(0);
 expect(ghosts.every(g=>g.hidden)).toBe(true);
 expect(h.data.orders).toHaveLength(0);
 expect(h.logs.style).toContain('button[hidden]{display:none!important}');
});
test("A matching saved parcel remains visible while unrelated legacy buttons are hidden",()=>{
 const h=harness();
 h.add("live","2026-11-28T09:00:00Z");
 h.data.orders[0].parcelSeq=2;h.data.orders[0].parcelDayId="r1d1";
 const live={textContent:"P-2",hidden:false,dataset:{orderId:"live"},getAttribute:()=>null};
 const ghost={textContent:"P-1",hidden:false,dataset:{},getAttribute:()=>null};
 h.ghostButtons.push(live,ghost);
 h.api.renderFloor();
 expect(live.hidden).toBe(false);
 expect(ghost.hidden).toBe(true);
 expect(h.parcelButtons.map((b:any)=>b.textContent)).toEqual(["P-2"]);
});

test("Rerendering a saved parcel does not rewrite identical text or retrigger the floor observer",()=>{
 const h=harness();
 h.add("o-stable","2026-11-28T09:00:00Z");
 h.api.ensureNumbers();
 const button=h.pendingButton("o-stable");
 let display=button.textContent,writes=0;
 Object.defineProperty(button,"textContent",{
  get(){return display;},
  set(next){writes++;display=next;},
  configurable:true
 });
 h.api.renderFloor();
 expect(display).toBe("P-1");
 expect(writes).toBe(1);
 h.api.renderFloor();
 expect(writes).toBe(1); // No childList mutation on unchanged label
});

test("Unused P-1 reservation is reusable, but occupied and cancelled parcels retain their numbers",()=>{
 const h=harness();
 h.data.orders.push({id:"unused",restaurantId:"r1",sectionId:"parcel",tableId:"",status:"open",
  label:"P-1",parcelDayId:"r1d1",parcelSeq:1,createdAt:"2026-11-28T08:00:00Z",cart:[]});
 expect(h.api.sequenceFor("r1d1")).toBe(1);
 expect(h.window.twParcelOrderNumber(h.data.orders[0],h.data.openDays.r1)).toBe("P-1");
 expect(h.data.orders[0].parcelSeq).toBe(1);
 h.data.orders[0].status="void";h.data.orders[0].voidReason="Empty parcel abandoned";
 expect(h.api.sequenceFor("r1d1")).toBe(1);
 h.add("occupied","2026-11-28T10:00:00Z");
 expect(h.api.ensureNumbers()).toBe(true);
 expect(h.data.orders[1].parcelSeq).toBe(1);
 expect(h.api.sequenceFor("r1d1")).toBe(2);
 h.data.orders[1].status="void";h.data.orders[1].voidReason="Cancelled from viewing mode";
 expect(h.api.sequenceFor("r1d1")).toBe(2);
});
test("Z then Enter opens the Zomato action and does not create a regular parcel",()=>{
 const h=harness();
 expect(h.key("z",h.doc.body)).toEqual({result:true,prevented:1,stopped:1});
 expect(h.input.value).toBe("Z");
 expect(h.logs.clicks).toHaveLength(0);
 expect(h.key("Enter")).toEqual({result:true,prevented:1,stopped:1});
 expect(h.logs.clicks).toEqual(["zomato"]);
 expect(h.input.value).toBe("");
});

test("P-1 T-1 and Z-1 are independent per outlet business day, while unused drafts consume none",()=>{
 const h=harness();
 h.data.sections.r1.push({id:"takeaway",name:"Takeaway",kind:"takeaway"},{id:"zomato",name:"Zomato",kind:"takeaway"});
 h.add("p1","2026-11-28T09:00:00Z");
 h.data.orders.push(
  {id:"t1",restaurantId:"r1",sectionId:"takeaway",channel:"takeaway",status:"open",createdAt:"2026-11-28T09:30:00Z",cart:[{id:"m",code:"1",name:"Item",qty:1,price:100}]},
  {id:"z1",restaurantId:"r1",sectionId:"zomato",channel:"zomato",status:"open",createdAt:"2026-11-28T10:00:00Z",cart:[{id:"m",code:"1",name:"Item",qty:1,price:100}]},
  {id:"unused-t",restaurantId:"r1",sectionId:"takeaway",channel:"takeaway",status:"open",cart:[]}
 );
 expect(h.api.ensureNumbers()).toBe(true);
 expect(h.window.twParcelOrderNumber(h.data.orders[0],h.data.openDays.r1)).toBe("P-1");
 expect(h.window.twParcelOrderNumber(h.data.orders[1],h.data.openDays.r1)).toBe("T-1");
 expect(h.window.twParcelOrderNumber(h.data.orders[2],h.data.openDays.r1)).toBe("Z-1");
 expect(h.data.orders[3].parcelSeq).toBeUndefined();
 expect(h.api.sequenceFor("r1d1",undefined,"parcel")).toBe(2);
 expect(h.api.sequenceFor("r1d1",undefined,"takeaway")).toBe(2);
 expect(h.api.sequenceFor("r1d1",undefined,"zomato")).toBe(2);
 h.data.openDays.r1={id:"r1d2",date:"2026-11-29"};
 h.data.orders.push({id:"z-next-day",restaurantId:"r1",sectionId:"zomato",channel:"zomato",status:"open",
  createdAt:"2026-11-29T11:00:00Z",cart:[{id:"m",code:"1",name:"Item",qty:1,price:100}]});
 expect(h.api.ensureNumbers()).toBe(true);
 expect(h.data.orders.at(-1).parcelSeq).toBe(1);
});

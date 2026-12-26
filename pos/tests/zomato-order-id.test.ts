import {test,expect} from "bun:test";
import {readFileSync} from "node:fs";

const code=readFileSync(new URL("../src/client/zomato-shortcut.js",import.meta.url),"utf8");

test("Zomato order ID is optional, at most 64 characters, and Takeaway has a separate action",()=>{
 expect(code).toContain('await uxPrompt("Zomato Order ID (optional, up to 64 characters)","")');
 expect(code).toContain('if(entered===null)return;');
 expect(code).toContain('orderId.length>64');
 expect(code).toContain('id="tw-new-takeaway"');
 expect(code).toContain('orderId:orderId,');
 expect(code).toContain("This Zomato order ID is already used");
});
test("New Zomato parcel keeps its supplied order ID when tagged",()=>{
 const orders:any[]=[{id:"o1",restaurantId:"r1",status:"open",label:"Parcel",cart:[]}];
 const document:any={
  head:{appendChild:()=>{}},
  createElement:()=>({id:"",textContent:""}),
  addEventListener:()=>{},
  querySelectorAll:()=>[],
  querySelector:()=>null,
  getElementById:()=>null
 };
 const messages:string[]=[];
 const source=code.replace(/\}\)\(\);\s*$/,"return {markZomato,setPending:function(value){pending=value;}};})();");
 expect(source).not.toBe(code);
 const api:any=new Function("document","tab","data","selected","draw","showToast","saveTheData","requestAnimationFrame","uxPrompt","uxAlert","cloudReady","cloudConflict",
  "return "+source.replace(/^\/\*[\s\S]*?\*\/\s*/,""))(
  document,"pos",{orders,bills:[]},"r1",()=>{},(message:string)=>messages.push(message),()=>true,
  (fn:Function)=>fn(),async()=>"ZM-2026-123",()=>{},true,false
 );
 api.setPending({orderId:"ZM-2026-123",restaurant:"r1",orderIds:new Set([]),expires:Date.now()+30000});
 api.markZomato();
 expect(orders[0]).toMatchObject({channel:"zomato",source:"Zomato",zomatoOrderId:"ZM-2026-123",label:"Zomato"});
 expect(messages.at(-1)).toContain("ZM-2026-123");
});

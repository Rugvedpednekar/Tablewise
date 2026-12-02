import {test,expect} from "bun:test";
import {readFileSync} from "node:fs";
import {ensureExtraTable200} from "../src/extra-table";

test("Extra table 200 is created once for each active dine-in outlet",()=>{
 const state:any={restaurants:[{id:"r1",active:true},{id:"r2",active:true}],
  sections:{r1:[{id:"s1",kind:"dine-in",active:true}],r2:[{id:"s2",kind:"dine-in",active:true}]},
  tables:{r1:[{id:"t1",name:"1",sectionId:"s1"}],r2:[]}};
 expect(ensureExtraTable200(state)).toBe(true);
 expect(state.tables.r1.find((x:any)=>x.name==="200")).toMatchObject({noGst:true,purpose:"Extra",sectionId:"s1"});
 expect(state.tables.r2.find((x:any)=>x.name==="200")).toMatchObject({noGst:true,purpose:"Extra",sectionId:"s2"});
 expect(ensureExtraTable200(state)).toBe(false);
 expect(state.tables.r1.filter((x:any)=>x.name==="200")).toHaveLength(1);
});
test("Extra 200 with ₹100 item calculates zero CGST and SGST",()=>{
 const index=readFileSync(new URL("../src/client/index.html",import.meta.url),"utf8");
 const calc=index.match(/function calculatePreview\(\)\{[\s\S]*?\n\}/)?.[0];
 if(!calc)throw Error("Calculator source not found");
 const data:any={tables:{r1:[{id:"t1",name:"1"},{id:"textra",name:"200",noGst:true}]}};
 const cart=[{id:"m1",code:"100",name:"Extra item",price:10000,qty:1}];
 const args=["data","selected","tableId","cart","branchCfg","discountKind","discountValue","discountReason","divHalf","allocatePaise","parseMoney"];
 const calculate=(tableId:string)=>{
  const fn:any=new Function(...args,calc+"\nreturn calculatePreview;")(
    data,"r1",tableId,cart,()=>({gstRateBP:500,roundRupee:false}),"none","","",
    (a:bigint,b:bigint)=>Number((BigInt(a)+BigInt(b)/2n)/BigInt(b)),
    (total:number,weights:number[])=>weights.map(()=>0),
    ()=>null);
  return fn();
 };
 const extra=calculate("textra");
 expect(extra.subtotal).toBe(10000);
 expect(extra.cgst).toBe(0);
 expect(extra.sgst).toBe(0);
 expect(extra.grand).toBe(10000);
 const regular=calculate("t1");
 expect(regular.cgst).toBe(250);
 expect(regular.sgst).toBe(250);
 expect(regular.grand).toBe(10500);
});

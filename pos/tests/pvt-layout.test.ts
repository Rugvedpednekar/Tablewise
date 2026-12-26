import {test,expect} from "bun:test";
import {ensureExtraTable200,ensurePvtTableLayout} from "../src/extra-table";

function snapshot(){
 return {
  restaurants:[{id:"r-pvt",name:"PVT",active:true},{id:"r-other",name:"Pritam Fast Food",active:true}],
  sections:{
   "r-pvt":[{id:"pvt-s1",name:"Dine-in",kind:"dine-in",active:true},
      {id:"pvt-parcel",name:"Parcel",kind:"takeaway",active:true}],
   "r-other":[{id:"other-s1",name:"Non AC",kind:"dine-in",active:true}],
  },
  tables:{
   "r-pvt":Array.from({length:10},(_,i)=>({id:"pvt-t"+(i+1),name:"T"+(i+1),sectionId:"pvt-s1",active:true})),
   "r-other":[{id:"other-t21",name:"21",sectionId:"other-s1",active:true}],
  },
  orders:[] as any[],
 };
}
test("PVT gets tables 1–10 in Non AC and 21–35 in AC without touching other outlets",()=>{
 const state=snapshot();
 expect(ensureExtraTable200(state)).toBe(true);
 expect(ensurePvtTableLayout(state)).toBe(true);
 const pvt=state.tables["r-pvt"];
 const nonac=state.sections["r-pvt"].find(s=>s.name==="Non AC")!;
 const ac=state.sections["r-pvt"].find(s=>s.name==="AC")!;
 expect(nonac.id).toBe("pvt-s1"); // preserve historical section id
 expect(pvt.filter(t=>t.sectionId===nonac.id&&/^\d+$/.test(t.name)&&Number(t.name)<=10)
  .map(t=>Number(t.name)).sort((a,b)=>a-b)).toEqual([1,2,3,4,5,6,7,8,9,10]);
 expect(pvt.filter(t=>t.sectionId===ac.id&&/^\d+$/.test(t.name)&&Number(t.name)>=21)
  .map(t=>Number(t.name)).sort((a,b)=>a-b)).toEqual(Array.from({length:15},(_,i)=>i+21));
 expect(pvt.find(t=>t.name==="200")).toMatchObject({noGst:true,purpose:"Extra"});
 expect(state.tables["r-other"]).toEqual([{id:"other-t21",name:"21",sectionId:"other-s1",active:true},
  {id:"r-other-extra-200",name:"200",sectionId:"other-s1",active:true,noGst:true,purpose:"Extra"}]);
 expect(ensurePvtTableLayout(state)).toBe(false);
});
test("PVT migration does not relocate or rename occupied AC/Non AC tables",()=>{
 const state=snapshot();
 ensureExtraTable200(state);
 const occupied=state.tables["r-pvt"][0];
 state.orders.push({id:"o1",restaurantId:"r-pvt",status:"open",tableId:occupied.id,cart:[{price:100,qty:1}]});
 const targetAC=state.sections["r-pvt"].find(s=>s.name==="AC")!;
 occupied.sectionId=targetAC.id; // occupied table temporarily has wrong section
 expect(ensurePvtTableLayout(state)).toBe(true);
 expect(occupied.name).toBe("T1");
 expect(occupied.sectionId).toBe(targetAC.id);
 expect(state.tables["r-pvt"].filter(t=>t.name==="1"||t.name==="T1")).toHaveLength(1);
 expect(state.orders[0].tableId).toBe(occupied.id);
});
test("Never provision PVT tables into a different named restaurant",()=>{
 const state=snapshot();
 state.restaurants[0].name="Private Dining"; // not an exact PVT outlet
 expect(ensurePvtTableLayout(state)).toBe(false);
 expect(state.tables["r-pvt"]).toHaveLength(10);
});

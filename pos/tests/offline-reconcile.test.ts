import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { cashierUpdate, validateCheckout } from "../src/staff-access";

const source=readFileSync(new URL("../src/client/offline-reconcile.js",import.meta.url),"utf8");
const reconcile=new Function(source+"\nreturn twOfflineReconcile;")();
const item={id:"tea",qty:2,price:1000};
const order={id:"o-offline",restaurantId:"r1",tableId:"t1",sectionId:"s1",status:"billed",cart:[item]};
const bill={id:"b-offline",number:"OFF-register-receipt",status:"paid",checkoutOrderId:order.id,restaurantId:"r1",
 sectionId:"s1",businessDayId:"local-day",businessDate:"2026-11-28",discount:0,subtotal:2000,taxable:2000,
 cgst:0,sgst:0,total:2000,roundOff:0,items:[{...item,discount:0,gross:2000,taxable:2000,cgst:0,sgst:0,total:2000}]};
const start={
 seq:1,restaurants:[{id:"r1"}],orders:[],bills:[],employees:[],closings:[],openDays:{},invoiceCounters:{},
 menus:{r1:[{id:item.id,sectionPrices:{s1:item.price}}]},branchSettings:{r1:{gstRateBP:0}}
};
const draft={...start,orders:[order],bills:[bill],openDays:{r1:{id:"local-day",date:"2026-11-28"}}};

test("An offline order can be created and fully billed in the same saved batch",()=>{
 expect(validateCheckout(start,draft,true)).toBe(true);
 expect(validateCheckout(start,draft,false)).toBe(false);
 expect(cashierUpdate(start,draft,true)?.bills).toEqual([bill]);
 expect(cashierUpdate(start,{...draft,bills:[{...bill,total:1}]},true)).toBeNull();
});

test("An offline sale merges with a different table and keeps the printed number",()=>{
 const unrelated={...order,id:"other-order",tableId:"t2",status:"open"};
 const cloud={...start,orders:[unrelated],openDays:{r1:{id:"server-day",date:"2026-11-28"}}};
 const merged=reconcile.merge(reconcile.capture(start),draft,cloud);
 expect(merged.orders).toEqual([unrelated,order]);
 expect(merged.bills).toEqual([{...bill,businessDayId:"server-day"}]);
 expect(cashierUpdate(cloud,merged,true)).not.toBeNull();
});

test("A conflicting table or already-closed business day keeps the draft out of the cloud",()=>{
 const sameTable={...order,id:"other-order",status:"open"};
 expect(reconcile.merge(reconcile.capture(start),draft,{...start,orders:[{...sameTable,status:"billed"}]})).toBeNull();
 expect(reconcile.merge(reconcile.capture(start),draft,{...start,orders:[sameTable]})).toBeNull();
 const closed={...start,closings:[{restaurantId:"r1",day:"2026-11-28"}]};
 expect(reconcile.merge(reconcile.capture(start),draft,closed)).toBeNull();
});

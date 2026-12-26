import {test,expect} from "bun:test";
import {allocateDiscount,calculateExactBill,catalogPrice,validateBillAgainstOrder,halfUp} from "../src/billing-policy";

const menuState:any={
 sections:{r1:[{id:"nonac",name:"Non AC",kind:"dine-in"},{id:"ac",name:"AC",kind:"dine-in"},
  {id:"parcel",name:"Parcel",kind:"takeaway"},{id:"takeaway",name:"Takeaway",kind:"takeaway"},
  {id:"zomato",name:"Zomato",kind:"takeaway"}]},
 menus:{r1:[]},tables:{r1:[{id:"t1",name:"1",sectionId:"nonac"},{id:"extra",name:"200",sectionId:"nonac",noGst:true}]},
 branchSettings:{r1:{gstRateBP:500,roundRupee:true}}};
test("Each order type uses configured price; missing price falls back to Non AC; explicit zero remains zero",()=>{
 const item={id:"m",price:10000,sectionPrices:{nonac:10000,ac:12000,parcel:0,takeaway:undefined,zomato:null}};
 expect(catalogPrice(menuState,"r1","nonac",item)).toBe(10000);
 expect(catalogPrice(menuState,"r1","ac",item)).toBe(12000);
 expect(catalogPrice(menuState,"r1","parcel",item)).toBe(0);
 expect(catalogPrice(menuState,"r1","takeaway",item)).toBe(10000);
 expect(catalogPrice(menuState,"r1","zomato",item)).toBe(10000);
 expect(catalogPrice(menuState,"r1","nonac",{price:0,sectionPrices:{}})).toBe(0);
});
test("Largest-remainder discount allocation breaks identical fractional remainders in saved order",()=>{
 expect(allocateDiscount(101,[1001,1001,1001])).toEqual([34,34,33]);
 expect(allocateDiscount(100,[100,100,300])).toEqual([20,20,60]);
});
test("CGST and SGST round half up independently per line, and round-off may be negative",()=>{
 expect(halfUp(5n,10n)).toBe(1);
 const lines=[{id:"m1",price:1001,qty:1},{id:"m2",price:1001,qty:1},{id:"m3",price:1001,qty:1}];
 const result=calculateExactBill(lines,{discountPaise:101,gstRateBP:500,roundRupee:true});
 expect(result.subtotal).toBe(3003);
 expect(result.lines.map(x=>x.discount)).toEqual([34,34,33]);
 expect(result.taxable).toBe(2902);
 expect(result.cgst).toBe(72);
 expect(result.sgst).toBe(72);
 expect(result.beforeRound).toBe(3046);
 expect(result.grand).toBe(3000);
 expect(result.roundOff).toBe(-46);
 const tiny=calculateExactBill([{id:"m",price:20,qty:1}],{discountPaise:0,gstRateBP:500,roundRupee:false});
 expect(tiny.cgst).toBe(1);expect(tiny.sgst).toBe(1);expect(tiny.grand).toBe(22);
});
test("All line tax is zero on Extra 200; disabling rounding preserves exact paise",()=>{
 const result=calculateExactBill([{id:"m",price:1234,qty:1}],{discountPaise:0,gstRateBP:500,roundRupee:false,noGst:true});
 expect(result.cgst).toBe(0);expect(result.sgst).toBe(0);expect(result.grand).toBe(1234);expect(result.roundOff).toBe(0);
});
test("A discounted bill validates exactly and rejects changed rates, tax, reason and percentage",()=>{
 const cart=[{id:"m",name:"Tea",code:"1",price:10000,qty:2,comment:"Less sugar"}];
 const order={id:"o1",restaurantId:"r1",sectionId:"nonac",tableId:"t1",cart};
 const calc=calculateExactBill(cart,{discountPaise:2000,gstRateBP:500,roundRupee:true});
 const bill={restaurantId:"r1",sectionId:"nonac",discount:2000,discountKind:"percent",discountRateBP:1000,
  discountReason:"Loyal customer",subtotal:calc.subtotal,taxable:calc.taxable,cgst:calc.cgst,
  sgst:calc.sgst,total:calc.grand,roundOff:calc.roundOff,items:calc.lines};
 expect(validateBillAgainstOrder(menuState,bill,order)).toBe(true);
 expect(validateBillAgainstOrder(menuState,{...bill,discountReason:"x"},order)).toBe(false);
 expect(validateBillAgainstOrder(menuState,{...bill,discountRateBP:1001},order)).toBe(false);
 expect(validateBillAgainstOrder(menuState,{...bill,cgst:0},order)).toBe(false);
 expect(validateBillAgainstOrder(menuState,{...bill,items:[{...bill.items[0],price:10001}]},order)).toBe(false);
});
test("Exactly 100 percent discount can produce an auditable ₹0 invoice",()=>{
 const cart=[{id:"m",price:10000,qty:1}];
 const calc=calculateExactBill(cart,{discountPaise:10000,gstRateBP:500,roundRupee:true});
 expect(calc.grand).toBe(0);
 const state={...menuState};
 const bill={restaurantId:"r1",sectionId:"nonac",discount:10000,discountKind:"percent",discountRateBP:10000,
 discountReason:"Complimentary replacement",subtotal:calc.subtotal,taxable:calc.taxable,cgst:calc.cgst,
 sgst:calc.sgst,total:calc.grand,roundOff:calc.roundOff,items:calc.lines};
 expect(validateBillAgainstOrder(state,bill,{restaurantId:"r1",sectionId:"nonac",tableId:"t1",cart})).toBe(true);
});

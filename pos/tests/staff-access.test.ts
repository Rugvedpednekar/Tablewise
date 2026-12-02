import { expect, test } from "bun:test";
import { cashierUpdate, preservesManagerHistory, staffEvents, stateForStaff, validateCheckout } from "../src/staff-access";

const item = { id: "menu1", qty: 2, price: 1500 };
const order = { id: "order1", restaurantId: "outlet", sectionId: "dine", status: "open", cart: [item] };
const old = {
  seq: 1, orders: [order], bills: [], employees: [{ id: "employee1" }], audit: [{ action: "existing" }],
  menus: { outlet: [{ ...item, name: "Water", sectionPrices: { dine: 1500 } }] },
  openDays: { outlet: { id: "day1", date: "2026-11-29" } }, invoiceCounters: {},
  branchSettings: { outlet: { gstRateBP: 500, roundRupee: true } }, closings: [],
};
const bill = {
  id: "bill1", number: "1", checkoutOrderId: order.id, restaurantId: "outlet", sectionId: "dine",
  businessDate: "2026-11-29", businessDayId: "day1", status: "paid", discount: 0, subtotal: 3000, taxable: 3000, cgst: 75, sgst: 75, total: 3200, roundOff: 50,
  items: [{ ...item, gross: 3000, taxable: 3000, cgst: 75, sgst: 75, total: 3150, discount: 0 }],
};

test("Cashier finishes the saved order without replacing private state", () => {
  const visible = stateForStaff(old, "cashier");
  expect(visible.employees).toEqual([]);
  expect(visible.audit).toEqual([]);
  const next = { ...visible, bills: [bill], orders: [{ ...order, status: "billed" }] };
  expect(validateCheckout(old, next)).toBe(true);
  expect(cashierUpdate(old, next)).toMatchObject({ employees: old.employees, audit: old.audit, bills: [bill] });
  expect(cashierUpdate(old, { ...next, bills: [{ ...bill, discount: 500 }] })).toBeNull();
  expect(cashierUpdate(old, { ...next, bills: [{ ...bill, total: 100 }] })).toBeNull();
  expect(cashierUpdate(old, { ...visible, openDays: {} })).toBeNull();
  expect(cashierUpdate(old, { ...visible, orders: [{ ...order, status: "void" }] })).toBeNull();
  expect(validateCheckout(next, { ...next, bills: [bill, { ...bill, id: "bill2" }] })).toBe(false);
});

test("Staff audit records changes to saved bills, prices and manual closures", () => {
  const before = { ...old, bills: [bill] };
  const after = {
    ...before,
    bills: [{ ...bill, status: "cancelled" }, { ...bill, id: "bill2", checkoutOrderId: undefined, discount: 25 }],
    menus: { outlet: [{ ...old.menus.outlet[0], sectionPrices: { dine: 1600 } }] },
    closings: [{ restaurantId: "outlet", dayId: "day1" }],
  };
  expect(staffEvents(before, after)).toMatchObject([
    { action: "Bill cancelled" },
    { action: "Discount applied", detail: { amountPaise: 25 } },
    { action: "Price changed", detail: { sectionChanges: { dine: { from: 1500, to: 1600 } } } },
    { action: "Business day closed" },
  ]);
  expect(staffEvents(after, after)).toEqual([]);
});

test("Manager can cancel a bill but cannot erase or rewrite history",()=>{
  const before={...old,restaurants:[{id:"outlet"}],bills:[bill]};
  expect(preservesManagerHistory(before,{...before,bills:[{...bill,status:"cancelled",cancelReason:"Wrong table"}]})).toBe(true);
  expect(preservesManagerHistory(before,{...before,bills:[]})).toBe(false);
  expect(preservesManagerHistory(before,{...before,orders:[]})).toBe(false);
  expect(preservesManagerHistory(before,{...before,restaurants:[]})).toBe(false);
  expect(preservesManagerHistory(before,{...before,bills:[{...bill,total:0}]})).toBe(false);
});

test("Checkout rejects an invoice for a different day or an already used number",()=>{
 const updated={...order,status:"billed"};
 const next={...old,orders:[updated],bills:[bill]};
 expect(validateCheckout(old,{...next,bills:[{...bill,businessDayId:"wrong"}]})).toBe(false);
 const previous={...old,bills:[{...bill,id:"legacy"}]};
 expect(validateCheckout(previous,{...next,bills:[...previous.bills,bill]})).toBe(false);
 expect(cashierUpdate(old,{...stateForStaff(old,"cashier"),invoiceCounters:{"outlet:2026-11-29":900}})).toBeNull();
});

test("Cashier may enter a positive manual price only for catalog-zero items and bill Extra 200 without GST",()=>{
 const manualLine={id:"menu0",name:"Variable price",qty:1,price:10000,manualPrice:true};
 const open={...order,tableId:"extra200",cart:[manualLine]};
 const state={...old,orders:[open],tables:{outlet:[{id:"extra200",name:"200",sectionId:"dine",noGst:true}]},
  menus:{outlet:[{id:"menu0",name:"Variable price",code:"0",active:true,available:true,sectionPrices:{dine:0}}]}};
 const empty={...state,orders:[]};
 const newlyOpened={...stateForStaff(empty,"cashier"),orders:[open]};
 expect(cashierUpdate(empty,newlyOpened)).not.toBeNull();
 expect(cashierUpdate(empty,{...newlyOpened,orders:[{...open,cart:[{...manualLine,manualPrice:false}]}]})).toBeNull();
 const itemized={...manualLine,priceType:"exclusive",gross:10000,taxable:10000,discount:0,cgst:0,sgst:0,total:10000};
 const paid={...bill,tableName:"200",subtotal:10000,taxable:10000,cgst:0,sgst:0,total:10000,roundOff:0,
  items:[itemized]};
 const update={...stateForStaff(state,"cashier"),orders:[{...open,status:"billed"}],bills:[paid]};
 expect(cashierUpdate(state,update)?.bills).toEqual([paid]);
 expect(cashierUpdate(state,{...update,bills:[{...paid,cgst:250,sgst:250}]})).toBeNull();
});

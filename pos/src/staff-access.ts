import { isDeepStrictEqual } from "node:util";
import {catalogPrice,validateBillAgainstOrder} from "./billing-policy";

export type StaffRole = "owner" | "manager" | "cashier";
export type StaffIdentity = { username: string; role: StaffRole };
type Row = Record<string, any>;
export type StaffEvent = { action: string; restaurantId: string; detail: Row };

const cashierFields = new Set(["orders", "bills", "openDays", "invoiceCounters", "seq", "audit"]);
const privateFields = new Set(["employees", "customers", "deliveryBoys", "deliveries", "audit"]);
const rows = (value: unknown): Row[] => Array.isArray(value) ? value : [];
const byId = (value: unknown) => new Map(rows(value).map(row => [row.id, row]));
const preserves = (before: Row[], after: Row[]) => before.every((row, i) => isDeepStrictEqual(row, after[i]));
const record = (value: unknown) => value !== null && typeof value === "object" && !Array.isArray(value);
const positiveInteger = (value: number) => Number.isSafeInteger(value) && value > 0;
const emptyRelease = (order: Row) => order.status === "void" && order.voidReason === "Empty table closed" &&
  Array.isArray(order.cart) && order.cart.length === 0;

function validOrderCart(state: Row, order: Row, previous?: Row) {
  if (!Array.isArray(order.cart)) return false;
  const menu = byId(state.menus?.[order.restaurantId]);
  return order.cart.every(line => {
    if (!line || !positiveInteger(line.qty) || line.qty > 999 || !positiveInteger(line.price)) return false;
    const item = menu.get(line.id);
    const retainsQuotedPrice = previous?.sectionId === order.sectionId &&
      rows(previous.cart).some(old => old.id === line.id && old.price === line.price);
    const currentPrice=catalogPrice(state,order.restaurantId,order.sectionId,item);
    const manuallyPricedZero=currentPrice===0&&line.manualPrice===true&&line.price<=900000000000;
    const formerLine=rows(previous?.cart).find(old=>old.id===line.id&&old.price===line.price);
    if(formerLine&&(formerLine.name!==line.name||formerLine.code!==line.code))return false;
    if(!formerLine&&item&&((line.name!=null&&line.name!==item.name)||(line.code!=null&&line.code!==item.code)))return false;
    return retainsQuotedPrice || (item && item.active !== false && item.available !== false &&
      (currentPrice === line.price || manuallyPricedZero));
  });
}

function validCashierBill(state: Row,bill: Row,order: Row|undefined){
 return !!order&&validateBillAgainstOrder(state,bill,order);
}
function validKotAppend(state:Row,prior:Row|undefined,next:Row,cashier:boolean):boolean{
 const oldK=rows(prior?.kots),added=rows(next.kots);
 if(oldK.length>added.length||oldK.some((x,i)=>!isDeepStrictEqual(x,added[i])))return false;
 if(prior?.businessDayId&&next.businessDayId!==prior.businessDayId)return false;
 if(prior?.businessDate&&next.businessDate!==prior.businessDate)return false;
 if(added.length===oldK.length)return true;
 if(added.length!==oldK.length+1||!rows(next.cart).length)return false;
 const kot=added[oldK.length];
 if(kot.batchNumber!==added.length||typeof kot.createdAt!=="string"||
    !Number.isFinite(Date.parse(kot.createdAt))||kot.businessDayId!==next.businessDayId||
    kot.businessDate!==next.businessDate||!kot.businessDayId||
    !Array.isArray(kot.items)||kot.items.length!==next.cart.length)return false;
 const menu=byId(state.menus?.[next.restaurantId]);
 for(let i=0;i<kot.items.length;i++){
  const item=kot.items[i],line=next.cart[i];
  if(!line||!item||item.id!==line.id||item.code!==String(line.code||"")||
     item.name!==String(line.name||"")||item.price!==line.price||item.qty!==line.qty||
     !positiveInteger(item.qty)||item.qty>999||!positiveInteger(item.price)||
     typeof item.instructions!=="string"||item.instructions.length>250||
     item.instructions!==String(line.comment||""))return false;
  if(cashier){
   const configured=catalogPrice(state,next.restaurantId,next.sectionId,menu.get(line.id));
   const historicallyQuoted=oldK.some(k=>rows(k.items).some(previous=>previous.id===line.id&&previous.price===line.price));
   if(line.manualPrice===true||(!historicallyQuoted&&configured!==line.price))return false;
  }
 }
 return true;
}

export function stateForStaff(state: Row, role: StaffRole) {
  if (role !== "cashier") return state;
  const visible = Object.fromEntries(Object.entries(state).filter(([key]) => !privateFields.has(key)));
  return { ...visible, employees: [], customers: [], deliveryBoys: [], deliveries: [], audit: [] };
}

export function preservesManagerHistory(before: Row, proposed: Row) {
  const restaurants = byId(proposed.restaurants), orders = byId(proposed.orders), bills = byId(proposed.bills);
  if (rows(before.restaurants).some(outlet => !restaurants.has(outlet.id)) ||
      rows(before.orders).some(order => !orders.has(order.id) ||
        (order.status !== "open" && !isDeepStrictEqual(order, orders.get(order.id))))) return false;
  if (!preserves(rows(before.closings), rows(proposed.closings))) return false;
  return rows(before.bills).every(bill => {
    const saved = bills.get(bill.id);
    if (!saved || (bill.status !== saved.status && !(bill.status === "paid" && saved.status === "cancelled"))) return false;
    if (bill.status === saved.status) return isDeepStrictEqual(bill, saved);
    const { cancelReason, cancelledAt, ...original } = saved;
    return isDeepStrictEqual(bill, { ...original, status: "paid" });
  });
}

export function cashierUpdate(before: Row, proposed: Row, offline=false): Row | null {
  const visible = stateForStaff(before, "cashier");
  if (!Array.isArray(proposed.orders) || !record(proposed.openDays) || !record(proposed.invoiceCounters) ||
      proposed.seq < before.seq || proposed.orders.some(order => !order || typeof order.id !== "string")) return null;
  for (const key of Object.keys(proposed)) {
    if (!cashierFields.has(key) && !isDeepStrictEqual(proposed[key], visible[key])) return null;
  }
  const bills = rows(proposed.bills), oldBills = rows(before.bills), oldOrders = byId(before.orders);
  const proposedOrders = byId(proposed.orders);
  const issued = new Set(oldBills.map(bill => bill.id));
  if (!preserves(oldBills, bills)) return null;
  const issuedBills = bills.slice(oldBills.length);
  for (const bill of issuedBills) {
    if (!bill || !bill.id || issued.has(bill.id) || bill.status !== "paid" || bill.discount !== 0 ||
        !validCashierBill(before, bill, (offline ? proposedOrders : oldOrders).get(bill.checkoutOrderId))) return null;
    issued.add(bill.id);
  }
  const counters = before.invoiceCounters || {};
  for (const [key, value] of Object.entries(proposed.invoiceCounters)) {
    if (counters[key] === value) continue;
    const numbers = issuedBills.filter(bill => key === bill.restaurantId + ":" + bill.businessDate &&
      /^\d+$/.test(bill.number)).map(bill => Number(bill.number));
    if (value !== Math.max(...numbers) || !positiveInteger(Number(value)) || Number(value) <= (counters[key] || 0)) return null;
  }
  if (Object.keys(counters).some(key => !(key in proposed.invoiceCounters))) return null;

  const closingOrders = new Set(bills.slice(oldBills.length).map(bill => bill.checkoutOrderId));
  const orders = byId(proposed.orders);
  if (orders.size !== proposed.orders.length) return null;
  for (const [id, previous] of oldOrders) {
    const next = orders.get(id);
    if (!next || (previous.status !== "open" && !isDeepStrictEqual(previous, next))) return null;
    if (next.restaurantId !== previous.restaurantId) return null;
    if (previous.status !== "open") continue;
    if (next.status === "open"){
      if (!isDeepStrictEqual(previous,next) &&
          (!validOrderCart(before,next,previous)||!validKotAppend(before,previous,next,true)))return null;
      continue;
    }
    const completed=next.status==="billed"&&closingOrders.has(id);
    const trulyEmptyRelease=emptyRelease(next)&&rows(previous.cart).length===0&&rows(previous.kots).length===0;
    if(!trulyEmptyRelease&&(!completed||(offline&&!validOrderCart(before,next,previous))))return null;
  }
  for (const [id, order] of orders) {
    if (!oldOrders.has(id) && ((order.status !== "open" && !emptyRelease(order) &&
        !(offline&&order.status==="billed"&&closingOrders.has(id))) || !validOrderCart(before,order)||
        !validKotAppend(before,undefined,order,true))) return null;
  }
  if (!Object.entries(before.openDays || {}).every(([key, value]) =>
    isDeepStrictEqual(proposed.openDays?.[key], value))) return null;
  const priorAudit = rows(before.audit);
  return {
    ...before, orders: proposed.orders, bills, openDays: proposed.openDays,
    invoiceCounters: proposed.invoiceCounters, seq: proposed.seq, audit: priorAudit,
  };
}

export function validateCheckout(before: Row | null, next: Row, offline=false) {
  const existing = byId(before?.bills), orders = byId(before?.orders), updatedOrders = byId(next.orders);
  const billedOrders = new Set(rows(before?.bills).map(b => b.checkoutOrderId).filter(Boolean));
  const newIds = new Set<string>();
  const invoiceKey = (bill: Row) => JSON.stringify([bill.restaurantId, bill.businessDate || bill.day, String(bill.number)]);
  const invoiceNumbers = new Set(rows(before?.bills).map(invoiceKey));
  for (const bill of rows(next.bills)) {
    if (existing.has(bill.id)) continue;
    if (newIds.has(bill.id)) return false;
    newIds.add(bill.id);
    if (!bill.checkoutOrderId) continue; // Legacy imports and the older owner UI remain compatible.
    const updated = updatedOrders.get(bill.checkoutOrderId), order = orders.get(bill.checkoutOrderId);
    if ((!order&&!offline) || (order&&order.status!=="open") || updated?.status!=="billed" ||
        updated.restaurantId!==bill.restaurantId || updated.sectionId!==bill.sectionId ||
        billedOrders.has(updated.id) || bill.status!=="paid") return false;
    const day = next.openDays?.[bill.restaurantId], number = invoiceKey(bill);
    if (!day || day.id !== bill.businessDayId || day.date !== bill.businessDate ||
        (bill.day && bill.day !== day.date) || !/^\d{4}-\d{2}-\d{2}$/.test(day.date) ||
        typeof bill.number !== "string" || !bill.number.trim() || invoiceNumbers.has(number) ||
        rows(next.closings).some(closing => closing.restaurantId === bill.restaurantId &&
          (closing.dayId === day.id || closing.day === day.date))) return false;
    if(!validateBillAgainstOrder(before||next,bill,order||(offline?updated:undefined)))return false;
    invoiceNumbers.add(number);
    billedOrders.add(updated.id);
  }
  const originals=byId(before?.orders);
  for(const nextOrder of rows(next.orders)){
   const earlier=originals.get(nextOrder.id);
   if(!earlier)continue;
   if(!validKotAppend(before||next,earlier,nextOrder,false))return false;
   if(earlier.status==="open"&&nextOrder.status==="void"&&
     (rows(earlier.cart).length||rows(earlier.kots).length)&&
     (typeof nextOrder.voidReason!=="string"||nextOrder.voidReason.trim().length<3||
      nextOrder.voidReason.trim().length>200))return false;
  }
  return true;
}

export function staffEvents(before: Row | null, after: Row): StaffEvent[] {
  const events: StaffEvent[] = [];
  const oldBills = byId(before?.bills);
  const add = (action: string, restaurantId: string, detail: Row) => events.push({ action, restaurantId, detail });
  for (const bill of rows(after.bills)) {
    const previous = oldBills.get(bill.id);
    if (previous?.status === "paid" && bill.status === "cancelled") {
      add("Bill cancelled", bill.restaurantId, { bill: bill.number, reason: bill.cancelReason });
    }
    if (!previous && bill.status === "paid") {
      if (bill.checkoutOrderId) add("Bill completed", bill.restaurantId, { bill: bill.number, order: bill.checkoutOrderId });
      if (bill.discount > 0) add("Discount applied", bill.restaurantId, { bill: bill.number, amountPaise: bill.discount });
    }
  }
  const oldOrders = byId(before?.orders);
  for (const order of rows(after.orders)) {
    const previous = oldOrders.get(order.id);
    if (order.status === "void" && previous?.status === "open" && rows(previous.cart).length) {
      add("Order cancelled", order.restaurantId, { order: order.label || order.id, reason: order.voidReason });
    }
  }
  for (const [restaurantId, menu] of Object.entries(after.menus || {})) {
    const oldMenu = byId(before?.menus?.[restaurantId]);
    for (const item of rows(menu)) {
      const previous = oldMenu.get(item.id);
      if (!previous) continue;
      const oldPrices = previous.sectionPrices || {}, prices = item.sectionPrices || {};
      if (!isDeepStrictEqual(previous.price, item.price) || !isDeepStrictEqual(oldPrices, prices)) {
        const sectionChanges = Object.fromEntries([...new Set([...Object.keys(oldPrices), ...Object.keys(prices)])]
          .filter(id => oldPrices[id] !== prices[id]).map(id => [id, { from: oldPrices[id] ?? null, to: prices[id] ?? null }]));
        add("Price changed", restaurantId, { item: item.name, code: item.code, fromPaise: previous.price, toPaise: item.price, sectionChanges });
      }
    }
  }
  const previousClosings = new Set(rows(before?.closings).map(row => row.restaurantId + ":" + (row.dayId || row.day)));
  for (const closing of rows(after.closings)) {
    if (!closing.automatic && !previousClosings.has(closing.restaurantId + ":" + (closing.dayId || closing.day))) {
      add("Business day closed", closing.restaurantId, { day: closing.day, dayId: closing.dayId });
    }
  }
  return events;
}

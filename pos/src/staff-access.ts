import { isDeepStrictEqual } from "node:util";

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
    const catalogPrice = item?.sectionPrices?.[order.sectionId];
    const manuallyPricedZero = catalogPrice === 0 && line.manualPrice === true && line.price <= 900000000000;
    return retainsQuotedPrice || (item && item.active !== false && item.available !== false &&
      (catalogPrice === line.price || manuallyPricedZero));
  });
}

function validCashierBill(state: Row, bill: Row, order: Row | undefined) {
  if (!order || !Array.isArray(bill.items) || !bill.items.length || bill.items.length !== rows(order.cart).length) return false;
  const config = state.branchSettings?.[bill.restaurantId] || {};
  const table = rows(state.tables?.[bill.restaurantId]).find(t => t.id === order.tableId);
  const noGst = !!table && (table.noGst === true || /^(?:table\s*|t\s*)?200$/i.test(String(table.name || "").trim()));
  const halfRate = noGst ? 0 : Number(config.gstRateBP || 0) / 2;
  if (!Number.isInteger(halfRate) || halfRate < 0 || halfRate > 2500) return false;
  let subtotal = 0, tax = 0;
  for (let i = 0; i < bill.items.length; i++) {
    const line = bill.items[i], saved = order.cart[i];
    if (!line || !saved || line.id !== saved.id || line.price !== saved.price || line.qty !== saved.qty ||
        !positiveInteger(line.qty) || line.qty > 999 || !positiveInteger(line.price)) return false;
    const amount = line.price * line.qty;
    if (!Number.isSafeInteger(amount) || amount > 900000000000) return false;
    const gst = Math.floor((amount * halfRate + 5000) / 10000);
    if (line.discount !== 0 || line.gross !== amount || line.taxable !== amount ||
        line.cgst !== gst || line.sgst !== gst || line.total !== amount + 2 * gst) return false;
    subtotal += amount;
    tax += gst;
  }
  const gross = subtotal + 2 * tax;
  const total = config.roundRupee ? Math.floor((gross + 50) / 100) * 100 : gross;
  return total > 0 && subtotal <= 900000000000 && bill.subtotal === subtotal &&
    bill.taxable === subtotal && bill.cgst === tax && bill.sgst === tax && bill.total === total &&
    bill.roundOff === total - gross;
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
      if (!isDeepStrictEqual(previous, next) && !validOrderCart(before, next, previous)) return null;
      continue;
    }
    const completed=next.status==="billed"&&closingOrders.has(id);
    if (!emptyRelease(next) && (!completed||(offline&&!validOrderCart(before,next,previous)))) return null;
  }
  for (const [id, order] of orders) {
    if (!oldOrders.has(id) && ((order.status !== "open" && !emptyRelease(order) &&
        !(offline&&order.status==="billed"&&closingOrders.has(id))) || !validOrderCart(before, order))) return null;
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
    invoiceNumbers.add(number);
    billedOrders.add(updated.id);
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

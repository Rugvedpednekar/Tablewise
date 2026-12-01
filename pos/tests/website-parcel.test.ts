import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
const source = readFileSync(new URL("../src/client/website-orders.js", import.meta.url), "utf8");
function load() {
  const g: any = { navnames: {}, icons: {}, draw() {}, tab: "pos", selected: "r1", cloudOffline: false, crypto,
    data: { seq: 1, orders: [], bills: [], sections: { r1: [{ id: "r1-website", name: "Website", kind: "takeaway" }] },
      menus: { r1: [{ id: "web-central-dosa", name: "Dosa", code: "WEB1", price: 9000 }] } },
    getOpenDay: () => ({ id: "d1", date: "2026-12-01" }), saveTheData: () => true };
  let seq = 0;
  g.window = { twParcelOrderNumber: (o: any) => { if (!o.parcelSeq) o.parcelSeq = ++seq; return "P-" + o.parcelSeq; } };
  new Function(...Object.keys(g), source + ";return window.twOpenWebsiteParcel;")(...Object.values(g));
  return { open: g.window.twOpenWebsiteParcel, data: g.data };
}
const order = { id: "u1", reference: "PF-1", order_type: "pickup", name: "Asha", mobile: "9876543210", instructions: "Less spicy", total_paise: 19950,
  items: [{ name: "Dosa", quantity: 2, price_paise: 9500, external_item_id: "web-central-dosa", instructions: "No onion", customization: "Regular" }] };
test("accepted website order opens one unpaid numbered parcel with website prices", () => {
  const { open, data } = load();
  const p = open("r1", order);
  expect(p).toMatchObject({ id: "o-web-u1", status: "open", tableId: "", sectionId: "r1-website", paymentStatus: "unpaid", parcelSeq: 1, websiteReference: "PF-1", customer: { name: "Asha", mobile: "9876543210" } });
  expect(p.cart).toEqual([{ id: "web-central-dosa", name: "Dosa", code: "WEB1", price: 9500, qty: 2, note: "No onion" }]);
  expect(open("r1", order)).toBe(p);
  expect(data.orders).toHaveLength(1);
  expect(data.bills).toHaveLength(0);
});
test("a billed website parcel is never recreated", () => {
  const { open, data } = load();
  data.bills.push({ checkoutOrderId: "o-web-u1" });
  open("r1", order);
  expect(data.orders).toHaveLength(0);
});

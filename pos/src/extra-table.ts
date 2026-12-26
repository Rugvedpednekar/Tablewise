/** Ensure every active outlet has one GST-free Extra table numbered 200.
 * The change is idempotent and preserves existing tables and open orders.
 */
export function ensureExtraTable200(state: any): boolean {
 if (!state || !Array.isArray(state.restaurants) || !state.sections || !state.tables) return false;
 let changed = false;
 for (const restaurant of state.restaurants) {
  if (!restaurant || restaurant.active === false || typeof restaurant.id !== "string") continue;
  const id = restaurant.id;
  if (!Array.isArray(state.sections[id])) state.sections[id] = [];
  const sections = state.sections[id];
  const normalized = (name: unknown) => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  // Keep section IDs stable so previously saved tables, orders and invoices
  // continue to refer to the same pricing section.
  let nonAc = sections.find((s: any) => normalized(s?.name) === "nonac");
  if (!nonAc) {
   nonAc = sections.find((s: any) => s && s.kind === "dine-in" && (normalized(s.name) === "dinein" || !normalized(s.name)));
   if (nonAc) { nonAc.name = "Non AC"; changed = true; }
  }
  if (!nonAc) {
   nonAc = { id: id + "-nonac", name: "Non AC", kind: "dine-in", active: true };
   if (!sections.some((s: any) => s.id === nonAc.id)) { sections.push(nonAc); changed = true; }
  }
  const required = [
   ["AC","dine-in"],["Parcel","takeaway"],["Takeaway","takeaway"],["Zomato","takeaway"],
  ];
  for (const [name, kind] of required) {
   const existing = sections.find((s: any) => normalized(s?.name) === normalized(name));
   if (existing) continue;
   const sectionId = id + "-type-" + normalized(name);
   if (sections.some((s: any) => s.id === sectionId)) continue;
   sections.push({ id: sectionId, name, kind, active: true });
   changed = true;
  }
  const dineIn = nonAc && nonAc.active !== false ? nonAc
   : sections.find((s: any) => s && s.active !== false && s.kind === "dine-in");
  if (!dineIn) continue;
  if (!Array.isArray(state.tables[id])) state.tables[id] = [];
  const tables = state.tables[id];
  const existing = tables.find((table: any) =>
   table && /^(?:table\s*|t\s*)?200$/i.test(String(table.name || "").trim()));
  if (existing) {
   if (existing.noGst !== true) { existing.noGst = true; changed = true; }
   if (existing.purpose !== "Extra") { existing.purpose = "Extra"; changed = true; }
   if (existing.active === false) { existing.active = true; changed = true; }
   continue;
  }
  const tableId = id + "-extra-200";
  if (tables.some((table: any) => table && table.id === tableId)) continue;
  tables.push({ id: tableId, name: "200", sectionId: dineIn.id, active: true, noGst: true, purpose: "Extra" });
  changed = true;
 }
 return changed;
}

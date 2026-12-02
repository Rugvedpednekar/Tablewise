/** Ensure every active outlet has one GST-free Extra table numbered 200.
 * The change is idempotent and preserves existing tables and open orders.
 */
export function ensureExtraTable200(state: any): boolean {
 if (!state || !Array.isArray(state.restaurants) || !state.sections || !state.tables) return false;
 let changed = false;
 for (const restaurant of state.restaurants) {
  if (!restaurant || restaurant.active === false || typeof restaurant.id !== "string") continue;
  const id = restaurant.id;
  const sections = Array.isArray(state.sections[id]) ? state.sections[id] : [];
  const dineIn = sections.find((s: any) => s && s.active !== false && s.kind === "dine-in");
  if (!dineIn) continue;
  if (!Array.isArray(state.tables[id])) state.tables[id] = [];
  const tables = state.tables[id];
  const existing = tables.find((table: any) =>
   table && /^(?:table\\s*|t\\s*)?200$/i.test(String(table.name || "").trim()));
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

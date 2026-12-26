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

/**
 * PVT floor defaults: Non AC tables 1–10 and AC tables 21–35.
 * The migration never deletes other tables, changes historical orders or
 * moves an occupied table to another pricing section.
 */
export function ensurePvtTableLayout(state: any): boolean {
 if (!state || !Array.isArray(state.restaurants) || !state.sections || !state.tables) return false;
 let changed = false;
 const normalized = (value: unknown) => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
 for (const outlet of state.restaurants) {
  if (!outlet || outlet.active === false || !(
   normalized(outlet.name) === "pvt" || normalized(outlet.id) === "pvt" ||
   normalized(outlet.code) === "pvt" || normalized(outlet.shortCode) === "pvt"
  )) continue;
  const id = outlet.id;
  if (!Array.isArray(state.sections[id])) { state.sections[id] = []; changed = true; }
  if (!Array.isArray(state.tables[id])) { state.tables[id] = []; changed = true; }
  const sections = state.sections[id], tables = state.tables[id];
  const findSection = (name: string) => sections.find((section: any) =>
   normalized(section?.name) === normalized(name) && section.active !== false && section.kind === "dine-in");
  const nonAc = findSection("Non AC") || sections.find((section: any) =>
   section?.kind === "dine-in" && section.active !== false && normalized(section.name) === "dinein");
  const ac = findSection("AC");
  if (!nonAc || !ac) continue;
  const occupied = new Set((Array.isArray(state.orders) ? state.orders : [])
   .filter((order: any) => order?.restaurantId === id && order?.status === "open")
   .map((order: any) => String(order.tableId || "")));
  for (const [target, start, end] of [[nonAc, 1, 10], [ac, 21, 35]] as const) {
   for (let number = start; number <= end; number++) {
    const label = String(number);
    const matches = tables.filter((table: any) => {
     if (!table) return false;
     const name = String(table.name || "").trim();
     return /^(?:table\s*|t\s*)?\d+$/i.test(name) &&
       Number(name.replace(/^(?:table\s*|t\s*)/i, "")) === number;
    });
    // Never create two visible tables with the same number.
    const current = matches.find((t: any) => t.sectionId === target.id) || matches[0];
    if (current) {
     if (current.sectionId !== target.id && !occupied.has(String(current.id))) {
      current.sectionId = target.id;
      changed = true;
     }
     if (current.sectionId === target.id && current.active === false && !occupied.has(String(current.id))) {
      current.active = true;
      changed = true;
     }
     // Show plain numbers (1, 2 ... 35), not legacy T1/T21 labels.
     // Occupied tables keep their existing identity and name until cleared.
     if (current.sectionId === target.id && current.name !== label &&
         !occupied.has(String(current.id))) {
      current.name = label;
      changed = true;
     }
     continue;
    }
    const tableId = id + "-floor-" + label;
    if (tables.some((t: any) => t?.id === tableId)) continue;
    tables.push({id: tableId, name: label, sectionId: target.id, active: true});
    changed = true;
   }
  }
 }
 return changed;
}

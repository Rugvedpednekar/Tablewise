// Shared, deterministic abbreviation rule for persisted menu items.
export function generateNameCode(name: unknown): string {
  if (typeof name !== "string") return "";
  const words = name.trim().split(/\s+/u).filter(Boolean);
  return words.map(word => {
    // Ignore punctuation at the beginning; numbers contribute their first digit.
    const match = word.match(/[\p{L}\p{N}]/u);
    return match ? match[0].toUpperCase() : "";
  }).join("").slice(0, 30);
}
export function normalizeMenuNameCodes(state: any): boolean {
  if (!state || typeof state !== "object" || !state.menus || typeof state.menus !== "object") return false;
  let changed = false;
  for (const menu of Object.values(state.menus)) {
    if (!Array.isArray(menu)) continue;
    for (const item of menu) {
      if (!item || typeof item !== "object") continue;
      const next = generateNameCode(item.name);
      if (item.nameCode !== next) { item.nameCode = next; changed = true; }
    }
  }
  return changed;
}

/** Safely permit an explicit ₹0 in the existing 7-column Excel importer.
 * Only the zero boundary changes; blank, negative, excess and fractional
 * paise validation remains owned by the legacy parser.
 */
export function enableZeroPriceMenuImport(source: string): string {
 const header = "function mxParsePrice(value,code,column)";
 const from = "if(!Number.isFinite(number)||number<=0||number>999999999)";
 const to = "if(!Number.isFinite(number)||number<0||number>999999999)";
 if (!source.includes(header) || !source.includes(from))
  throw Error("Menu price parser changed: refusing an unverified import rewrite");
 return source.replace(from,to);
}

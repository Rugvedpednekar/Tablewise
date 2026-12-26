import {test,expect} from "bun:test";
import {readFileSync} from "node:fs";
const read=(name:string)=>readFileSync(new URL("../src/client/"+name,import.meta.url),"utf8");
test("Production-facing Tablewise pages and printed receipts do not show demo labels",()=>{
 const index=read("index.html"),keyboard=read("keyboard-billing.js"),
  mobile=read("daily-bills-mobile.js"),payroll=read("payroll-preview.js"),
  archive=read("payroll-archive-increments.js");
 for(const [source,forbidden] of [
  [index,["CLOUD DEMO","Demo privacy","Pritam Fast Food demo","Reset Demo",
          "GSTIN (optional for demo)","Protected cloud demo","DEMO RECEIPT","Connecting to online demo"]],
  [keyboard,["DEMO RECEIPT"]],
  [mobile,["DEMO RECEIPT"]],
  [payroll,["DEMO DATA","Payroll Demo","PAYROLL DEMO","Sample payroll demonstration",
            "browser-local payroll demo","For this demo","Payroll demo settings"]],
  [archive,["Browser-local demonstration"]],
 ] as const){
  for(const label of forbidden)expect(source).not.toContain(label);
 }
 expect(index).toContain("verify GST/FSSAI details");
 expect(payroll).toContain('var TP_KEY="tablewise-payroll-demo-v3"');
 expect(payroll).toContain("SAVED ON THIS DEVICE ONLY");
 expect(keyboard).toContain("RECEIPT");
 expect(mobile).toContain("RECEIPT");
});

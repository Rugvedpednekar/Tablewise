import {test,expect} from "bun:test";
import {readFileSync} from "node:fs";
import {generateNameCode,normalizeMenuNameCodes} from "../src/menu-name-code";

const client=readFileSync(new URL("../src/client/menu-name-code-client.js",import.meta.url),"utf8");
const billing=readFileSync(new URL("../src/client/keyboard-billing.js",import.meta.url),"utf8");
const server=readFileSync(new URL("../src/server.ts",import.meta.url),"utf8");

test("Name Code is first letter of each word, including first digit of numeric word",()=>{
 expect(generateNameCode("Paneer Tikka Masala")).toBe("PTM");
 expect(generateNameCode("Veg 65")).toBe("V6");
 expect(generateNameCode("Mineral Water 500ML")).toBe("MW5");
 expect(generateNameCode("Veg Hakka Noodles")).toBe("VHN");
 expect(generateNameCode("Masala Dosa")).toBe("MD");
 expect(generateNameCode("  Paneer   Butter Masala ")).toBe("PBM");
 expect(generateNameCode("(Paneer) 65")).toBe("P6");
});
test("Existing shared menu items receive stored nameCode, preserving existing codes",()=>{
 const state:any={menus:{r1:[
  {id:"a",code:"101",name:"Paneer Tikka Masala"},
  {id:"b",code:"102",name:"Veg 65"}
 ],r2:[{id:"c",code:"615",name:"Mineral Water 500ML"}]}};
 expect(normalizeMenuNameCodes(state)).toBe(true);
 expect(state.menus.r1.map((m:any)=>[m.code,m.nameCode])).toEqual([["101","PTM"],["102","V6"]]);
 expect(state.menus.r2[0].nameCode).toBe("MW5");
 expect(normalizeMenuNameCodes(state)).toBe(false);
});
test("Renaming an item regenerates its stored Name Code without altering numeric code",()=>{
 const state:any={menus:{r1:[{id:"a",code:"110",name:"Paneer Tikka Masala",nameCode:"PTM"}]}};
 state.menus.r1[0].name="Paneer Butter Masala";
 expect(normalizeMenuNameCodes(state)).toBe(true);
 expect(state.menus.r1[0]).toMatchObject({code:"110",name:"Paneer Butter Masala",nameCode:"PBM"});
});
test("Duplicate Name Codes are allowed and both items remain in the menu",()=>{
 const state:any={menus:{r1:[
 {id:"a",name:"Paneer Tikka Masala",code:"101"},
 {id:"b",name:"Paneer Tawa Masala",code:"102"},
 {id:"c",name:"Paneer Tandoori Masala",code:"103"}]}};
 normalizeMenuNameCodes(state);
 expect(state.menus.r1.map((m:any)=>m.nameCode)).toEqual(["PTM","PTM","PTM"]);
 expect(state.menus.r1).toHaveLength(3);
});
test("Backend backfills shared snapshots and recalculates on every save including imports",()=>{
 expect(server).toContain('import {normalizeMenuNameCodes} from "./menu-name-code";');
 expect(server).toContain("const nameCodesAdded=normalizeMenuNameCodes(state)");
 expect(server).toContain("const extraTableAdded=ensureExtraTable200(state)");
 expect(server).toContain("const pvtTablesAdded=ensurePvtTableLayout(state)");
 expect(server).toContain("if (!due.length&&!renamed&&!nameCodesAdded&&!extraTableAdded&&!pvtTablesAdded) return;");
 expect(server).toContain("normalizeMenuNameCodes(state);");
});
test("Name Code is an internal menu table column, never added to Excel/export code",()=>{
 expect(client).toContain('th.textContent="Name Code"');
 expect(client).toContain('cell.textContent=lookups[i]?generateNameCode(lookups[i].name):""');
 expect(client).toContain('if(tab!=="menu")return;');
 expect(client).not.toMatch(/\b(?:export|xlsx|csv)\s*\(/i);
 expect(server).toContain('./client/menu-name-code-client.js');
});
test("Billing Search Assistant matches stored abbreviations and still matches item code/name",()=>{
 expect(billing).toContain("var code=m.nameCode||");
 expect(billing).toContain("String(code).toLowerCase().includes(s)");
 expect(billing).toContain("String(m.code||");
 expect(billing).toContain('data-kba="choose"');
});
test("Client uses same abbreviation rule as persisted data and normalizes before saving",()=>{
 const clientBody=client.replace(/\}\)\(\);\s*$/,"return {generateNameCode};})();");
 const window:any={};
 const document:any={createElement:()=>({id:"",textContent:""}),head:{appendChild:()=>{}},getElementById:()=>null};
 const data:any={menus:{r1:[]}};
 const fn=new Function("document","window","data","saveTheData","draw","tab","selected",
  clientBody+";return window.twGenerateNameCode;")(document,window,data,()=>true,()=>{},"menu","r1");
 for(const value of ["Paneer Tikka Masala","Veg 65","Mineral Water 500ML","Veg Hakka Noodles","Masala Dosa"]){
  expect(fn(value)).toBe(generateNameCode(value));
 }
});

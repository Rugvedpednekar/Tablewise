import {test,expect} from "bun:test";
import {enableZeroPriceMenuImport} from "../src/zero-price-menu-import";

const legacy=`function mxParsePrice(value,code,column){
 var raw=String(value??"").trim().replace(/,/g,"");if(!raw)throw Error("Missing "+column+" for item "+code);
 var number=Number(raw);if(!Number.isFinite(number)||number<=0||number>999999999)throw Error("Invalid "+column+" for item "+code);
 var paise=Math.round(number*100);
 if(Math.abs(number*100-paise)>0.001)throw Error(column+" for "+code+" must have at most two decimal places.");
 return paise;
}`;

test("Excel menu import accepts explicit zero for any section without changing valid prices",()=>{
 const transformed=enableZeroPriceMenuImport(legacy);
 const parse=new Function(transformed+"\nreturn mxParsePrice;")();
 for(const field of ["Non AC Price","AC Price","Parcel Price","Zomato Price"]){
  expect(parse(0,"100",field)).toBe(0);
  expect(parse("0.00","100",field)).toBe(0);
  expect(parse("123.45","100",field)).toBe(12345);
  expect(()=>parse("","100",field)).toThrow("Missing");
  expect(()=>parse("-1","100",field)).toThrow("Invalid");
  expect(()=>parse("1.234","100",field)).toThrow("two decimal places");
  expect(()=>parse("1000000000","100",field)).toThrow("Invalid");
 }
});
test("Unrecognized importer revisions are not silently rewritten",()=>{
 expect(()=>enableZeroPriceMenuImport("function mxParsePrice(){}")).toThrow();
 expect(()=>enableZeroPriceMenuImport("")).toThrow();
 expect(enableZeroPriceMenuImport(legacy)).toContain("number<0||number>999999999");
});

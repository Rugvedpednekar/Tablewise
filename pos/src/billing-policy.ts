/** Money is always integer paise. GST rates and percentage discounts are basis points. */
type Line = { id?:string; code?:string; name?:string; price:number; qty:number; comment?:string; manualPrice?:boolean };
export type BillInput = { discountPaise:number; gstRateBP:number; roundRupee:boolean; noGst?:boolean };
export type BillTotals = {
 subtotal:number; discount:number; taxable:number; cgst:number; sgst:number;
 beforeRound:number; roundOff:number; grand:number;
 lines:Array<Line & { gross:number; discount:number; taxable:number; cgstBP:number; sgstBP:number; cgst:number; sgst:number; total:number; priceType:"exclusive" }>;
};
export const halfUp = (numerator:bigint,denominator:bigint):number => {
 if(denominator<=0n||numerator<0n)throw Error("Invalid nonnegative rounding amount");
 return Number((numerator+denominator/2n)/denominator);
};
export function allocateDiscount(discount:number,grosses:number[]):number[]{
 if(!Number.isSafeInteger(discount)||discount<0)throw Error("Invalid discount");
 const subtotal=grosses.reduce((sum,value)=>sum+value,0);
 if(!Number.isSafeInteger(subtotal)||grosses.some(x=>!Number.isSafeInteger(x)||x<=0)||discount>subtotal)throw Error("Invalid discounted lines");
 if(discount===0)return grosses.map(()=>0);
 const d=BigInt(discount),sum=BigInt(subtotal);
 const floors=grosses.map(g=>Number(d*BigInt(g)/sum));
 let remain=discount-floors.reduce((total,n)=>total+n,0);
 const remainders=grosses.map((g,i)=>({i,rem:d*BigInt(g)%sum}));
 remainders.sort((a,b)=>a.rem===b.rem?a.i-b.i:a.rem>b.rem?-1:1);
 for(let i=0;i<remain;i++)floors[remainders[i].i]++;
 return floors;
}
export function calculateExactBill(source:Line[],input:BillInput):BillTotals{
 const rate=input.noGst?0:input.gstRateBP;
 if(!Number.isSafeInteger(rate)||rate<0||rate>5000||rate%2!==0)throw Error("Invalid outlet GST rate");
 if(!Array.isArray(source)||source.length<1)throw Error("A bill needs at least one line");
 const half=rate/2,lines=source.map(line=>{
  if(!Number.isSafeInteger(line.price)||line.price<=0||!Number.isSafeInteger(line.qty)||line.qty<1||line.qty>999)
   throw Error("Invalid saved item price or quantity");
  const gross=line.price*line.qty;
  if(!Number.isSafeInteger(gross)||gross>900000000000)throw Error("Bill exceeds supported amount");
  return {...line,priceType:"exclusive" as const,gross,discount:0,taxable:0,cgstBP:half,sgstBP:half,cgst:0,sgst:0,total:0};
 });
 const subtotal=lines.reduce((sum,line)=>sum+line.gross,0);
 if(!Number.isSafeInteger(subtotal)||subtotal>900000000000)throw Error("Bill exceeds supported amount");
 const discount=input.discountPaise;
 const parts=allocateDiscount(discount,lines.map(line=>line.gross));
 let taxable=0,cgst=0,sgst=0,beforeRound=0;
 lines.forEach((line,i)=>{
  line.discount=parts[i];line.taxable=line.gross-parts[i];
  line.cgst=halfUp(BigInt(line.taxable)*BigInt(half),10000n);
  line.sgst=halfUp(BigInt(line.taxable)*BigInt(half),10000n);
  line.total=line.taxable+line.cgst+line.sgst;
  taxable+=line.taxable;cgst+=line.cgst;sgst+=line.sgst;beforeRound+=line.total;
 });
 const grand=input.roundRupee?Math.floor((beforeRound+50)/100)*100:beforeRound;
 if(!Number.isSafeInteger(grand))throw Error("Invalid final total");
 return {subtotal,discount,taxable,cgst,sgst,beforeRound,roundOff:grand-beforeRound,grand,lines};
}
export function normalizedSection(name:unknown):string{
 return String(name||"").toLowerCase().replace(/[^a-z0-9]+/g,"");
}
export function catalogPrice(state:any,outlet:string,sectionId:string,item:any):number|null{
 if(!item)return null;
 const sections=Array.isArray(state?.sections?.[outlet])?state.sections[outlet]:[];
 const baseSection=sections.find((s:any)=>normalizedSection(s?.name)==="nonac")||
  sections.find((s:any)=>s?.kind==="dine-in"&&normalizedSection(s?.name)==="dinein");
 const configured=item.sectionPrices||{};
 const base=baseSection&&configured[baseSection.id]!=null?configured[baseSection.id]:item.price;
 const found=configured[sectionId];
 const result=found==null?base:found;
 return Number.isSafeInteger(result)&&result>=0?result:null;
}
export function validateBillAgainstOrder(state:any,bill:any,order:any):boolean{
 try{
  if(!bill||!order||bill.restaurantId!==order.restaurantId||bill.sectionId!==order.sectionId ||
     !Array.isArray(bill.items)||!Array.isArray(order.cart)||bill.items.length!==order.cart.length ||
     !Number.isSafeInteger(bill.discount)||bill.discount<0)return false;
  const config=state.branchSettings?.[bill.restaurantId]||{};
  const table=Array.isArray(state.tables?.[bill.restaurantId])?
   state.tables[bill.restaurantId].find((t:any)=>t.id===order.tableId):undefined;
  const sections=Array.isArray(state.sections?.[bill.restaurantId])?state.sections[bill.restaurantId]:[];
  const matchedSection=sections.find((section:any)=>section.id===order.sectionId);
  if(matchedSection?.kind==="dine-in"&&(!table||table.sectionId!==order.sectionId||table.active===false))return false;
  if(String(order.channel||"").toLowerCase()==="zomato"){
   const externalId=String(order.zomatoOrderId||"");
   if(externalId.length>64||String(bill.zomatoOrderId||"")!==externalId)return false;
  }
  const noGst=!!table&&(table.noGst===true||normalizedSection(table.name)==="200"||
   normalizedSection(table.name)==="table200"||normalizedSection(table.name)==="t200");
  const calculation=calculateExactBill(order.cart,{discountPaise:bill.discount,
   gstRateBP:Number(config.gstRateBP||0),roundRupee:!!config.roundRupee,noGst});
  if(bill.discount>0){
   if(!["amount","percent"].includes(bill.discountKind)||typeof bill.discountReason!=="string"||
      bill.discountReason.trim().length<3||bill.discountReason.trim().length>200)return false;
   if(bill.discountKind==="percent"){
    if(!Number.isSafeInteger(bill.discountRateBP)||bill.discountRateBP<0||bill.discountRateBP>10000 ||
       halfUp(BigInt(calculation.subtotal)*BigInt(bill.discountRateBP),10000n)!==bill.discount)return false;
   }
  }
  if(bill.subtotal!==calculation.subtotal||bill.taxable!==calculation.taxable||
     bill.cgst!==calculation.cgst||bill.sgst!==calculation.sgst||
     bill.roundOff!==calculation.roundOff||bill.total!==calculation.grand)return false;
  for(let i=0;i<bill.items.length;i++){
   const actual=bill.items[i],expected=calculation.lines[i],saved=order.cart[i];
   if(!actual||actual.id!==saved.id||actual.price!==saved.price||actual.qty!==saved.qty||
      actual.gross!==expected.gross||actual.discount!==expected.discount||
      actual.taxable!==expected.taxable||actual.cgst!==expected.cgst||
      actual.sgst!==expected.sgst||actual.total!==expected.total||
      (actual.cgstBP!=null&&actual.cgstBP!==expected.cgstBP)||
      (actual.sgstBP!=null&&actual.sgstBP!==expected.sgstBP))return false;
   if(saved.name!=null&&actual.name!==saved.name)return false;
   if(saved.code!=null&&actual.code!==saved.code)return false;
  }
  return calculation.grand>=0;
 }catch{return false;}
}

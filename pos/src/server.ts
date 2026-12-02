import { importPritamMenu } from "./pritam-photo-menu";
import {websiteBridge} from "./website-bridge";
import {closeDueBusinessDays,parseRestaurantSnapshot} from "./day-end";
import {normalizeRestaurantNames} from "./restaurant-name";
import {normalizeMenuNameCodes} from "./menu-name-code";
import {ensureExtraTable200} from "./extra-table";
import {createOwnerResetController} from "./owner-reset";
import {createWebsiteSync,projectWebsiteCatalog} from "./website-sync";
import {validateWebsiteSettings} from "./bridge-contract";
import {runRestaurantDeletionSmoke} from "./restaurant-deletion-smoke";
import {answerAppQuestion} from "./ai-chat";
import {cashierUpdate, preservesManagerHistory, staffEvents, stateForStaff, validateCheckout, type StaffIdentity} from "./staff-access";
const htmlTemplate = await Bun.file(new URL("./client/index.html", import.meta.url)).text();
const darkThemeCSS = await Bun.file(new URL("./client/dark-theme.css", import.meta.url)).text();
const workspaceCSS = await Bun.file(new URL("./client/workspace.css", import.meta.url)).text();
const aiChatJS = await Bun.file(new URL("./client/ai-chat.js", import.meta.url)).text();
const aiLiveDataJS = await Bun.file(new URL("./client/ai-live-data.js", import.meta.url)).text();
const aiChatCSS = await Bun.file(new URL("./client/ai-chat.css", import.meta.url)).text();
const menuExtension = Bun.env.MENU_EXTENSION_JS;
if(!menuExtension || !menuExtension.includes('var mView=')) throw Error('Menu assets unavailable');
const employeeExtension=Bun.env.EMPLOYEE_EXTENSION_JS;
if(!employeeExtension||!employeeExtension.includes('promptEmployee='))throw Error('Employee modal asset missing');
const categoryDeleteExtension=Bun.env.CATEGORY_DELETE_JS;
if(!categoryDeleteExtension||!categoryDeleteExtension.includes("category_deleted"))throw Error("Category delete asset missing");
const uxExtension=Bun.env.DIALOG_EXTENSION_JS;
if(!uxExtension||!uxExtension.includes("function uxPrompt("))throw Error("Dialog styling asset missing");
function replaceNativeDialogs(v){
 return v.replace(/\bprompt\s*\(/g,"await uxPrompt(").replace(/\bconfirm\s*\(/g,"await uxConfirm(").replace(/\balert\s*\(/g,"uxAlert(").replace(/document\.addEventListener\("click",function\(/g,'document.addEventListener("click",async function(').replace(/function mmApply\(/g,"async function mmApply(");
}
let excelImportExtension=Bun.env.MENU_EXCEL_IMPORT_JS;
if(!excelImportExtension||!excelImportExtension.includes("mxReadExcel("))throw Error("Excel menu asset missing");
// Allow explicit zero prices in every Excel section. Blank cells and negatives
// remain rejected by mxParsePrice, as do >2 decimals and excessive amounts.
const zeroPriceCheck="if(!Number.isFinite(number)||number<=0||number>999999999)";
if(!excelImportExtension.includes(zeroPriceCheck))throw Error("Menu importer price validator changed: review before enabling zero-price rows");
excelImportExtension=excelImportExtension.replace(zeroPriceCheck,"if(!Number.isFinite(number)||number<0||number>999999999)");
new Function(excelImportExtension);
const posKeyboard=Bun.env.POS_KEYBOARD_JS;
if(!posKeyboard||!posKeyboard.includes("function posAddCode("))throw Error("POS keyboard asset missing");
new Function(posKeyboard);
let reportExtension=Bun.env.REPORTS_WORKSPACE_JS||"";
try{if(!reportExtension.includes("repBuild("))throw Error("Missing report module");new Function(reportExtension);}catch(error){console.error("Report module unavailable:",error);reportExtension="";}
let receiptExtension=Bun.env.RECEIPT_PRINT_JS||"";
try{if(!receiptExtension.includes("function receiptPDF("))throw Error("Receipt module missing");new Function(receiptExtension);}catch(err){console.error("Receipt asset is invalid",err);receiptExtension="";}
let billingTablesExtension=Bun.env.BILLING_TABLE_TOOLS_JS||"";
try{
 if(!billingTablesExtension.includes("btEffectivePrice(")||!billingTablesExtension.includes("btImportApply("))throw Error("Billing table tools unavailable");
 // Window-level change capture processes the selected table before legacy document handlers.
 billingTablesExtension=billingTablesExtension.replace('document.addEventListener("change",async function(ev){','window.addEventListener("change",async function(ev){');
 billingTablesExtension=billingTablesExtension.replace('Number.isInteger(v)&&v>0?(v/100).toFixed(2):""','typeof v==="string"?btEsc(v):(Number.isInteger(v)&&v>=0?(v/100).toFixed(2):"")');

 billingTablesExtension=billingTablesExtension.replace('function btTableSave(){','async function btTableSave(){');
 billingTablesExtension=billingTablesExtension.replace('var before=JSON.stringify(data);\n t.name=name;', 'if(tableId===t.id&&cart.length&&(!active||sectionId!==section)){if(!await uxConfirm("This table change will clear the current unsaved bill. Continue?"))return;}\n var before=JSON.stringify(data);\n t.name=name;');
 billingTablesExtension=billingTablesExtension.replace('if(act==="table-save")return btTableSave();','if(act==="table-save")return await btTableSave();');

 new Function(billingTablesExtension);
}catch(err){console.error("Billing table tools unavailable",err);billingTablesExtension="";}

let tableDeleteExtension=Bun.env.TABLE_DELETE_JS||"";
try{if(!tableDeleteExtension.includes("sectionsView=function()"))throw Error("Table deletion asset missing");new Function(tableDeleteExtension);}catch(error){console.error("Table deletion unavailable",error);tableDeleteExtension="";}
const savedBillModalBridge='if(typeof window.showSavedBillModal!=="function")window.showSavedBillModal=function(bill){if(typeof showToast==="function")showToast("Bill "+String(bill?.number||"")+" saved. Reprint from Bill History.");};\n';
let html=htmlTemplate.replace("/*__TABLEWISE_MENU_JS__*/",replaceNativeDialogs(menuExtension)).replace("/*__EMP_MODAL_JS__*/",replaceNativeDialogs(employeeExtension)).replace("/*__CATEGORY_DELETE_JS__*/",replaceNativeDialogs(categoryDeleteExtension)).replace("/*__UX_DIALOG_JS__*/",uxExtension).replace("/*__MENU_EXCEL_IMPORT_JS__*/",excelImportExtension).replace("/*__POS_KEYBOARD_JS__*/","try{\n"+posKeyboard+"\n}catch(bootError){console.error('Keyboard shortcut startup failed',bootError);\n}").replace("/*__REPORT_WORKSPACE_JS__*/","try{\n"+reportExtension+"\n}catch(reportError){console.error('Report workspace failed',reportError);\n}").replace("/*__RECEIPT_PRINT_JS__*/","try{\n"+receiptExtension+"\n}catch(receiptError){console.error('Receipt module failed',receiptError);\n}").replace("/*__BILLING_TABLE_TOOLS_JS__*/","try{\n"+savedBillModalBridge+billingTablesExtension+"\n}catch(billingError){console.error('Billing table module failed',billingError);\n}").replace("/*__TABLE_DELETE_JS__*/","try{\n"+tableDeleteExtension+"\n}catch(tableDeleteError){console.error('Table delete module failed',tableDeleteError);\n}");

html=html.replace("</style>",(Bun.env.TW_POS_CSS||"")+"</style>").replace("startupFinished=true;\ncloudStart();\n})();",((Bun.env.TW_POS_JS||"")+(Bun.env.TW_POS_CLOSE_JS||""))+"\nstartupFinished=true;\ncloudStart();\n})();").replace('if(typeof showSavedBillModal==="function")showSavedBillModal(inv);else showToast("Bill "+inv.number+" saved.");','showToast("Bill "+inv.number+" saved.");');
html=html.replace("Save & go to tables","Close table (auto-save)");
// Only the receipt modal print button should invoke browser printing.
html=html.replace('if(printOnSave)requestAnimationFrame(function(){document.body.classList.add("fl-printing");window.print();});','');
html=html.replace("startupFinished=true;\ncloudStart();\n})();", "\n/* TABLEWISE_PREVIEW_THEN_PRINT_V2 */\nvar twReceiptSaveBefore=saveBill;\nsaveBill=async function(){\n  printOnSave=false;\n  return await twReceiptSaveBefore.apply(this,arguments);\n};\nif(typeof flBillView===\"function\"){\n  var twBillMarkupBefore=flBillView;\n  flBillView=function(){\n    var markup=twBillMarkupBefore.apply(this,arguments);\n    return markup.replace(\"Generate bill & print\",\"Generate bill\");\n  };\n}\n"+"\nstartupFinished=true;\ncloudStart();\n})();");
// TW_PRINT_FLAG_DISABLED_AT_SOURCE_V3: bill saves never start browser printing
const twPrintFlagsBefore=html.split("printOnSave=true").length-1;
html=html.split("printOnSave=true").join("printOnSave=false");
html=html.replace('if(printOnSave)requestAnimationFrame(function(){document.body.classList.add("fl-printing");window.print();});','');
html=html.replace("Generate bill & print","Generate bill");
console.log("TW_POS_PRINT_OPTION_V3", "autoPrintFlagsDisabled="+twPrintFlagsBefore, "legacyNumberedOptionsRemoved=true");
// GitHub-managed menu bulk delete UI (runs after Railway-injected extensions).
const fullMenuDeleteModule=await Bun.file(new URL("./client/delete-full-menu.js",import.meta.url)).text();
const bulkMenuBootMarker="startupFinished=true;\ncloudStart();\n})();";
if(!html.includes(bulkMenuBootMarker))throw Error("Menu delete insertion point missing");
html=html.replace(bulkMenuBootMarker,fullMenuDeleteModule+"\n"+bulkMenuBootMarker);
// GitHub-controlled mobile billing scrolling and pending-parcel access.
const twMobileLayoutModule=await Bun.file(new URL("./client/mobile-billing-layout.js",import.meta.url)).text();
const twMobileBootMarker="startupFinished=true;\ncloudStart();\n})();";
if(!html.includes(twMobileBootMarker))throw Error("Mobile layout insertion point missing");
html=html.replace(twMobileBootMarker,twMobileLayoutModule+"\n"+twMobileBootMarker);
// GitHub-owned POS module: remove the no-longer-used payment controls from billing.
const twNoPaymentFields=await Bun.file(new URL("./client/no-payment-type.js",import.meta.url)).text();
const twNoPaymentBoot="startupFinished=true;\ncloudStart();\n})();";
if(!html.includes(twNoPaymentBoot))throw Error("No-payment UI injection point missing");
html=html.replace(twNoPaymentBoot,twNoPaymentFields+"\n"+twNoPaymentBoot);
// GitHub-managed shift Settings UI, bill-save synchronization, and Bills actions.
const autoDayEndClient=await Bun.file(new URL("./client/auto-day-end.js",import.meta.url)).text();
const autoDayEndBoot="startupFinished=true;\ncloudStart();\n})();";
if(!html.includes(autoDayEndBoot))throw Error("Auto day-end insertion point not found");
html=html.replace(autoDayEndBoot,autoDayEndClient+"\n"+autoDayEndBoot);
// Restaurant archive and restore Settings.
const twExtension1=await Bun.file(new URL("./client/manage-restaurants.js",import.meta.url)).text();
if(!html.includes("startupFinished=true;\ncloudStart();\n})();"))throw Error("manage-restaurants.js insertion point missing");
html=html.replace("startupFinished=true;\ncloudStart();\n})();",twExtension1+"\n"+"startupFinished=true;\ncloudStart();\n})();");

// Payroll testing UI.
const payrollBase=await Bun.file(new URL("./client/payroll-preview.js",import.meta.url)).text();
const payrollArchiveIncrements=await Bun.file(new URL("./client/payroll-archive-increments.js",import.meta.url)).text();
const payrollBonusList=await Bun.file(new URL("./client/payroll-bonus-list.js",import.meta.url)).text();
const payrollTransfers=await Bun.file(new URL("./client/payroll-transfers.js",import.meta.url)).text();
const payrollBonusWithTransfers=payrollBonusList.replace(/\}\)\(\);\s*$/,payrollTransfers+"\n})();");
if(payrollBonusWithTransfers===payrollBonusList)throw Error("Payroll transfer insertion point missing");
const payrollArchiveWithBonus=payrollArchiveIncrements.replace(/\}\)\(\);\s*$/,payrollBonusWithTransfers+"\n})();");
if(payrollArchiveWithBonus===payrollArchiveIncrements)throw Error("Payroll bonus insertion point missing");
// Employee import is injected after the archive, bonus and transfer enhancements
// so it can reuse payroll's live employee validation and selected outlet.
const employeeImportCore=await Bun.file(new URL("./client/payroll-employee-import-core.js",import.meta.url)).text();
const employeeImportUI=await Bun.file(new URL("./client/payroll-employee-import-ui.js",import.meta.url)).text();
const employeeImportCSS=await Bun.file(new URL("./client/payroll-employee-import.css",import.meta.url)).text();
new Function(employeeImportCore+"\n"+employeeImportUI);
const twExtension2=payrollBase.replace(/\}\)\(\);\s*$/,
 payrollArchiveWithBonus+"\n"+employeeImportCore+"\n"+employeeImportUI+"\n})();");
if(twExtension2===payrollBase)throw Error("Payroll archive insertion point missing");
html=html.replace("</head>",'<style id="tp-employee-import-style">'+employeeImportCSS+"</style></head>");
if(!html.includes("startupFinished=true;\ncloudStart();\n})();"))throw Error("payroll-preview.js insertion point missing");
html=html.replace("startupFinished=true;\ncloudStart();\n})();",twExtension2+"\n"+"startupFinished=true;\ncloudStart();\n})();");

// Zomato parcel shortcut.
const twExtension3=await Bun.file(new URL("./client/zomato-shortcut.js",import.meta.url)).text();
if(!html.includes("startupFinished=true;\ncloudStart();\n})();"))throw Error("zomato-shortcut.js insertion point missing");
html=html.replace("startupFinished=true;\ncloudStart();\n})();",twExtension3+"\n"+"startupFinished=true;\ncloudStart();\n})();");

// Phone Back navigation.
const twExtension4=await Bun.file(new URL("./client/mobile-back.js",import.meta.url)).text();
if(!html.includes("startupFinished=true;\ncloudStart();\n})();"))throw Error("mobile-back.js insertion point missing");
html=html.replace("startupFinished=true;\ncloudStart();\n})();",twExtension4+"\n"+"startupFinished=true;\ncloudStart();\n})();");
const dailyBillsModule=await Bun.file(new URL("./client/daily-bills-mobile.js",import.meta.url)).text();
if(!dailyBillsModule.includes("newInvoiceNumber=function(day)"))throw Error("Daily bill workflow asset missing");
if(!html.includes("startupFinished=true;\ncloudStart();\n})();"))throw Error("Daily bill insertion point missing");
html=html.replace("startupFinished=true;\ncloudStart();\n})();",
 dailyBillsModule+"\n"+"startupFinished=true;\ncloudStart();\n})();");
// Owner PIN, destructive reset controls and protected local-payroll cleanup.
const ownerResetClient=await Bun.file(new URL("./client/owner-reset.js",import.meta.url)).text();
const ownerBoot="startupFinished=true;\ncloudStart();\n})();";
if(!html.includes(ownerBoot))throw Error("Owner reset insertion point missing");
html=html.replace(ownerBoot,ownerResetClient+"\n"+ownerBoot);
// Nest the existing Reports workspace under Settings without replacing report handlers.
const twReportsSettings=await Bun.file(new URL("./client/reports-settings.js",import.meta.url)).text();
if(!html.includes(ownerBoot))throw Error("Reports Settings insertion point missing");
html=html.replace(ownerBoot,twReportsSettings+"\n"+ownerBoot);
 // Hide the Excel import review's Action column, without touching other tables.
 const twImportReviewHideAction=await Bun.file(new URL("./client/import-review-hide-action.js",import.meta.url)).text();
 if(!html.includes(ownerBoot))throw Error("Menu import review insertion point missing");
 html=html.replace(ownerBoot,twImportReviewHideAction+"\n"+ownerBoot);
// Fix light-colored counters and the table-number shortcut in Tables & Orders.
const twTablesDarkContrast=await Bun.file(new URL("./client/tables-dark-contrast.js",import.meta.url)).text();
if(!html.includes(ownerBoot))throw Error("Tables & Orders contrast injection point missing");
html=html.replace(ownerBoot,twTablesDarkContrast+"\n"+ownerBoot);
// Keyboard-first billing and Onyx-style item entry/viewing/print flow.
const keyboardBillingClient=await Bun.file(new URL("./client/keyboard-billing.js",import.meta.url)).text();
new Function(keyboardBillingClient);
if(!html.includes(ownerBoot))throw Error("Keyboard billing insertion point missing");
html=html.replace(ownerBoot,keyboardBillingClient+"\n"+ownerBoot);
// Auto-generated internal Name Code column and menu-search data normalization.
const menuNameCodeClient=await Bun.file(new URL("./client/menu-name-code-client.js",import.meta.url)).text();
new Function(menuNameCodeClient);
if(!html.includes(ownerBoot))throw Error("Menu name-code injection point missing");
html=html.replace(ownerBoot,menuNameCodeClient+"\n"+ownerBoot);
// Compact, occupied-only floor tiles and business-day parcel P-number shortcuts.
const compactParcelFloor=await Bun.file(new URL("./client/compact-parcel-floor.js",import.meta.url)).text();
new Function(compactParcelFloor);
if(!html.includes(ownerBoot))throw Error("Compact parcel floor insertion point missing");
html=html.replace(ownerBoot,compactParcelFloor+"\n"+ownerBoot);
const offlineReconcile=await Bun.file(new URL("./client/offline-reconcile.js",import.meta.url)).text();
new Function(offlineReconcile);
const desktopWorkspace=await Bun.file(new URL("./client/desktop-workspace.js",import.meta.url)).text();
new Function(desktopWorkspace);
html=html.replace(ownerBoot,()=>offlineReconcile+"\n"+desktopWorkspace+"\n"+ownerBoot);
if(Bun.env.PRITAM_BRIDGE_SECRET){
 const websiteOrdersClient=await Bun.file(new URL("./client/website-orders.js",import.meta.url)).text();
 const websiteSettingsClient=await Bun.file(new URL("./client/website-settings.js",import.meta.url)).text();
 new Function(websiteSettingsClient);
 new Function(websiteOrdersClient);
 html=html.replace(ownerBoot,()=>websiteSettingsClient+"\n"+websiteOrdersClient+"\n"+ownerBoot);
}
if(Bun.env.TABLEWISE_REQUIRE_LOGIN==="true"){
 const loginClient=await Bun.file(new URL("./client/required-login.js",import.meta.url)).text();
 new Function(loginClient);
 html=html.replace(ownerBoot,()=>loginClient+"\n"+ownerBoot);
}
const desktopAssets=new Map([
 ["/desktop-worker.js","text/javascript; charset=utf-8"],
 ["/desktop-manifest.json","application/manifest+json"],
 ["/desktop-icon-192.png","image/png"],
 ["/desktop-icon-512.png","image/png"],
]);
// Scope dark styles to the selected theme, including styles injected at runtime.
html=html.replace("</head>",'<style id="tablewise-dark-theme">'+darkThemeCSS+'</style></head>');
html=html.replace("/*__AI_CHAT_JS__*/",()=>aiLiveDataJS+"\n"+aiChatJS)
 .replace("</head>",()=>`<style>${aiChatCSS}</style><style id="tablewise-workspace">${workspaceCSS}</style></head>`);
const clientScript=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
if(!clientScript)throw Error("Compiled client code missing");
new Function(clientScript);

import { SQL } from "bun";
import {createHash,createHmac,randomBytes,timingSafeEqual,scryptSync} from "node:crypto";
const db=new SQL(Bun.env.DATABASE_URL,{max:4});
const websiteSync=createWebsiteSync(db);
const websiteSyncTimer=setInterval(()=>websiteSync.cycle().catch(()=>console.error('Website synchronization retry pending')),15000);
websiteSyncTimer.unref?.();
const secret=Bun.env.DEMO_SESSION_SECRET,user=Bun.env.DEMO_USERNAME,hash=Bun.env.DEMO_PASSWORD_SCRYPT;
if(!secret||!user||!hash)throw Error("Login configuration missing");
const [salt,digest]=hash.split(":");
function checkLogin(u,p){if(typeof u!=="string"||typeof p!=="string"||p.length>128)return false;const d=scryptSync(p,Buffer.from(salt,"hex"),32).toString("hex");return same(u,user)&&same(d,digest);}
let init;
function ready(){if(!init)init=db.unsafe("CREATE TABLE IF NOT EXISTS demo_snapshots(account_key text PRIMARY KEY,version bigint NOT NULL,payload jsonb NOT NULL,updated_at timestamptz DEFAULT now())").catch(e=>{init=null;throw e});return init;}
let photoInit;
function photosReady(){
 if(!photoInit)photoInit=(async()=>{
  await db.unsafe("CREATE TABLE IF NOT EXISTS demo_employee_photos(account_key text NOT NULL,employee_id text NOT NULL,photo text NOT NULL DEFAULT '',updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(account_key,employee_id))");
  await db.unsafe("ALTER TABLE demo_employee_photos ADD COLUMN IF NOT EXISTS restaurant_id text");
 })().catch(e=>{photoInit=null;throw e});
 return photoInit;
}
const cookie="tw_demo_session";
function sign(v){return createHmac("sha256",secret).update(v).digest("hex");}
function same(a,b){let x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
let staffInit;
function staffReady(){
 if(!staffInit)staffInit=(async()=>{
  await db.unsafe("CREATE TABLE IF NOT EXISTS demo_staff (username text PRIMARY KEY, role text NOT NULL CHECK(role IN ('manager','cashier')), password_hash text NOT NULL, active boolean NOT NULL DEFAULT true)");
  await db.unsafe("CREATE TABLE IF NOT EXISTS demo_staff_audit (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), actor text NOT NULL, role text NOT NULL, restaurant_id text NOT NULL, action text NOT NULL, detail jsonb NOT NULL)");
  await db.unsafe("CREATE TABLE IF NOT EXISTS demo_save_requests (actor text NOT NULL, request_id text NOT NULL, digest text NOT NULL, version bigint NOT NULL, PRIMARY KEY(actor,request_id))");
 })().catch(error=>{staffInit=null;throw error;});
 return staffInit;
}
// The shared restaurant workspace is intentionally accessible without sign-in.
// Anonymous visitors receive MANAGER access for regular restaurant workflows, never
// OWNER access. Existing signed owner sessions and PIN-protected reset controls stay intact.
function sharedWorkspaceIdentity():StaffIdentity{
 return {username:"shared-workspace",role:"manager"};
}
async function auth(req, strict=false):Promise<StaffIdentity|null>{
 if(Bun.env.TABLEWISE_REQUIRE_LOGIN==="true")strict=true;
 const token=(req.headers.get("cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(cookie+"="))?.slice(cookie.length+1)||"";
 if(!token)return (strict?null:sharedWorkspaceIdentity());
 const fields=token.split("."),exp=fields[0],sig=fields.at(-1);
 if(!/^\d{13}$/.test(exp)||Number(exp)<=Date.now()||!sig||!same(sig,sign(fields.slice(0,-1).join("."))))return (strict?null:sharedWorkspaceIdentity());
 if(fields.length===2)return {username:user,role:"owner"}; // Existing signed owner sessions.
 if(fields.length!==4)return (strict?null:sharedWorkspaceIdentity());
 const [,username,role]=fields;
 if(role==="owner")return username===user?{username,role}:(strict?null:sharedWorkspaceIdentity());
 if(role!=="cashier"&&role!=="manager")return (strict?null:sharedWorkspaceIdentity());
 await staffReady();
 const accounts=await db.unsafe("SELECT role FROM demo_staff WHERE username=$1 AND active",[username]);
 return accounts[0]?.role===role?{username,role}:(strict?null:sharedWorkspaceIdentity());
}
async function loginIdentity(username, password):Promise<StaffIdentity|null>{
 if(typeof username!=="string"||typeof password!=="string"||password.length>128)return null;
 if(checkLogin(username,password))return {username:user,role:"owner"};
 if(!/^[a-z0-9_-]{3,40}$/.test(username))return null;
 await staffReady();
 const [account]=await db.unsafe("SELECT role,password_hash FROM demo_staff WHERE username=$1 AND active",[username]);
 if(!account)return null;
 const [accountSalt,accountHash]=account.password_hash.split(":");
 return same(scryptSync(password,Buffer.from(accountSalt,"hex"),32).toString("hex"),accountHash)
  ?{username,role:account.role}:null;
}
function origin(req){try{return new URL(req.headers.get("origin")||"").host===(req.headers.get("host")||new URL(req.url).host)}catch{return false;}}
function res(body,status=200,extra={}){return new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store",...extra}})}

/* Time-driven automatic close of configured business days.
   Uses optimistic version-checked snapshot updates to protect concurrent edits. */
async function runAutomaticDayEnd() {
  await ready();
  for (let attempt=0;attempt<5;attempt++) {
    const rows=await db.unsafe("SELECT version,payload::text AS payload FROM demo_snapshots WHERE account_key='owner'");
    if (!rows.length) return;
    const current=rows[0],state=parseRestaurantSnapshot(current.payload);
    const renamed=normalizeRestaurantNames(state);
    const nameCodesAdded=normalizeMenuNameCodes(state);
    const extraTableAdded=ensureExtraTable200(state);
    const due=closeDueBusinessDays(state,new Date());
    if (!due.length&&!renamed&&!nameCodesAdded&&!extraTableAdded) return;
    const saved=await db.unsafe(
      "UPDATE demo_snapshots SET payload=$1::jsonb,version=version+1,updated_at=now() WHERE account_key='owner' AND version=$2 RETURNING version",
      [JSON.stringify(state),Number(current.version)]
    );
    if (saved.length) {
      if(due.length)console.log("Auto business day ended for "+due.join(", "));
      if(renamed)console.log("Normalized legacy restaurant name to Pritam Fast Food.");
      if(nameCodesAdded)console.log("Backfilled menu name codes in shared snapshot.");
      if(extraTableAdded)console.log("Created GST-free Extra table 200 in active outlets.");
      return;
    }
  }
  throw Error("Automatic day-end postponed due to concurrent updates.");
}
const automaticDayEndTimer=setInterval(() => {
  runAutomaticDayEnd().catch(err => console.error("Auto day-end retry pending:",err.message));
},30000);
automaticDayEndTimer.unref?.();
runAutomaticDayEnd().catch(err => console.error("Auto day-end startup:",err.message));
(async()=>{try{await ready();const result=await importPritamMenu(db);console.info("Pritam photographed menu import:",JSON.stringify(result));}catch(err){console.error("Pritam photographed menu import failed:",err?.message||String(err));}})();

const ownerReset=createOwnerResetController({db,ready,photosReady,checkOwnerPassword:p=>checkLogin(user,p)});
// Verify deletion using a real PostgreSQL transaction containing two fake
// restaurants. The transaction is always rolled back, leaving owner data intact.
// Also report ONLY the JSON field types of the owner's snapshot to diagnose
// unexpected storage shapes without exposing saved restaurant contents.
(async()=>{
 try{
  await ownerReset.status();
  const schema=await db.unsafe(
   "SELECT jsonb_typeof(payload) AS root_type, jsonb_typeof(payload->'restaurants') AS restaurant_type, jsonb_typeof(payload->'menus') AS menu_type, jsonb_typeof(payload->'bills') AS bills_type FROM demo_snapshots WHERE account_key='owner'"
  );
  if(schema.length)console.info("Owner restaurant snapshot field types:",JSON.stringify(schema[0]));
  const smoke=await runRestaurantDeletionSmoke(db);
  console.info("Fake restaurant add/delete PostgreSQL smoke:",JSON.stringify(smoke));
 }catch(err){
  console.error("Fake restaurant deletion smoke failed (owner data untouched):",err?.message||String(err));
 }
})();

const failures=new Map();
Bun.serve({port:Number(Bun.env.PORT||3000),async fetch(req,server){
 const path=new URL(req.url).pathname;
 if(req.method==="GET"&&desktopAssets.has(path)){
  return new Response(Bun.file(new URL("./client"+path,import.meta.url)),{
   headers:{"content-type":desktopAssets.get(path),"cache-control":"no-cache","x-content-type-options":"nosniff"},
  });
 }
 if(path==="/health"){try{await ready();await staffReady();await db.unsafe("SELECT 1 FROM demo_staff LIMIT 1");return res({ok:true,database:true});}catch(e){console.error("Health DB",e.message);return res({ok:false,database:false},503)}}
 if(path==="/"&&req.method==="GET")return new Response(html,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY","content-security-policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; worker-src 'self'; manifest-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"}});
 if(!path.startsWith("/api/"))return res({error:"Not found"},404);

 if(path==="/api/login"&&req.method==="POST"){
  if(!origin(req))return res({error:"Origin rejected"},403);
  const ip=req.headers.get("x-real-ip")||"shared",f=failures.get(ip)||{n:0,t:Date.now()};
  if(Date.now()-f.t>900000){f.n=0;f.t=Date.now()}
  if(f.n>=8)return res({error:"Too many attempts. Try later."},429);
  let b;try{b=await req.json()}catch{return res({error:"Invalid JSON"},400)}
  let actor;
  try{actor=await loginIdentity(b?.username,b?.password);}catch(error){return res({error:"Sign-in unavailable"},503);}
  if(!actor){f.n++;failures.set(ip,f);return res({error:"Incorrect username or password"},401);}
  failures.delete(ip);
  const exp=String(Date.now()+604800000);
  const claims=actor.role==="owner"?exp:[exp,actor.username,actor.role].join(".");
  return res({authenticated:true,...actor},200,{"set-cookie":cookie+"="+claims+"."+sign(claims)+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800"});
 }
 let actor:StaffIdentity|null;
 try{actor=await auth(req);}catch(error){return res({error:"Session unavailable"},503);}
 if(path==="/api/session"&&req.method==="GET")return actor?res({authenticated:true,...actor}):res({authenticated:false},401);
 if(!actor)return res({error:"Authentication required"},401);
 if(path==="/api/website-orders"||path==="/api/website-orders/status"||path==="/api/website-orders/catalog"||path==="/api/website-orders/config"||path==="/api/website-orders/import"){
  const signed=await auth(req,true);
  if(!signed||!["owner","manager"].includes(signed.role))return res({error:"Sign in with an owner or manager account"},401);
  try{
   if(path==="/api/website-orders"&&req.method==="GET"){
    const pos_id=new URL(req.url).searchParams.get("outlet");
    if(!pos_id||!/^[-A-Za-z0-9_]{1,90}$/.test(pos_id))return res({error:"Invalid outlet"},422);
    if(!await websiteSync.canAccess(pos_id,signed.username,signed.role))return res({error:"This outlet is not assigned to your staff account"},403);
    const connection=await websiteSync.configuration(pos_id);
    return res({orders:connection?await websiteSync.orders(pos_id):[],connection,linked:connection?[pos_id]:await websiteSync.linkedOutlets(signed.username,signed.role)});
   }
   if(path==="/api/website-orders/config"&&req.method==="GET"){
    if(signed.role!=="owner")return res({error:"Owner required"},403);
    const pos_id=new URL(req.url).searchParams.get("outlet");
    if(!pos_id||!/^[-A-Za-z0-9_]{1,90}$/.test(pos_id))return res({error:"Invalid outlet"},422);
    return res({...(await websiteBridge('outlets',{}) as any),connection:await websiteSync.configuration(pos_id)});
   }
   if(req.method!=="POST")return res({error:"Method not allowed"},405);
   if(!origin(req))return res({error:"Origin rejected"},403);
   const raw=await req.text();if(raw.length>65536)return res({error:"Request too large"},413);
   let input;try{input=JSON.parse(raw)}catch{return res({error:"Invalid JSON"},400);}
   const pos_id=input?.outlet;
   if(typeof pos_id!=="string"||!/^[-A-Za-z0-9_]{1,90}$/.test(pos_id))return res({error:"Invalid outlet"},422);
   if(!await websiteSync.canAccess(pos_id,signed.username,signed.role))return res({error:"This outlet is not assigned to your staff account"},403);
   if(path==="/api/website-orders/import"){
    if(signed.role!=="owner")return res({error:"Owner required"},403);
    if(typeof input.website_outlet_id!=='string'||!/^[-A-Za-z0-9_]{1,90}$/.test(input.website_outlet_id))return res({error:"Select the matching website outlet"},422);
    await ready();await staffReady();
    return res(await websiteSync.importMenu(pos_id,input.website_outlet_id));
   }
   if(path==="/api/website-orders/config"){
    if(signed.role!=="owner")return res({error:"Owner required"},403);
    if(typeof input.website_outlet_id!=="string"||!/^[-A-Za-z0-9_]{1,90}$/.test(input.website_outlet_id)||typeof input.price_section!=="string"||input.price_section.length>90)return res({error:"Invalid website mapping"},422);
    const settings=validateWebsiteSettings(input.settings);
    await ready();
    const [row]=await db.unsafe("SELECT payload FROM demo_snapshots WHERE account_key='owner'");
    if(!row)return res({error:"Save your Tablewise workspace first"},409);
    if(input.sync_catalog!==undefined&&typeof input.sync_catalog!=='boolean')return res({error:"Invalid catalog synchronization setting"},422);
    if(input.sync_catalog===true)projectWebsiteCatalog(row.payload,pos_id,settings,input.price_section);
    else if(!parseRestaurantSnapshot(row.payload).restaurants.some(r=>r.id===pos_id))return res({error:"Saved Tablewise restaurant not found"},404);
    if(!Array.isArray(input.managers)||input.managers.length>100||input.managers.some(u=>typeof u!=='string'||!/^[a-z0-9_-]{3,40}$/.test(u)))return res({error:"Invalid manager assignments"},422);
    await staffReady();
    await websiteSync.link(pos_id,input.website_outlet_id,settings,input.price_section,input.managers,input.sync_catalog===true);
    await websiteSync.cycle();
    return res({ok:true,connection:await websiteSync.configuration(pos_id)});
   }
   if(path==="/api/website-orders/catalog"){
    if(signed.role!=="owner")return res({error:"Owner required"},403);
    await ready();
    const [row]=await db.unsafe("SELECT version,payload::text AS payload FROM demo_snapshots WHERE account_key='owner'");
    if(!row)return res({error:"No saved catalog"},409);
    const snapshot=parseRestaurantSnapshot(row.payload),outlet=snapshot.restaurants.find(r=>r.id===pos_id);
    if(!outlet)return res({error:"Outlet not found"},404);
    await websiteSync.cycle();
    const connection=await websiteSync.configuration(pos_id);
    if(!connection)return res({error:"Link this Tablewise restaurant to its website outlet first"},409);
    if(connection.last_error)return res({error:connection.last_error},409);
    return res({ok:true});
   }
   if(typeof input.id!=="string"||!/^[a-f0-9-]{36}$/i.test(input.id)||!["accepted","rejected","preparing","ready","out_for_delivery","collected","delivered","cancelled"].includes(input.status)||!Number.isInteger(input.prep)||input.prep<5||input.prep>180)return res({error:"Invalid order update"},422);
   return res(await websiteSync.command(pos_id,{pos_id,id:input.id,status:input.status,prep:input.prep}));
  }catch(error){return res({error:error.message||"Website integration unavailable or order changed. Refresh and retry."},error.status||503);}
 }
 const ownerOnly=(path.startsWith("/api/owner/")&&path!=="/api/owner/status")||path==="/api/restaurants/delete"||path==="/api/staff/accounts";
 const cashierAllowed=path==="/api/state"||path==="/api/logout";
 if((ownerOnly&&actor.role!=="owner")||(actor.role==="cashier"&&!cashierAllowed))return res({error:"This action requires a higher staff role"},403);
 if(path==="/api/staff/accounts"){
  try{
   await staffReady();
   if(req.method==="GET")return res({accounts:await db.unsafe("SELECT username,role,active FROM demo_staff ORDER BY username")});
   if(req.method!=="POST")return res({error:"Method not allowed"},405);
   if(!origin(req))return res({error:"Origin rejected"},403);
   const raw=await req.text();if(raw.length>2000)return res({error:"Request too large"},413);
   let input;try{input=JSON.parse(raw)}catch{return res({error:"Invalid JSON"},400);}
   const username=input?.username;
   if(typeof username!=="string"||!/^[a-z0-9_-]{3,40}$/.test(username)||username===user.toLowerCase())return res({error:"Use a unique lowercase username (3–40 letters, numbers, - or _)"},422);
   if(input.active===false){
    await db.unsafe("UPDATE demo_staff SET active=false WHERE username=$1",[username]);
    return res({ok:true});
   }
   if(!["cashier","manager"].includes(input.role)||typeof input.password!=="string"||input.password.length<12||input.password.length>128)return res({error:"Select a role and enter a password of 12–128 characters"},422);
   const accountSalt=randomBytes(16),passwordHash=accountSalt.toString("hex")+":"+scryptSync(input.password,accountSalt,32).toString("hex");
   const saved=await db.unsafe("INSERT INTO demo_staff(username,role,password_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING username",[username,input.role,passwordHash]);
   return saved.length?res({ok:true},201):res({error:"That username already exists"},409);
  }catch(error){return res({error:"Could not update staff accounts"},503);}
 }
 if(path==="/api/staff/audit"&&req.method==="GET"){
  try{
   await staffReady();
   return res({events:await db.unsafe("SELECT at,actor,role,restaurant_id,action,detail FROM demo_staff_audit ORDER BY id DESC LIMIT 200")});
  }catch(error){return res({error:"Audit history unavailable"},503);}
 }
 if(path==="/api/ai/chat"&&req.method==="POST"){
  const requestOrigin=req.headers.get("origin");
  const sameOriginFetch=(!requestOrigin||requestOrigin==="null")&&req.headers.get("sec-fetch-site")==="same-origin";
  if(!origin(req)&&!sameOriginFetch)return res({error:"Origin rejected"},403);
  server.timeout(req,25);
  const result=await answerAppQuestion(req,Bun.env.GEMINI_API_KEY?.trim());
  return res(result.body,result.status);
 }
 if(path==="/api/logout"&&req.method==="POST"){if(!origin(req))return res({error:"Origin rejected"},403);return res({ok:true},200,{"set-cookie":cookie+"=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"});}
 if(path==="/api/owner/status"&&req.method==="GET"){
  try{return res(await ownerReset.status());}
  catch(err){console.error("Owner status:",err.message);return res({error:"Could not load owner security status"},503)}
 }
 if((path==="/api/owner/pin"||path==="/api/owner/reset"||path==="/api/restaurants/delete")&&req.method==="POST"){
  if(!origin(req))return res({error:"Origin rejected"},403);
  const raw=await req.text();if(raw.length>2000)return res({error:"Request too large"},413);
  let body;try{body=JSON.parse(raw)}catch{return res({error:"Invalid JSON"},400)}
  try{
   const result=path==="/api/owner/pin"?await ownerReset.setPin(body):
    path==="/api/owner/reset"?await ownerReset.resetEverything(body):await ownerReset.deleteRestaurant(body);
   return res(result);
  }catch(err){console.error("Protected owner action:",err.status||500,err.message);return res({error:err.status?err.message:"Unable to complete this database operation. The transaction was cancelled; no records were deleted. Refresh and try again."},err.status||503);}
 }
 if(path==="/api/payroll/photos"&&req.method==="GET"){
  try{
   await photosReady();
   const rows=await db.unsafe("SELECT employee_id AS \"employeeId\",photo,restaurant_id AS \"restaurantId\" FROM demo_employee_photos WHERE account_key='owner' ORDER BY updated_at DESC LIMIT 300");
   return res({photos:rows});
  }catch(err){console.error("Payroll photo read:",err.message);return res({error:"Employee photos unavailable"},503);}
 }
 if(path==="/api/payroll/photo"&&req.method==="PUT"){
  if(!origin(req))return res({error:"Origin rejected"},403);
  const raw=await req.text();
  if(raw.length>190000)return res({error:"Employee photo too large"},413);
  let body;try{body=JSON.parse(raw)}catch{return res({error:"Invalid JSON"},400)}
  const employeeId=body?.employeeId,photo=body?.photo,restaurantId=body?.restaurantId??null;
  if(typeof employeeId!=="string"||!/^[a-zA-Z0-9_-]{1,90}$/.test(employeeId)||
     (restaurantId!==null&&(typeof restaurantId!=="string"||!/^[a-zA-Z0-9_-]{1,90}$/.test(restaurantId)))||
     typeof photo!=="string"||(photo!==""&&(
      photo.length>180000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))))
    return res({error:"Invalid employee photo"},422);
  try{
   await photosReady();
   if(restaurantId){
    const security=await ownerReset.status();
    if(security.deletedRestaurants.some(r=>r.id===restaurantId))return res({error:"This restaurant was permanently deleted"},410);
   }
   await db.unsafe("INSERT INTO demo_employee_photos(account_key,employee_id,photo,restaurant_id,updated_at) VALUES('owner',$1,$2,$3,now()) ON CONFLICT(account_key,employee_id) DO UPDATE SET photo=excluded.photo,restaurant_id=COALESCE(excluded.restaurant_id,demo_employee_photos.restaurant_id),updated_at=now()",[employeeId,photo,restaurantId]);
   return res({ok:true});
  }catch(err){console.error("Payroll photo save:",err.message);return res({error:"Could not store employee photo"},503);}
 }
 if(path==="/api/state"&&req.method==="GET"){
  try{
   await ready();
   const since=new URL(req.url).searchParams.get("since");
   if(since!==null&&/^\d+$/.test(since)){
    const [latest]=await db.unsafe("SELECT version FROM demo_snapshots WHERE account_key='owner'");
    if(latest&&Number(since)===Number(latest.version))return res({version:Number(latest.version),unchanged:true});
   }
   await runAutomaticDayEnd();
   const rows=await db.unsafe("SELECT version,payload::text AS payload FROM demo_snapshots WHERE account_key='owner'");
   const security=await ownerReset.status();
   return res({...rows.length?{version:Number(rows[0].version),state:stateForStaff(parseRestaurantSnapshot(rows[0].payload),actor.role)}:{version:0,state:null},resetGeneration:security.resetGeneration,deletedRestaurants:security.deletedRestaurants});
  }catch(e){console.error("read",e.message);return res({error:"Database unavailable"},503);}
 }
 if(path==="/api/state"&&req.method==="PUT"){
  if(!origin(req))return res({error:"Origin rejected"},403);
  const text=await req.text();if(text.length>2500000)return res({error:"Payload too large"},413);
  let b;try{b=JSON.parse(text)}catch{return res({error:"Invalid JSON"},400)}
  let v=b?.version,state=b?.state;
  if(!Number.isSafeInteger(v)||v<0||state?.schema!==1||!Array.isArray(state.restaurants)||(state.restaurants.length<1||state.restaurants.length>50||!state.restaurants.some(r=>r&&r.active!==false))||!Array.isArray(state.bills)||!Array.isArray(state.employees)||!Array.isArray(state.closings)||!state.menus||!Number.isSafeInteger(state.seq))return res({error:"Invalid demo schema"},422);
  normalizeRestaurantNames(state);
  normalizeMenuNameCodes(state);
  try{const status=await ownerReset.status();
   if(status.deletedRestaurants.some(item=>state.restaurants.some(r=>r.id===item.id)))return res({error:"Backup contains a permanently deleted restaurant. It cannot be restored.",code:"RESTAURANT_DELETED"},410);
   const requestId=b.requestId;
   if(requestId!==undefined&&(typeof requestId!=="string"||!/^[a-f0-9-]{36}$/.test(requestId)))return res({error:"Invalid request identifier"},422);
   const checkoutId=b.checkoutId;
   if(checkoutId!==undefined&&(typeof checkoutId!=="string"||!/^[a-z0-9-]{1,65}$/i.test(checkoutId)))return res({error:"Invalid checkout identifier"},422);
   const digest=requestId?createHash("sha256").update(text).digest("hex"):"";
   await ready();await staffReady();await runAutomaticDayEnd();
   return await db.begin(async tx=>{
    // One lock per workspace keeps idempotency, bill validation, and audit with the snapshot write.
    await tx.unsafe("SELECT pg_advisory_xact_lock(741621901)");
    const [current]=await tx.unsafe("SELECT version,payload::text AS payload FROM demo_snapshots WHERE account_key='owner' FOR UPDATE");
    const version=Number(current?.version||0);
    const before=current?parseRestaurantSnapshot(current.payload):null;
    if(b.resetGeneration!==undefined){
     const [security]=await tx.unsafe("SELECT reset_generation FROM demo_owner_security WHERE account_key='owner'");
     if(b.resetGeneration!==Number(security?.reset_generation||0))return res({error:"The workspace was reset. This register's copy was retained.",code:"WORKSPACE_RESET"},409);
    }
    if(requestId){
     const [saved]=await tx.unsafe("SELECT digest,version FROM demo_save_requests WHERE actor=$1 AND request_id=$2",[actor.username,requestId]);
     if(saved){
      if(saved.digest!==digest)return res({error:"Save identifier already used for different data"},422);
      if(checkoutId&&!before?.bills.some(bill=>bill.id===checkoutId&&bill.status==="paid")){
       return res({error:"This invoice no longer exists as a completed bill. Refresh the register.",code:"ORDER_CHANGED"},409);
      }
      return res({ok:true,version:Number(saved.version),replayed:true});
     }
    }
    if(v!==version)return res({error:"Concurrent update detected. Reload cloud data.",code:"VERSION_CONFLICT"},409);
    if(actor.role==="manager"&&(!before||!preservesManagerHistory(before,state))){
     return res({error:"Only the owner can replace restaurant or billing history."},403);
    }
    const offline=b.offline===true;
    if(offline&&before){
     const allowed=stateForStaff(before,"cashier");
     for(const key of ["orders","bills","openDays","invoiceCounters","seq"])allowed[key]=state[key];
     state=allowed;
    }
    if(actor.role==="cashier"||offline){
     state=before&&cashierUpdate(before,state,offline);
     if(!state)return res({error:"This change requires a manager"},403);
    }
    if(!validateCheckout(before,state,offline))return res({error:"This order was already completed or is no longer open.",code:"ORDER_CHANGED"},409);
    if(current)await tx.unsafe("UPDATE demo_snapshots SET payload=$1::jsonb,version=$2,updated_at=now() WHERE account_key='owner'",[JSON.stringify(state),v+1]);
    else await tx.unsafe("INSERT INTO demo_snapshots(account_key,version,payload) VALUES('owner',1,$1::jsonb)",[JSON.stringify(state)]);
    const events=staffEvents(before,state).map(({restaurantId,action,detail})=>({restaurant_id:restaurantId,action,detail}));
    if(events.length)await tx.unsafe(
     "INSERT INTO demo_staff_audit(actor,role,restaurant_id,action,detail) SELECT $1,$2,event.restaurant_id,event.action,event.detail FROM jsonb_to_recordset($3::text::jsonb) AS event(restaurant_id text,action text,detail jsonb)",
     [actor.username,actor.role,JSON.stringify(events)]);
    if(requestId)await tx.unsafe("INSERT INTO demo_save_requests(actor,request_id,digest,version) VALUES($1,$2,$3,$4)",[actor.username,requestId,digest,v+1]);
    return res({ok:true,version:v+1});
   });

  }catch(e){console.error("write",e.message);return res({error:"Database save failed"},503)}
 }
 return res({error:"Not found"},404);
}});

// TEST_SOURCE_MARKER_228
// TW_SAFE_DEPLOY_TEST_1122

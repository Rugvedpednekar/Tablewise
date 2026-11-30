/* Internal menu abbreviations: persisted in menu data and visible only in menu management/billing. */
(function(){
"use strict";
function generateNameCode(name){
 if(typeof name!=="string")return "";
 return name.trim().split(/\s+/u).filter(Boolean).map(function(word){
  var found=word.match(/[\p{L}\p{N}]/u);
  return found?found[0].toUpperCase():"";
 }).join("").slice(0,30);
}
window.twGenerateNameCode=generateNameCode;
function updateMenuCodes(){
 var changed=false;
 Object.keys(data.menus||{}).forEach(function(restaurantId){
  (data.menus[restaurantId]||[]).forEach(function(item){
   if(!item||typeof item!=="object")return;
   var nameCode=generateNameCode(item.name);
   if(item.nameCode!==nameCode){item.nameCode=nameCode;changed=true;}
  });
 });
 return changed;
}
// Keep newly entered / renamed / Excel-imported items consistent before sync.
var previousSaveTheData=saveTheData;
saveTheData=function(){
 updateMenuCodes();
 return previousSaveTheData.apply(this,arguments);
};
function addNameCodeColumn(){
 if(tab!=="menu")return;
 var root=document.getElementById("content");if(!root)return;
 var scope=root.querySelector(".mm")||root;
 var items=(data.menus&&data.menus[selected])||[];
 // Only modify menu item tables. Do not add columns to import previews,
 // pricing matrices, category tables, or downloadable/exported spreadsheets.
 Array.from(scope.querySelectorAll("table")).forEach(function(table){
  if(table.closest(".mm-import-review, .mx-import-review, [data-import-review]"))return;
  var head=table.querySelector("thead tr")||table.querySelector("tr");
  if(!head)return;
  var headers=Array.from(head.children||[]);
  var titles=headers.map(function(el){return (el.textContent||"").trim().toLowerCase();});
  if(titles.includes("name code"))return;
  var nameIndex=titles.findIndex(function(s){return /^(item\s*name|name|menu\s*item|item)$/.test(s);});
  var codeIndex=titles.findIndex(function(s){return /^(item\s*code|code)$/.test(s);});
  if(nameIndex<0||codeIndex<0)return;
  var rows=Array.from(table.querySelectorAll("tbody tr"));
  if(!rows.length)return;
  var lookups=rows.map(function(row){
   var cells=Array.from(row.children||[]);
   var displayedName=(cells[nameIndex]?.textContent||"").trim();
   var displayedCode=(cells[codeIndex]?.textContent||"").trim();
   var id=row.dataset?.id||row.dataset?.itemId||row.querySelector("[data-id]")?.getAttribute("data-id");
   return items.find(function(item){return id&&String(item.id)===String(id);})||
    items.find(function(item){
     return String(item.name||"").trim()===displayedName &&
      String(item.code||"").trim()===displayedCode;
    })||null;
  });
  if(lookups.every(function(item){return !item;}))return;
  var idx=codeIndex+1;
  var th=document.createElement("th");
  th.className="tw-menu-name-code-head";
  th.textContent="Name Code";
  head.insertBefore(th,head.children[idx]||null);
  rows.forEach(function(row,i){
   var cell=document.createElement("td");
   cell.className="tw-menu-name-code-cell";
   cell.textContent=lookups[i]?generateNameCode(lookups[i].name):"";
   row.insertBefore(cell,row.children[idx]||null);
  });
 });
}
var style=document.createElement("style");
style.id="tw-menu-name-code-style";
style.textContent=
 ".tw-menu-name-code-head{white-space:nowrap;min-width:75px}"+
 ".tw-menu-name-code-cell{font-weight:750;letter-spacing:.04em;color:#72dab4;white-space:nowrap}";
document.head.appendChild(style);
var previousDraw=draw;
draw=function(){
 updateMenuCodes();
 var result=previousDraw.apply(this,arguments);
 addNameCodeColumn();return result;
};
updateMenuCodes();
addNameCodeColumn();
})();
/* Offline profiles are device opt-ins. Only the public shell is cached by the worker. */
var twDesktopProfileKey="tablewise-desktop-profile-v1";
var twDesktopTerminalKey="tablewise-desktop-terminal-v1";
var twDesktopInstallPrompt=null;
var twDesktopWorkerReady=false;
window.addEventListener("beforeinstallprompt",function(event){
 event.preventDefault();twDesktopInstallPrompt=event;
});

function twReadLocal(key){
 try{return JSON.parse(localStorage.getItem(key));}catch(error){return null;}
}
function twOfflineProfile(){
 var profile=twReadLocal(twDesktopProfileKey);
 return profile&&profile.until>Date.now()?profile:null;
}
function twOwnOfflineProfile(){
 var profile=twOfflineProfile();
 return profile&&profile.username===staffUsername&&profile.role===staffRole;
}
function twRenewOfflineProfile(){
 var profile=twReadLocal(twDesktopProfileKey);
 if(!profile||profile.username!==staffUsername||profile.role!==staffRole||profile.until>Date.now()+82800000)return;
 try{localStorage.setItem(twDesktopProfileKey,JSON.stringify({...profile,until:Date.now()+86400000}));}catch(error){}
}
function twCheckoutNumber(){
 var terminal=localStorage.getItem(twDesktopTerminalKey);
 if(!terminal){terminal=crypto.randomUUID().replaceAll("-","");localStorage.setItem(twDesktopTerminalKey,terminal);}
 return "OFF-"+terminal.slice(0,10).toUpperCase()+"-"+crypto.randomUUID().slice(0,8).toUpperCase();
}
function twDesktopView(){
 if(cashierOnly()&&!staffUsername)return "";
 var enabled=!!twOwnOfflineProfile();
 return '<section class="panel" style="margin-top:18px"><h2 class="panel-title">Desktop app</h2>'+
 '<p>Install Tablewise to open it in its own window. Enable offline billing on this register while signed in online.</p>'+
 '<div class="form-row"><button class="btn" data-desktop="install">Install Tablewise</button>'+
 '<button class="btn '+(enabled?'':'primary')+'" data-desktop="'+(enabled?'disable':'enable')+'">'+(enabled?'Disable offline billing':'Enable offline billing')+'</button></div>'+
 '<p class="sub">'+(enabled?'Offline access is available on this register for 24 hours after its last verified online session.':'Use offline billing only on a register your staff controls.')+'</p></section>';
}
document.addEventListener("click",async function(event){
 var action=event.target.closest("button[data-desktop]")?.dataset.desktop;
 if(!action)return;
 if(action==="install"){
  if(!twDesktopInstallPrompt){showToast("In Chrome or Edge, use Install Tablewise from the address bar or browser menu.");return;}
  await twDesktopInstallPrompt.prompt();twDesktopInstallPrompt=null;return;
 }
 if(cloudOffline||cloudBusy||cloudPending||cloudInFlight){showToast("Finish syncing before changing offline access.");return;}
 if(action==="disable"){
  localStorage.removeItem(twDesktopProfileKey);draw();return;
 }
 if(!twDesktopWorkerReady||!staffUsername){showToast("Connect and sign in online to prepare this register.");return;}
 try{
  var session=await cloudReq("/api/session");
  if(!session.ok||session.body.username!==staffUsername)throw Error("Sign in again to enable offline billing.");
  localStorage.setItem(twDesktopProfileKey,JSON.stringify({username:staffUsername,role:staffRole,until:Date.now()+86400000}));
  twCheckoutNumber();
  if(!twStoreWorkspace(false))throw Error("Could not save the register's offline copy.");
  draw();showToast("Offline billing is ready on this register.");
 }catch(error){localStorage.removeItem(twDesktopProfileKey);showToast(error.message);}
});
if("serviceWorker" in navigator){
 navigator.serviceWorker.register("/desktop-worker.js").then(function(){return navigator.serviceWorker.ready;})
 .then(function(){twDesktopWorkerReady=true;}).catch(function(){});
}

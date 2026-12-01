(function(){
 const gate=document.getElementById("cloudGate"),box=gate.querySelector(".cloud-box");
 box.replaceChildren();
 const h=document.createElement("h2");h.textContent="Tablewise · Staff sign in";box.append(h);
 const msg=document.createElement("p");msg.id="cloudMessage";box.append(msg);
 const form=document.createElement("form");form.autocomplete="on";
 const u=document.createElement("input");u.className="input";u.name="username";u.autocomplete="username";u.placeholder="Username";u.setAttribute("aria-label","Username");u.required=true;
 const p=document.createElement("input");p.className="input";p.type="password";p.name="password";p.autocomplete="current-password";p.placeholder="Password";p.setAttribute("aria-label","Password");p.required=true;
 const b=document.createElement("button");b.className="btn primary";b.type="submit";b.textContent="Sign in";
 form.append(u,p,b);box.append(form);form.hidden=true;
 cloudStart=async function(){
  cloudReady=false;form.hidden=true;cloudGate("Checking staff session…");
  try{const r=await cloudReq("/api/session",{signal:AbortSignal.timeout(10000)});
   if(r.ok){applyStaffSession(r.body);await cloudLoad();return;}
   if(r.status===401){twRevokeOfflineAccess();cloudGate("Sign in to access your restaurant.");form.hidden=false;return;}
   cloudGate("Service unavailable. Refresh to retry.");
  }catch(err){cloudGate("Service unavailable. Refresh to retry.");}
 };
 form.addEventListener("submit",async function(ev){
  ev.preventDefault();b.disabled=true;
  try{const r=await cloudReq("/api/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:u.value.trim(),password:p.value})});
   p.value="";if(!r.ok){cloudGate(r.body.error||"Sign in failed");return;}await cloudStart();
  }catch(err){cloudGate("Sign in unavailable. Try again.");}finally{b.disabled=false;}
 });
})();
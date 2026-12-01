// Server-side only: never send bridge secret to the browser.
export async function websiteBridge(action:string,payload:unknown){
 const url=Bun.env.PRITAM_SUPABASE_URL,key=Bun.env.PRITAM_SUPABASE_PUBLISHABLE_KEY,secret=Bun.env.PRITAM_BRIDGE_SECRET;
 if(!url||!key||!secret||secret.length<48)throw Error("Website bridge not configured");
 const base=new URL(url);if(base.protocol!=="https:"||base.username||base.password)throw Error("Invalid bridge URL");
 const response=await fetch(new URL("/rest/v1/rpc/tablewise_bridge",base),{method:"POST",headers:{"apikey":key,"content-type":"application/json"},body:JSON.stringify({secret,action,payload}),signal:AbortSignal.timeout(10000),redirect:"error"});
 if(!response.ok)throw Error("Website bridge request failed ("+response.status+")");
 return await response.json();
}

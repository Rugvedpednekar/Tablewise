import {test,expect} from "bun:test";
import {readFileSync} from "node:fs";
import {createHmac} from "node:crypto";

const server=readFileSync(new URL("../src/server.ts",import.meta.url),"utf8");
const html=readFileSync(new URL("../src/client/index.html",import.meta.url),"utf8");
const stub=server.match(/function sharedWorkspaceIdentity\(\):StaffIdentity\{[\s\S]*?\n\}\nasync function auth\(req\):Promise<StaffIdentity\|null>\{[\s\S]*?\n\}/)?.[0];
if(!stub)throw Error("Shared workspace authentication implementation missing");
const runtime=stub
 .replace("function sharedWorkspaceIdentity():StaffIdentity","function sharedWorkspaceIdentity()")
 .replace("async function auth(req):Promise<StaffIdentity|null>","async function auth(req)");
const secret="test-secret";
const cookie="tw_demo_session";
const user="test-owner";
const db:any={unsafe:async()=>[]};
const auth=new Function("cookie","user","sign","same","staffReady","db",
  runtime+";return auth;")(
 cookie,user,(s:string)=>createHmac("sha256",secret).update(s).digest("hex"),
 (a:string,b:string)=>a===b,async()=>{},db
) as (req:Request)=>Promise<{username:string,role:string}|null>;
function request(value=""){
 return new Request("https://pos.example.test/api/session",{headers:value?{cookie:"tw_demo_session="+value}:{}});
}
test("Shared website opens its manager workspace without sign-in cookies",async()=>{
 expect(await auth(request())).toEqual({username:"shared-workspace",role:"manager"});
});
test("Invalid or expired cookies never grant owner access",async()=>{
 for(const v of ["invalid","0.invalid","9999999999999.fake"]){
  expect(await auth(request(v))).toEqual({username:"shared-workspace",role:"manager"});
 }
});
test("Signed existing owner session still retains elevated owner identity",async()=>{
 const exp=String(Date.now()+600000),token=exp+"."+createHmac("sha256",secret).update(exp).digest("hex");
 expect(await auth(request(token))).toEqual({username:user,role:"owner"});
});
test("Shared guest cannot invoke restricted owner or staff account routes",()=>{
 expect(server).toContain('const ownerOnly=(path.startsWith("/api/owner/")&&path!=="/api/owner/status")||path==="/api/restaurants/delete"||path==="/api/staff/accounts";');
 expect(server).toContain('(ownerOnly&&actor.role!=="owner")');
 expect(server).toContain('if(!origin(req))return res({error:"Origin rejected"},403);');
});
test("The shared workspace continues to use the existing database snapshot",()=>{
 expect(server).toContain("WHERE account_key='owner'");
 expect(server).toContain('stateForStaff(parseRestaurantSnapshot(rows[0].payload),actor.role)');
 expect(server).toContain('if(path==="/api/session"&&req.method==="GET")return actor?res({authenticated:true,...actor})');
});
test("No login or password form blocks the home page",()=>{
 expect(html).not.toContain('id="cloudForm"');
 expect(html).not.toContain('id="cloudUsername"');
 expect(html).not.toContain('id="cloudKey"');
 expect(html).not.toContain('document.getElementById("cloudForm")');
 expect(html).toContain("No sign-in required.");
 expect(html).toContain('async function cloudStart(){');
 expect(html).toContain('await cloudReq("/api/session"');
 expect(html).not.toContain("Enter your username and password");
});
test("Shared workspace settings do not offer a meaningless Sign Out control",()=>{
 expect(html).toContain('if(staffUsername==="shared-workspace")');
 expect(html).toContain('No sign-in required. Changes sync to the shared restaurant database.');
 expect(html).toContain('cloudReady=false;await cloudStart();');
});

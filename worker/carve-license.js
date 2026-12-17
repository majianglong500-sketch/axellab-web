// Separate product and KV keys. Only the administrator changes bindings.
// Public activation NEVER writes the entitlement, including on first use.
import { isAdmin, kvMeta, listRecords } from "./util.js";
import { signToken } from "./axel-license.js";

const PATH = "/api/carve-license";
const PREFIX = "carve:v1:grant:";
const PRODUCT = "axel-carve";
const RELEASE = "4.0.51-web1";
const LEASE = 7 * 86400000;
const MACHINE = /^KYD4(?:-[A-F0-9]{4}){6}$/;
const serialRE = /^AXC4(?:-[A-HJ-NP-Z2-9]{5}){5}$/;
const hex = buf => Array.from(new Uint8Array(buf), x => x.toString(16).padStart(2,"0")).join("");
const bytes = s => new TextEncoder().encode(s);
const decode = s => Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")), c=>c.charCodeAt(0));
const encode = b => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const digest = async b => hex(await crypto.subtle.digest("SHA-256",b));
function response(value, status = 200) {
  return Response.json(value, {status, headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
}
const fail = (error,status) => response({ok:false,error},status);
function issueCode() {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "AXC4-"+Array.from(crypto.getRandomValues(new Uint8Array(25)),b=>a[b%32]).join("").match(/.{5}/g).join("-");
}
async function read(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type")||"")) throw Error();
  if (Number(request.headers.get("content-length")) > 4096 || !request.body) throw Error();
  const reader=request.body.getReader(), data=new Uint8Array(4096);
  let offset=0;
  for (;;) {
    const {done,value}=await reader.read();
    if (done) break;
    if(offset+value.byteLength>data.length){await reader.cancel();throw Error()}
    data.set(value,offset);offset+=value.byteLength;
  }
  const b=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(data.subarray(0,offset)));
  if (!b || Array.isArray(b) || typeof b!=="object") throw Error();
  return b;
}
async function recipient(spki) {
  if(typeof spki!=="string"||!/^[A-Za-z0-9_-]{380,620}$/.test(spki)) throw Error();
  const raw=decode(spki);
  if(encode(raw)!==spki) throw Error();
  const key=await crypto.subtle.importKey("spki",raw,{name:"RSA-OAEP",hash:"SHA-256"},true,["encrypt"]);
  if(key.algorithm.modulusLength!==2048 || hex(key.algorithm.publicExponent)!=="010001" ||
     encode(await crypto.subtle.exportKey("spki",key))!==spki) throw Error();
  const id=(await digest(raw)).slice(0,24).toUpperCase();
  return {key,device:"KYD4-"+id.match(/.{4}/g).join("-")};
}
// A fixed, domain-separated Ed25519 signature is stable for this exact edition.
// Neither the derivation signature nor the raw workspace key is returned.
// Do not change the issuer or the release label without rebuilding the desktop.
async function wrapWorkspace(env, key) {
  const material=await signToken(env,{purpose:"axel-carve/workspace-key/v1",release:RELEASE});
  const secret=await crypto.subtle.digest("SHA-256",bytes(material));
  return encode(await crypto.subtle.encrypt({name:"RSA-OAEP",label:bytes(RELEASE)},key,secret));
}
async function build(env,b) {
  // Authorized offline packager only. Never send the private JWK to the client.
  const recipientKey=await recipient(b.recipient);
  const k=await crypto.subtle.importKey("pkcs8",decode(env.AXEL_LICENSE_SIGN_KEY.trim()),{name:"Ed25519"},true,["sign"]);
  const {x}=await crypto.subtle.exportKey("jwk",k);
  if(!x || decode(x).length!==32) throw Error();
  return response({ok:true,release:RELEASE,issuer:x,wrapped:await wrapWorkspace(env,recipientKey.key)});
}
function safeRow(r) {
  return {id:r.id,tail:r.tail,device:r.device,note:r.note,created:r.created,changed:r.changed,
    locked:r.locked,revision:r.revision};
}
async function manage(store,b) {
  const now=Date.now();
  if(b.action==="issue"){
    if(typeof b.device!=="string"||!MACHINE.test(b.device)) return fail("device",400);
    if(typeof b.note!=="string"||b.note.length>64||/[\p{Cc}\p{Cf}<>]/u.test(b.note))return fail("note",400);
    const serial=issueCode(),id=await digest(bytes(serial));
    const row={id,tail:serial.replaceAll("-","").slice(-6),device:b.device,note:b.note.trim(),created:now,changed:now,locked:false,revision:1};
    await store.put(PREFIX+id,JSON.stringify(row),{metadata:kvMeta(row)});
    return response({ok:true,row:safeRow(row),serial});
  }
  if(!["lock","unlock","transfer"].includes(b.action)||typeof b.id!=="string"||!/^[a-f0-9]{64}$/.test(b.id))return fail("request",400);
  const row=await store.get(PREFIX+b.id,{type:"json"});
  if(!row||row.id!==b.id)return fail("missing",404);
  if(row.revision!==b.revision || now-row.changed<1100)return fail("refresh",409);
  if(b.action==="transfer"){
    if(typeof b.device!=="string"||!MACHINE.test(b.device)||b.device===row.device)return fail("device",400);
    row.device=b.device;
  }else row.locked=b.action==="lock";
  row.changed=now;
  row.revision++;
  await store.put(PREFIX+row.id,JSON.stringify(row),{metadata:kvMeta(row)});
  return response({ok:true,row:safeRow(row)});
}
async function activate(store,env,b) {
  if(b.release!==RELEASE||typeof b.serial!=="string"||!serialRE.test(b.serial)||
    typeof b.nonce!=="string"||!/^[A-Za-z0-9_-]{32}$/.test(b.nonce))return fail("invalid",400);
  const id=await digest(bytes(b.serial));
  const row=await store.get(PREFIX+id,{type:"json"});
  if(!row||row.id!==id)return fail("invalid",403);
  let who;
  try{who=await recipient(b.recipient)}catch{return fail("device",400)}
  if(row.device!==who.device)return fail("device",403);
  if(row.locked!==false)return fail("locked",403);
  const issued=Date.now();
  const payload={v:2,product:PRODUCT,release:RELEASE,id,device:who.device,nonce:b.nonce,
    issued,until:issued+LEASE,wrapped:await wrapWorkspace(env,who.key)};
  return response({ok:true,token:await signToken(env,payload)});
}
export async function handleCarve(request,env) {
  const url=new URL(request.url), path=url.pathname;
  const list=path===PATH && request.method==="GET";
  const admin=path===PATH+"/admin" && request.method==="POST";
  const packaging=path===PATH+"/build" && request.method==="POST";
  const activation=path===PATH+"/activate" && request.method==="POST";
  if(url.search || ![list,admin,packaging,activation].some(Boolean))return fail("route",404);
  if(request.headers.has("Origin")&&request.headers.get("Origin")!==url.origin)return fail("origin",403);
  if(!activation&&!isAdmin(request,env))return fail("unauthorized",401);
  const store=env.AXEL_LICENSE;
  if(!store || !env.AXEL_LICENSE_SIGN_KEY?.trim())return fail("unconfigured",503);
  let b;
  if(!list){try{b=await read(request)}catch{return fail("request",400)}}
  try{
    if(list){
      const rows=(await listRecords(store,PREFIX)).map(safeRow).sort((a,b)=>b.changed-a.changed);
      return response({ok:true,release:RELEASE,rows});
    }
    if(admin){
      if(b.action==="issue")await signToken(env,{purpose:"axel-carve/issuer-check/v1"});
      return await manage(store,b);
    }
    if(packaging)return await build(env,b);
    return await activate(store,env,b);
  }catch{return fail("unavailable",503)}
}

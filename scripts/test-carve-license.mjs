import assert from 'node:assert/strict';
import c from 'node:crypto';
import test from 'node:test';
import worker from '../worker/oauth.js';

export function fixture(){
  const {privateKey,publicKey}=c.generateKeyPairSync("ed25519");
  const mem=new Map();
  const kv={
    async put(k,value,opt){mem.set(k,{value,metadata:opt?.metadata})},
    async get(k,opt){const row=mem.get(k);return !row?null:opt?.type==='json'?JSON.parse(row.value):row.value},
    async list({prefix}){return {list_complete:true,keys:[...mem].filter(([k])=>k.startsWith(prefix)).map(([name,x])=>({name,metadata:x.metadata}))}}
  };
  const admin=c.randomBytes(24).toString("hex");
  const env={AXEL_ADMIN_TOKEN:admin,AXEL_LICENSE:kv,AXEL_PRESENCE:kv,AXEL_LICENSE_SECRET:c.randomBytes(24).toString('hex'),
    AXEL_LICENSE_SIGN_KEY:privateKey.export({type:'pkcs8',format:'der'}).toString('base64')};
  const call=async (route='',body,auth=false,extra={})=>{
    const headers={'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+admin}:{}),...extra};
    const req=new Request('https://axellab.org/api/carve-license'+route,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
    const res=await worker.fetch(req,env);
    assert.match(res.headers.get('cache-control'),/no-store/);
    return {status:res.status,body:await res.json()}
  };
  return {env,publicKey,mem,admin,call}
}
export function pair(){
  const {publicKey,privateKey}=c.generateKeyPairSync('rsa',{modulusLength:2048});
  const der=publicKey.export({type:'spki',format:'der'});
  const recipient=der.toString("base64url");
  const device='KYD4-'+c.createHash("sha256").update(der).digest('hex').slice(0,24).toUpperCase().match(/.{4}/g).join('-');
  const unwrap=v=>c.privateDecrypt({key:privateKey,oaepHash:'sha256',oaepLabel:Buffer.from('4.0.51-web1')},Buffer.from(v,'base64url'));
  return {recipient,device,unwrap,privateKey}
}
test('every edition has a key of its own',async()=>{
  const {call,publicKey}=fixture(), a=pair(), b=pair(), seen=new Set();
  const open=(who,label,v)=>c.privateDecrypt({key:who.privateKey,oaepHash:'sha256',oaepLabel:Buffer.from(label)},Buffer.from(v,'base64url')).toString('hex');
  const {body:{serial}}=await call('/admin',{action:'issue',device:a.device,note:''},true);
  for(const release of ['4.0.51-web1','4.0.52','4.0.57-r7','4.0.57-r8','4.0.57-r10','4.1.0-r1']){
    assert.equal((await call('/build',{recipient:b.recipient,release})).status,401);
    const packaged=(await call('/build',{recipient:b.recipient,release},true)).body;
    assert.equal(packaged.release,release);
    const res=await call('/activate',{serial,recipient:a.recipient,release,nonce:c.randomBytes(24).toString('base64url')});
    assert.equal(res.status,200);
    const [token,sig]=res.body.token.split('.');
    assert.ok(c.verify(null,Buffer.from(token),publicKey,Buffer.from(sig,'base64url')));
    const grant=JSON.parse(Buffer.from(token,'base64url'));
    assert.equal(grant.release,release);
    const key=open(b,release,packaged.wrapped);
    assert.equal(open(a,release,grant.wrapped),key);
    assert.equal(key.length,64);seen.add(key);
  }
  assert.equal(seen.size,6);
  for(const release of ['4.0.57-r0','4.0.57-r','4.0.57-r7 ','4.0.57-r7000','5.0.0-r1',['4.0.57-r7'],7,null]){
    assert.equal((await call('/build',{recipient:b.recipient,release},true)).status,400);
    assert.equal((await call('/activate',{serial,recipient:a.recipient,release,nonce:c.randomBytes(24).toString('base64url')})).status,400);
  }
});
test('site admin, device-bound grant, signed envelope and isolation',async()=>{
  const {call,publicKey,env,mem}=fixture(), a=pair(), b=pair();
  const issue={action:'issue',device:a.device,note:'演练'};
  assert.equal((await call()).status,401);
  assert.equal((await call('/admin',issue)).status,401);
  assert.equal((await call('/build',a)).status,401);
  assert.equal((await call('/admin',issue,true,{Origin:'https://example.invalid'})).status,403);
  assert.equal((await call('/admin',{...issue,device:'not-a-device'},true)).status,400);
  assert.equal((await call('/admin',{...issue,note:'a'.repeat(5000)},true)).status,400);
  assert.equal((await call('/admin',{...issue,note:'<script>'},true)).status,400);
  assert.equal((await call('/admin',{...issue,action:'delete'},true)).status,400);
  await env.AXEL_LICENSE.put('axel:license:old',JSON.stringify({serialHash:'old'}));
  const init=await call('/build',{recipient:b.recipient},true);
  assert.equal(init.status,200);assert.equal(init.body.issuer,publicKey.export({format:'jwk'}).x);
  const {body:{serial,row},status}=await call('/admin',issue,true);
  assert.equal(status,200);assert.ok(serial.startsWith('AXC4-'));
  const data=(await call('',null,true)).body;
  assert.equal(data.rows.length,1);assert.ok(!JSON.stringify(data).includes(serial));
  assert.equal(mem.size,2);
  assert.ok(!JSON.stringify([...mem]).includes(serial));
  const payload={serial,recipient:a.recipient,nonce:c.randomBytes(24).toString('base64url'),release:init.body.release};
  assert.equal((await call('/activate',{...payload,recipient:b.recipient})).status,403);
  assert.equal((await call('/activate',{...payload,release:'other'})).status,400);
  assert.equal((await call('/activate',{...payload,serial:'AXEL-AAAA-BBBB-CCCC-DDDD'})).status,400);
  const response=await call('/activate',payload);
  assert.equal(response.status,200);
  const [token,sig]=response.body.token.split('.');
  assert.ok(c.verify(null,Buffer.from(token),publicKey,Buffer.from(sig,'base64url')));
  const grant=JSON.parse(Buffer.from(token,'base64url'));
  assert.equal(grant.device,a.device);assert.equal(grant.nonce,payload.nonce);
  assert.equal(grant.until-grant.issued,604800000);
  assert.ok(a.unwrap(grant.wrapped).equals(b.unwrap(init.body.wrapped)));
  assert.throws(()=>b.unwrap(grant.wrapped));assert.ok(!JSON.stringify(grant).includes(serial));
  const now=Date.now;
  try{
    let clock=now();Date.now=()=>clock;
    const change=async(action,revision,device)=>{
      clock+=2100;return call('/admin',{id:row.id,action,revision,device},true)
    };
    assert.equal((await change('lock',1)).status,200);
    assert.equal((await change('unlock',1)).status,409);
    assert.equal((await call('/activate',payload)).body.error,'locked');
    assert.equal((await change('transfer',2,b.device)).body.row.locked,true);
    assert.equal((await change('unlock',3)).status,200);
    assert.equal((await call('/activate',payload)).body.error,'device');
    assert.equal((await call('/activate',{...payload,recipient:b.recipient})).status,200);
    assert.equal(await env.AXEL_LICENSE.get('axel:license:old'),JSON.stringify({serialHash:'old'}));
    assert.equal(mem.size,2);
    delete env.AXEL_LICENSE_SIGN_KEY;
    assert.equal((await call('/activate',payload)).status,503);
    assert.equal((await call('/admin',issue,true)).status,503);
  }finally{Date.now=now}
});

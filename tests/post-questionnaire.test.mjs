import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import { onRequest } from '../functions/api/[[path]].js';
import { questionnaire, validateSubmission, makeDemoPdf } from '../modules/post-questionnaire/contract.mjs';

function database() {
  const db=new DatabaseSync(':memory:');
  for (const name of ['0001_post_questionnaire.sql','0002_platform_foundation.sql']) db.exec(fs.readFileSync(new URL('../migrations/'+name,import.meta.url),'utf8'));
  let barrier = null;
  function statement(query,params=[]){return {
    bind(...values){return statement(query,values);},
    async first(){const row=db.prepare(query).get(...params)||null;if(barrier && query==='SELECT * FROM pq_cases WHERE id=?'){const b=barrier;b.count++;if(b.count===2){barrier=null;b.release();}await b.promise;}return row;},
    async all(){return {results:db.prepare(query).all(...params)};},
    async run(){const r=db.prepare(query).run(...params);return {meta:{changes:Number(r.changes)}};},
    execute(){const r=db.prepare(query).run(...params);return {meta:{changes:Number(r.changes)}};}
  };}
  return {raw:db,holdTwoCaseReads(){let release;const promise=new Promise(r=>release=r);barrier={count:0,promise,release};},prepare:q=>statement(q),async batch(items){db.exec('BEGIN');try{const result=items.map(i=>i.execute());db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}}};
}
function payload(overrides={}) {return {submissionId:crypto.randomUUID(),questionnaireId:questionnaire.id,questionnaireVersion:questionnaire.version,isDemo:true,answers:questionnaire.questions.map(q=>({questionId:q.id,question:q.label,answer:q.id==='urgent'?'No':q.options[0]})),consent:{accepted:true,version:'demo-1'},...overrides};}
const b64=bytes=>Buffer.from(bytes).toString('base64url');

async function fixture(t) {
  const DB=database(),objects=new Map(),emails=[],tasks=[];
  const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='test-key';jwk.alg='RS256';
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async(url,options)=>{
    if(String(url).endsWith('/cdn-cgi/access/certs'))return Response.json({keys:[jwk]});
    if(String(url).includes('/email/sending/send')){
      const body=JSON.parse(options.body);emails.push(body);
      return Response.json({success:true,result:{queued:[body.to],delivered:[]}});
    }
    throw new Error(`Unexpected external request: ${url}`);
  };
  t.after(()=>{globalThis.fetch=originalFetch;DB.raw.close();});
  const env={ENVIRONMENT:'preview',CF_PAGES_BRANCH:'cuestionario-listo',DB,AUTH_SECRET:'test-secret-that-is-at-least-32-characters-long',CLOUDFLARE_ACCOUNT_ID:'test-account',EMAIL_API_TOKEN:'test-token',EMAIL_FROM:'test@example.test',ENABLE_DEMO_PAYMENTS:'true',ACCESS_TEAM_DOMAIN:`unmute-test-${crypto.randomUUID().slice(0,8)}.cloudflareaccess.com`,ACCESS_AUD:'test-audience',DOCUMENTS:{async put(key,bytes){objects.set(key,bytes);},async get(key){return objects.has(key)?{body:objects.get(key)}:null;},async delete(key){objects.delete(key);}}};
  const origin='https://preview.example.test';
  async function jwt(email,overrides={}){
    const header=b64(JSON.stringify({alg:'RS256',kid:'test-key'}));
    const claims=b64(JSON.stringify({iss:`https://${env.ACCESS_TEAM_DOMAIN}`,aud:[env.ACCESS_AUD],email,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,...overrides}));
    const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(`${header}.${claims}`));
    return `${header}.${claims}.${b64(signature)}`;
  }
  const client=()=>({cookie:null,access:null});
  async function request(c,path,method='GET',body,extraHeaders={}) {
    const headers={...extraHeaders};if(c.cookie)headers.Cookie=c.cookie;if(c.access)headers['Cf-Access-Jwt-Assertion']=c.access;
    if(method==='POST'){headers.Origin ??= origin;headers['Content-Type']='application/json';}
    return onRequest({env,request:new Request(`${origin}/api/${path}`,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),waitUntil:p=>tasks.push(p)});
  }
  async function login(email,role='patient'){
    const c=client();if(role==='doctor')c.access=await jwt(email);
    const requested=await request(c,'auth/request','POST',{email,purpose:role});assert.equal(requested.status,200);
    const {challengeId}=await requested.json();const code=emails.at(-1).text.match(/\b\d{8}\b/)[0];
    const response=await request(c,'auth/verify','POST',{challengeId,code});assert.equal(response.status,200,await response.clone().text());
    c.cookie=response.headers.get('Set-Cookie').split(';')[0];
    const data=await response.json();c.user=data.user;c.challengeId=challengeId;c.code=code;return c;
  }
  function doctor(email='doctor@example.test') {const id=crypto.randomUUID();DB.raw.prepare("INSERT INTO pq_users(id,email,role,created_at) VALUES(?,?,'doctor',?)").run(id,email,new Date().toISOString());return id;}
  return {DB,env,objects,emails,tasks,client,request,login,doctor,jwt};
}

test('contract rejects missing answers, altered questions, clinical payloads and urgent cases',()=>{
  assert.equal(validateSubmission(payload()),true);
  assert.equal(validateSubmission(payload({isDemo:false})),false);
  assert.equal(validateSubmission(payload({answers:[]})),false);
  assert.equal(validateSubmission(payload({consent:{accepted:false,version:'demo-1'}})),false);
  const urgent=payload();urgent.answers[2].answer='Sí';assert.equal(validateSubmission(urgent),false);
  const changed=payload();changed.answers[0].question='Different question';assert.equal(validateSubmission(changed),false);
});
test('PDF is valid demo-only output with no executable injected content',()=>{
  const pdf=new TextDecoder().decode(makeDemoPdf('case-123\n) /JS alert(1)'));
  assert.ok(pdf.startsWith('%PDF-1.4'));assert.match(pdf,/SIN VALIDEZ MEDICA/);assert.match(pdf,/xref/);assert.doesNotMatch(pdf,/\/JS/);
  const marker=pdf.match(/startxref\n(\d+)/);assert.equal(pdf.slice(Number(marker[1]),Number(marker[1])+4),'xref');
});
test('server stays closed without configuration and on production',async t=>{
  const f=await fixture(t),anonymous=f.client();
  for(const changes of [{DB:null},{AUTH_SECRET:'short'},{ENVIRONMENT:'production'},{CF_PAGES_BRANCH:'main'}]){
    const original={...f.env};Object.assign(f.env,changes);
    const config=await (await f.request(anonymous,'config')).json();assert.equal(config.accountsEnabled,false);
    assert.equal((await f.request(anonymous,'cases')).status,503);Object.assign(f.env,original);
  }
  const r=await onRequest({env:f.env,request:new Request('https://unmute.cl/api/config')});assert.equal((await r.json()).accountsEnabled,false);
});
test('verified signup always creates a patient, OTP is single-use, logout invalidates session and CSRF is rejected',async t=>{
  const f=await fixture(t);const alice=await f.login('alice@example.test');assert.equal(alice.user.role,'patient');
  assert.match(alice.cookie,/^__Host-unmute_session=/);
  assert.equal((await f.request(alice,'auth/verify','POST',{challengeId:alice.challengeId,code:alice.code})).status,400);
  assert.equal((await f.request(alice,'cases','POST',payload(),{Origin:'https://attacker.example'})).status,403);
  assert.equal((await f.request(alice,'auth/logout','POST',{})).status,200);
  assert.equal((await f.request(alice,'auth/me')).status,401);
});
test('OTP attempt limit, expiry and requesting a professional role cannot elevate public signup',async t=>{
  const f=await fixture(t),c=f.client();
  const invitation=await f.request(c,'auth/request','POST',{email:'stranger@example.test',purpose:'doctor'});
  assert.equal(invitation.status,200);assert.equal(f.emails.length,0);
  const start=await f.request(c,'auth/request','POST',{email:'alice@example.test'});const {challengeId}=await start.json();const code=f.emails.at(-1).text.match(/\b\d{8}\b/)[0];
  const wrong=code==='00000000'?'11111111':'00000000';
  for(let i=0;i<5;i++)assert.equal((await f.request(c,'auth/verify','POST',{challengeId,code:wrong})).status,400);
  assert.equal((await f.request(c,'auth/verify','POST',{challengeId,code})).status,400);
  const start2=await f.request(c,'auth/request','POST',{email:'bob@example.test'});const data=await start2.json();const code2=f.emails.at(-1).text.match(/\b\d{8}\b/)[0];
  f.DB.raw.prepare('UPDATE pq_challenges SET expires_at=0 WHERE id=?').run(data.challengeId);
  assert.equal((await f.request(c,'auth/verify','POST',{...data,code:code2})).status,400);
});
test('patient and doctor complete payment, follow-up, review and private PDF; cross-account access is denied',async t=>{
  const f=await fixture(t);f.doctor();const alice=await f.login('alice@example.test'),bob=await f.login('bob@example.test'),doctor=await f.login('doctor@example.test','doctor');
  const submitted=payload();const created=await f.request(alice,'cases','POST',submitted);assert.equal(created.status,201);const {case:c}=await created.json();
  const duplicate=await (await f.request(alice,'cases','POST',submitted)).json();assert.equal(duplicate.case.id,c.id);
  assert.equal(f.DB.raw.prepare('SELECT COUNT(*) AS n FROM pq_cases').get().n,1);
  assert.equal((await f.request(bob,`cases/${c.id}`)).status,404);
  assert.equal((await f.request(alice,`cases/${c.id}/review`,'POST',{decision:'document_ready',message:'Prueba'})).status,403);
  assert.equal((await f.request(alice,`cases/${c.id}/document`)).status,404);
  assert.equal((await f.request(alice,`cases/${c.id}/payment`,'POST',{})).status,200);
  assert.equal((await f.request(alice,`cases/${c.id}/payment`,'POST',{})).status,200);
  const review=await f.request(doctor,`cases/${c.id}/review`,'POST',{decision:'needs_information',message:'¿Puedes ampliar el caso ficticio?'});assert.equal(review.status,200,await review.clone().text());
  assert.equal((await f.request(alice,`cases/${c.id}/reply`,'POST',{message:'Respuesta inventada.'})).status,200);
  assert.equal((await f.request(alice,`cases/${c.id}/reply`,'POST',{message:'Otra.'})).status,409);
  assert.equal((await f.request(doctor,`cases/${c.id}/review`,'POST',{decision:'document_ready',message:'Documento ficticio disponible.'})).status,200);
  const download=await f.request(alice,`cases/${c.id}/document`);assert.equal(download.status,200);assert.equal(download.headers.get('Content-Type'),'application/pdf');assert.match(await download.text(),/SIN VALIDEZ MEDICA/);
  assert.equal((await f.request(bob,`cases/${c.id}/document`)).status,404);
  assert.equal((await f.request(f.client(),`cases/${c.id}/document`)).status,401);
  assert.equal((await f.request(doctor,`cases/${c.id}/review`,'POST',{decision:'referred',message:'Overwrite'})).status,409);
  await Promise.all(f.tasks);const notifications=f.emails.filter(e=>e.subject==='Tienes una actualización en Unmute');assert.ok(notifications.length>=1);notifications.forEach(e=>assert.doesNotMatch(e.text,/herpes|ficticio disponible|ampliar/i));
  const final=await (await f.request(alice,`cases/${c.id}`)).json();assert.equal(final.case.status,'document_ready');assert.equal(final.case.messages.length,3);assert.equal(final.case.events.filter(e=>e.label==='Pago simulado confirmado').length,1);
});
test('doctor requires signed Access JWT, matching audience/email and assigned-case access',async t=>{
  const f=await fixture(t);f.doctor();f.doctor('other-doctor@example.test');
  const alice=await f.login('alice@example.test'),doctor=await f.login('doctor@example.test','doctor');
  const c=(await (await f.request(alice,'cases','POST',payload())).json()).case;
  const saved=doctor.access;doctor.access=null;assert.equal((await f.request(doctor,'cases')).status,403);
  doctor.access=await f.jwt('doctor@example.test',{aud:['wrong']});assert.equal((await f.request(doctor,'cases')).status,403);
  doctor.access=await f.jwt('other@example.test');assert.equal((await f.request(doctor,'cases')).status,403);
  doctor.access=await f.jwt('doctor@example.test',{exp:1});assert.equal((await f.request(doctor,'cases')).status,403);
  doctor.access=saved;
  const other=await f.login('other-doctor@example.test','doctor');assert.equal((await f.request(other,`cases/${c.id}`)).status,404);
});
test('racing doctor updates commit exactly one state transition and message',async t=>{
  const f=await fixture(t);f.doctor();const alice=await f.login('alice@example.test'),doctor=await f.login('doctor@example.test','doctor');
  const c=(await (await f.request(alice,'cases','POST',payload())).json()).case;
  await f.request(alice,`cases/${c.id}/payment`,'POST',{});
  f.DB.holdTwoCaseReads();
  const responses=await Promise.all([f.request(doctor,`cases/${c.id}/review`,'POST',{decision:'needs_information',message:'First request.'}),f.request(doctor,`cases/${c.id}/review`,'POST',{decision:'referred',message:'Second request.'})]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
  assert.equal(f.DB.raw.prepare('SELECT COUNT(*) AS n FROM pq_messages WHERE case_id=?').get(c.id).n,1);
  await Promise.all(f.tasks);
});

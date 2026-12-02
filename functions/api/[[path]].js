import { questionnaire, validateSubmission, makeDemoPdf, statuses } from '../../modules/post-questionnaire/contract.mjs';

const SESSION_SECONDS = 60 * 60 * 8;
const COOKIE = '__Host-unmute_session';
const enc = new TextEncoder();
const jwksCache = new Map();
class HttpError extends Error { constructor(status, message){super(message);this.status=status;} }
const fail = (status, message) => { throw new HttpError(status,message); };
const uuid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const seconds = () => Math.floor(Date.now()/1000);
const hex = bytes => Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function sha(text) { return hex(await crypto.subtle.digest('SHA-256',enc.encode(text))); }
async function mac(secret, text) {
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',key,enc.encode(text)));
}
function json(body,status=200,extra={}) {return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});}
function previewOnly(env,request) {
  const host=new URL(request.url).hostname;
  return env.ENVIRONMENT==='preview' && env.CF_PAGES_BRANCH!=='main' && !['unmute.cl','www.unmute.cl'].includes(host);
}
const emailReady = env => Boolean(env.EMAIL_FROM && env.CLOUDFLARE_ACCOUNT_ID && env.EMAIL_API_TOKEN);
const configured = (env,request) => previewOnly(env,request) && Boolean(env.DB && env.DOCUMENTS && env.AUTH_SECRET?.length>=32 && emailReady(env));
async function body(request) {
  if(!request.headers.get('content-type')?.startsWith('application/json'))fail(415,'Se requiere JSON.');
  if(Number(request.headers.get('content-length'))>16000)fail(413,'Solicitud demasiado grande.');
  const reader=request.body?.getReader();if(!reader)fail(400,'Solicitud vacía.');
  const chunks=[];let size=0;
  while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>16000){await reader.cancel();fail(413,'Solicitud demasiado grande.');}chunks.push(part.value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const raw=new TextDecoder().decode(bytes);
  try{return JSON.parse(raw);}catch{fail(400,'Solicitud inválida.');}
}
function emailValue(value){const email=String(value||'').trim().toLowerCase();if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,'Revisa el correo electrónico.');return email;}
const sql = (env,q,...args) => env.DB.prepare(q).bind(...args);
async function rate(env,key,limit,windowSeconds) {
  const window=Math.floor(seconds()/windowSeconds);
  const row=await sql(env,`INSERT INTO pq_rate_limits(key,window,count) VALUES(?,?,1)
    ON CONFLICT(key) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window RETURNING count`,key,window).first();
  if(row.count>limit)fail(429,'Demasiados intentos. Espera unos minutos y vuelve a intentar.');
}
async function sendMail(env,to,subject,text) {
  const response=await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)}/email/sending/send`,{
    method:'POST',headers:{Authorization:`Bearer ${env.EMAIL_API_TOKEN}`,'Content-Type':'application/json'},
    body:JSON.stringify({from:env.EMAIL_FROM,to,subject,text})
  });
  let result;try{result=await response.json();}catch{throw new Error('Email service failed');}
  if(!response.ok||!result.success||!(result.result?.delivered?.includes(to)||result.result?.queued?.includes(to)))throw new Error('Email delivery was not accepted');
}
const unbase64 = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
async function verifyDoctorAccess(request,env,email) {
  if(!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_TEAM_DOMAIN||'') || !env.ACCESS_AUD)fail(403,'El acceso profesional todavía no está configurado.');
  const jwt=request.headers.get('Cf-Access-Jwt-Assertion');if(!jwt)fail(403,'Ingresa desde el acceso profesional protegido.');
  try{
    const parts=jwt.split('.');if(parts.length!==3)throw new Error();
    const header=JSON.parse(new TextDecoder().decode(unbase64(parts[0]))),claims=JSON.parse(new TextDecoder().decode(unbase64(parts[1])));
    if(header.alg!=='RS256'||typeof header.kid!=='string')throw new Error();
    const issuer=`https://${env.ACCESS_TEAM_DOMAIN}`;
    if(claims.iss!==issuer||!Array.isArray(claims.aud)||!claims.aud.includes(env.ACCESS_AUD)||typeof claims.exp!=='number'||claims.exp<=seconds()||typeof claims.iat!=='number'||claims.iat>seconds()+60||claims.email?.toLowerCase()!==email)throw new Error();
    let cached=jwksCache.get(issuer);
    if(!cached||cached.expires<Date.now()||!cached.keys.some(k=>k.kid===header.kid)){
      const response=await fetch(`${issuer}/cdn-cgi/access/certs`);if(!response.ok)throw new Error();
      const data=await response.json();cached={keys:data.keys||[],expires:Date.now()+300000};jwksCache.set(issuer,cached);
    }
    const jwk=cached.keys.find(k=>k.kid===header.kid);if(!jwk)throw new Error();
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unbase64(parts[2]),enc.encode(`${parts[0]}.${parts[1]}`)))throw new Error();
  }catch{fail(403,'No pudimos verificar el acceso profesional.');}
}
async function userFrom(request,env) {
  const token=request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(`${COOKIE}=`))?.slice(COOKIE.length+1);
  if(!token||!/^[a-f0-9]{64}$/.test(token))fail(401,'Inicia sesión para continuar.');
  const user=await sql(env,`SELECT u.id,u.email,u.role FROM pq_sessions s JOIN pq_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`,await sha(token),seconds()).first();
  if(!user)fail(401,'Tu sesión expiró. Vuelve a ingresar.');
  if(user.role==='doctor')await verifyDoctorAccess(request,env,user.email);
  return user;
}
async function authRequest(request,env) {
  const input=await body(request),email=emailValue(input.email),purpose=input.purpose==='doctor'?'doctor':'patient';
  await rate(env,`login-ip:${await sha(request.headers.get('CF-Connecting-IP')||'local')}`,15,600);
  await rate(env,`login-email:${await sha(email)}`,4,600);
  if(purpose==='doctor') {
    const doctor=await sql(env,'SELECT id FROM pq_users WHERE email=? AND role=\'doctor\'',email).first();
    // Same-shaped answer for emails that do not have a professional invitation.
    if(!doctor)return json({challengeId:uuid()});
    await verifyDoctorAccess(request,env,email);
  }
  const challengeId=uuid();
  const bytes=new Uint32Array(1);do{crypto.getRandomValues(bytes);}while(bytes[0]>=4200000000);
  const code=String(bytes[0]%100000000).padStart(8,'0');
  await sql(env,'INSERT INTO pq_challenges(id,email,purpose,code_hash,expires_at) VALUES(?,?,?,?,?)',challengeId,email,purpose,await mac(env.AUTH_SECRET,`${challengeId}:${email}:${code}`),seconds()+600).run();
  try{await sendMail(env,email,'Tu código de acceso a Unmute',`Tu código de acceso es ${code}. Vence en 10 minutos y solo puede usarse una vez. Si no lo solicitaste, ignora este correo.`);}
  catch{await sql(env,'DELETE FROM pq_challenges WHERE id=?',challengeId).run();fail(503,'No pudimos enviar el código. Inténtalo más tarde.');}
  return json({challengeId});
}
async function authVerify(request,env) {
  const input=await body(request);
  await rate(env,`verify-ip:${await sha(request.headers.get('CF-Connecting-IP')||'local')}`,30,600);
  if(!/^[a-f0-9-]{36}$/.test(input.challengeId||'')||!/^\d{8}$/.test(input.code||''))fail(400,'Código inválido o vencido.');
  const challenge=await sql(env,`UPDATE pq_challenges SET attempts=attempts+1 WHERE id=? AND consumed=0 AND attempts<5 AND expires_at>? RETURNING *`,input.challengeId,seconds()).first();
  if(!challenge||challenge.code_hash!==await mac(env.AUTH_SECRET,`${challenge.id}:${challenge.email}:${input.code}`))fail(400,'Código inválido o vencido.');
  let user=await sql(env,'SELECT id,email,role FROM pq_users WHERE email=?',challenge.email).first();
  if(challenge.purpose==='doctor'&&user?.role!=='doctor')fail(403,'Acceso profesional restringido.');
  if(user?.role==='doctor')await verifyDoctorAccess(request,env,user.email);
  const consumed=await sql(env,'UPDATE pq_challenges SET consumed=1 WHERE id=? AND consumed=0 RETURNING id',challenge.id).first();
  if(!consumed)fail(400,'Código inválido o vencido.');
  if(!user){
    await sql(env,'INSERT INTO pq_users(id,email,role,created_at) VALUES(?,?,\'patient\',?) ON CONFLICT(email) DO NOTHING',uuid(),challenge.email,now()).run();
    user=await sql(env,'SELECT id,email,role FROM pq_users WHERE email=?',challenge.email).first();
  }
  const token=hex(crypto.getRandomValues(new Uint8Array(32)));
  await sql(env,'INSERT INTO pq_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)',await sha(token),user.id,seconds()+SESSION_SECONDS).run();
  return json({user},200,{'Set-Cookie':`${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`});
}
async function getCase(env,user,id) {
  const c=await sql(env,'SELECT * FROM pq_cases WHERE id=?',id).first();
  if(!c||(user.role==='patient'?c.patient_id!==user.id:c.assigned_doctor_id!==user.id))fail(404,'Solicitud no encontrada.');
  return c;
}
async function serializeCase(env,c) {
  const [messages,events]=await Promise.all([
    sql(env,'SELECT author_role AS author,text,at FROM pq_messages WHERE case_id=? ORDER BY at,id',c.id).all(),
    sql(env,'SELECT label,at FROM pq_events WHERE case_id=? ORDER BY at,id',c.id).all()
  ]);
  return {id:c.id,patientName:'Paciente de prueba',createdAt:c.created_at,status:c.status,answers:JSON.parse(c.answers_json),messages:messages.results,events:events.results};
}
async function listCases(env,user) {
  const result=await sql(env,`SELECT * FROM pq_cases WHERE ${user.role==='doctor'?'assigned_doctor_id':'patient_id'}=? ORDER BY created_at DESC LIMIT 100`,user.id).all();
  return json({cases:await Promise.all(result.results.map(c=>serializeCase(env,c)))});
}
async function createCase(request,env,user) {
  if(user.role!=='patient')fail(403,'Se requiere una cuenta de paciente.');
  const input=await body(request);
  if(!validateSubmission(input))fail(400,'El cuestionario de prueba está incompleto o requiere atención fuera del recorrido.');
  const existing=await sql(env,'SELECT * FROM pq_cases WHERE patient_id=? AND submission_id=?',user.id,input.submissionId).first();
  if(existing)return json({case:await serializeCase(env,existing)});
  await rate(env,`cases:${user.id}`,10,3600);
  const id=uuid(),at=now();
  // Assignment is server-controlled; public signup can never create a doctor.
  const doctor=await sql(env,'SELECT id FROM pq_users WHERE role=\'doctor\' ORDER BY created_at LIMIT 1').first();
  await env.DB.batch([
    sql(env,`INSERT INTO pq_cases(id,patient_id,submission_id,questionnaire_id,questionnaire_version,answers_json,consent_json,assigned_doctor_id,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(patient_id,submission_id) DO NOTHING`,id,user.id,input.submissionId,questionnaire.id,questionnaire.version,JSON.stringify(input.answers),JSON.stringify({...input.consent,acceptedAt:at}),doctor?.id||null,at,at),
    sql(env,`INSERT INTO pq_events(id,case_id,actor_id,label,at) SELECT ?,id,?,'Cuestionario recibido',? FROM pq_cases WHERE id=?`,uuid(),user.id,at,id)
  ]);
  const c=await sql(env,'SELECT * FROM pq_cases WHERE patient_id=? AND submission_id=?',user.id,input.submissionId).first();
  return json({case:await serializeCase(env,c)},201);
}
async function transition(env,user,c,status,label,message=null,doc=null) {
  const op=uuid(),at=now();
  const statements=[
    sql(env,'UPDATE pq_cases SET status=?,updated_at=?,revision=revision+1,last_operation=? WHERE id=? AND revision=?',status,at,op,c.id,c.revision),
    sql(env,'INSERT INTO pq_events(id,case_id,actor_id,label,at) SELECT ?,id,?,?,? FROM pq_cases WHERE id=? AND last_operation=?',uuid(),user.id,label,at,c.id,op)
  ];
  if(message)statements.push(sql(env,'INSERT INTO pq_messages(id,case_id,author_id,author_role,text,at) SELECT ?,id,?,?,?,? FROM pq_cases WHERE id=? AND last_operation=?',uuid(),user.id,user.role,message,at,c.id,op));
  if(doc)statements.push(sql(env,'INSERT INTO pq_documents(case_id,object_key,author_id,created_at) SELECT id,?,?,? FROM pq_cases WHERE id=? AND last_operation=?',doc,user.id,at,c.id,op));
  if(user.role==='doctor')statements.push(sql(env,'INSERT INTO pq_outbox(id,case_id,recipient_id,created_at) SELECT ?,id,patient_id,? FROM pq_cases WHERE id=? AND last_operation=?',uuid(),at,c.id,op));
  const result=await env.DB.batch(statements);
  if(!result[0].meta.changes)fail(409,'La solicitud cambió mientras la revisabas. Actualiza la vista.');
}
async function notifyCase(env,caseId,origin) {
  const pending=await sql(env,`SELECT o.id,u.email FROM pq_outbox o JOIN pq_users u ON u.id=o.recipient_id WHERE o.case_id=? AND o.delivered_at IS NULL LIMIT 10`,caseId).all();
  for(const item of pending.results){
    // No clinical details, patient names or condition in email subject/body.
    await sendMail(env,item.email,'Tienes una actualización en Unmute',`Hay una actualización en tu cuenta de pruebas. Ingresa de forma segura en ${origin}/mi-cuenta/ para revisarla.`);
    await sql(env,'UPDATE pq_outbox SET delivered_at=? WHERE id=?',now(),item.id).run();
  }
}
async function caseAction(request,env,user,c,action,ctx) {
  if(action==='payment'){
    if(user.role!=='patient')fail(403,'Solo el paciente puede completar este paso.');
    if(env.ENABLE_DEMO_PAYMENTS!=='true'||!previewOnly(env,request))fail(503,'El pago de prueba todavía no está habilitado.');
    if(c.status==='pending_payment')await transition(env,user,c,'in_review','Pago simulado confirmado');
    return json({ok:true,isDemo:true});
  }
  const input=await body(request);
  if(typeof input.message!=='string'||!input.message.trim()||input.message.length>2000)fail(400,'Escribe un mensaje de hasta 2000 caracteres.');
  if(action==='reply'){
    if(user.role!=='patient'||c.status!=='needs_information')fail(409,'Esta solicitud no está esperando una respuesta del paciente.');
    await transition(env,user,c,'in_review','Respuesta del paciente recibida',input.message.trim());
    return json({ok:true});
  }
  if(action==='review'){
    if(user.role!=='doctor')fail(403,'Acceso profesional requerido.');
    if(!['in_review','needs_information'].includes(c.status))fail(409,'Esta solicitud no se puede resolver en su estado actual.');
    if(!['needs_information','document_ready','referred'].includes(input.decision))fail(400,'Acción inválida.');
    let objectKey=null;
    if(input.decision==='document_ready'){
      objectKey=`demo/${c.id}/${uuid()}.pdf`;
      await env.DOCUMENTS.put(objectKey,makeDemoPdf(c.id),{httpMetadata:{contentType:'application/pdf'}});
    }
    try{await transition(env,user,c,input.decision,statuses[input.decision],input.message.trim(),objectKey);}
    catch(error){if(objectKey)await env.DOCUMENTS.delete(objectKey);throw error;}
    ctx.waitUntil(notifyCase(env,c.id,new URL(request.url).origin).catch(()=>{/* Outbox retained for explicit retry. No clinical content is logged. */}));
    return json({ok:true});
  }
  fail(404,'Acción no encontrada.');
}
export async function onRequest(ctx) {
  const {request,env}=ctx,url=new URL(request.url),path=url.pathname.replace(/^\/api\//,'').replace(/\/$/,'');
  try{
    if(request.method==='GET'&&path==='config')return json({isDemo:true,accountsEnabled:configured(env,request),payments:'simulation',clinicalServiceEnabled:false});
    if(!configured(env,request))fail(503,'El entorno de pruebas de Cloudflare todavía no está conectado. Puedes usar la demostración local.');
    if(!['GET','POST'].includes(request.method))fail(405,'Método no permitido.');
    if(request.method==='POST'&&request.headers.get('Origin')!==url.origin)fail(403,'Origen no autorizado.');
    if(request.method==='GET'&&path==='questionnaire')return json(questionnaire);
    if(request.method==='POST'&&path==='auth/request')return await authRequest(request,env);
    if(request.method==='POST'&&path==='auth/verify')return await authVerify(request,env);
    const user=await userFrom(request,env);
    if(request.method==='GET'&&path==='auth/me')return json({user});
    if(request.method==='POST'&&path==='auth/logout'){
      const token=request.headers.get('cookie').split(';').map(s=>s.trim()).find(s=>s.startsWith(`${COOKIE}=`)).slice(COOKIE.length+1);
      await sql(env,'DELETE FROM pq_sessions WHERE token_hash=?',await sha(token)).run();
      return json({ok:true},200,{'Set-Cookie':`${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`});
    }
    if(path==='cases')return request.method==='POST'?await createCase(request,env,user):await listCases(env,user);
    const match=path.match(/^cases\/([a-f0-9-]{36})(?:\/(payment|review|reply|document|notify))?$/);
    if(!match)fail(404,'Ruta no encontrada.');
    const c=await getCase(env,user,match[1]),action=match[2];
    if(request.method==='GET'&&!action)return json({case:await serializeCase(env,c)});
    if(request.method==='GET'&&action==='document'){
      if(c.status!=='document_ready')fail(404,'Documento no disponible.');
      const doc=await sql(env,'SELECT object_key FROM pq_documents WHERE case_id=?',c.id).first();
      if(!doc)fail(404,'Documento no disponible.');
      const object=await env.DOCUMENTS.get(doc.object_key);if(!object)fail(404,'Documento no disponible.');
      return new Response(object.body,{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="unmute-muestra-${c.id.slice(0,8)}.pdf"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
    }
    if(request.method==='POST'&&action==='notify'){
      if(user.role!=='doctor')fail(403,'Acceso profesional requerido.');
      await notifyCase(env,c.id,url.origin);return json({ok:true});
    }
    if(request.method==='POST'&&['payment','review','reply'].includes(action))return await caseAction(request,env,user,c,action,ctx);
    fail(405,'Método no permitido.');
  }catch(error){return json({error:error instanceof HttpError?error.message:'No pudimos completar la solicitud. Inténtalo nuevamente.'},error instanceof HttpError?error.status:500);}
}

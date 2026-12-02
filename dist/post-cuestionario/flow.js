import { questionnaire, statuses } from './contract.mjs';

const root = document.querySelector('#pq-root');
const view = document.querySelector('[data-pq-view]').dataset.pqView;
const key = 'unmute-post-questionnaire-demo-v1';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = value => new Date(value).toLocaleString('es-CL', {dateStyle:'medium', timeStyle:'short', timeZone:'America/Santiago'});
let state;
try { state = JSON.parse(sessionStorage.getItem(key)) || {}; } catch { state = {}; }
let config = {accountsEnabled:false}, remoteUser = null, remoteCases = [], step = 0, mode = 'demo', busy = false, filter = 'all';
let authPurpose = null, challengeId = null, selectedId = null;
const save = () => { try { sessionStorage.setItem(key, JSON.stringify(state)); } catch { /* The journey still works in memory. */ } };
const actions = {};
const action = (name, fn) => { actions[name] = fn; return name; };
const button = (label, name, secondary=false, extra='') => `<button type="button" class="pq-btn${secondary?' secondary':''}" data-action="${name}" ${extra}>${label}</button>`;
const nav = () => `<div class="pq-toolbar"><a class="pq-back" href="/tratamientos/herpes/">Herpes · volver al inicio</a><nav aria-label="Espacios de prueba"><a href="/mi-cuenta/">Mi cuenta</a><a href="/equipo-medico/">Espacio de la doctora</a></nav></div>`;
const badge = status => `<span class="pq-status ${esc(status)}">${esc(statuses[status] || status)}</span>`;
const current = () => mode === 'cloudflare' ? remoteCases.find(c => c.id === selectedId) || remoteCases[0] : state.case;
const answerList = c => `<dl class="pq-summary">${(c?.answers || []).map(a=>`<dt>${esc(a.question)}</dt><dd>${esc(a.answer)}</dd>`).join('')}</dl>`;
function render(html) {
  root.innerHTML = nav() + html;
  const h = root.querySelector('h1');
  if (h) { h.tabIndex = -1; h.focus({preventScroll:true}); }
  busy = false;
}
function showError(message) {
  root.querySelector('.pq-error')?.remove();
  const box = document.createElement('div'); box.className='pq-error'; box.role='alert'; box.textContent=message;
  root.querySelector('h1')?.after(box); busy=false;
  root.querySelectorAll('[data-loading]').forEach(b=>{b.disabled=false;b.removeAttribute('data-loading');});
}
async function api(path, method='GET', data) {
  const response = await fetch(`/api/${path}`, {method, credentials:'same-origin', headers: data ? {'Content-Type':'application/json'} : {}, body:data ? JSON.stringify(data):undefined});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No pudimos completar la solicitud. Inténtalo de nuevo.');
  return result;
}
root.addEventListener('click', async event => {
  const target = event.target.closest('[data-action]');
  if (!target || busy) return;
  try { await actions[target.dataset.action]?.(target); } catch (error) { showError(error.message); }
});
root.addEventListener('submit', async event => {
  const form = event.target.closest('[data-form]');
  if (!form) return;
  event.preventDefault(); if(busy) return;
  busy=true;
  const submit=form.querySelector('[type=submit]'); if(submit){submit.disabled=true;submit.dataset.loading='true';}
  try { await actions[form.dataset.form]?.(new FormData(form)); } catch(error) { showError(error.message); }
});

function questionPage() {
  const q = questionnaire.questions[step];
  const value = state.answers?.[q.id];
  render(`<div class="pq-narrow"><span class="eyebrow">HERPES · CUESTIONARIO DE PRUEBA</span><h1>Empecemos<br>por <em>escucharte.</em></h1><p>Imagina un caso ficticio para conocer el proceso.</p><div class="pq-progress" role="img" aria-label="Pregunta ${step+1} de 3">${[0,1,2].map(i=>`<span class="${i<=step?'is-done':''}"></span>`).join('')}</div><form data-form="question"><fieldset class="pq-question"><legend>${esc(q.label)}</legend>${q.options.map((option,i)=>`<label class="pq-option"><input type="radio" name="answer" value="${esc(option)}" ${option===value?'checked':''} required><span>${esc(option)}</span></label>`).join('')}</fieldset><div class="pq-actions">${step ? button('Volver',action('back',()=>{step--;questionPage();}),true):''}<button class="pq-btn" type="submit">${step===2?'Continuar a mi cuenta':'Continuar'}</button></div></form><p class="pq-fine">Estas tres preguntas son una prueba de navegación. No permiten diagnosticar ni decidir qué exámenes necesitas.</p></div>`);
  action('question', async data => {
    state.answers={...state.answers,[q.id]:data.get('answer')}; save();
    if(step<2){step++;questionPage();return;}
    if(state.answers.urgent!=='No'){urgentPage();return;}
    state.submissionId ||= crypto.randomUUID(); save();
    if(remoteUser?.role==='doctor'){throw new Error('Usa una cuenta de paciente de pruebas para enviar el cuestionario.');}
    if (remoteUser?.role==='patient') {mode='cloudflare';await submitCase();checkout();}
    else if(state.patient){await submitCase();checkout();}
    else authPage('patient');
  });
}
function urgentPage() {
  render(`<div class="pq-narrow pq-card"><span class="eyebrow">TU SALUD PRIMERO</span><h1>Busca atención<br><em>directa.</em></h1><p>En este caso de prueba, el recorrido se detiene antes del pago. Si realmente necesitas atención inmediata o no sabes si puedes esperar, busca orientación de un servicio de salud.</p><div class="pq-note">Esta demostración no evalúa urgencias ni entrega un diagnóstico.</div><div class="pq-actions">${button('Revisar mi respuesta',action('revise',()=>{step=2;questionPage();}),true)}<a class="pq-btn" href="/tratamientos/">Volver a tratamientos</a></div></div>`);
}
function authPage(role) {
  authPurpose=role;
  if(mode==='cloudflare' && config.accountsEnabled){emailPage(role);return;}
  render(`<div class="pq-layout"><div class="pq-card"><span class="eyebrow">${role==='doctor'?'ESPACIO DE LA DOCTORA':'TU ESPACIO EN UNMUTE'}</span><h1>${role==='doctor'?'Revisar y<br><em>acompañar.</em>':'Todo, en<br>tu <em>cuenta.</em>'}</h1><p>${role==='doctor'?'Prueba la bandeja de revisión con el caso ficticio de este navegador.':'Aquí podrás seguir tu solicitud y encontrar las respuestas de la doctora.'}</p><div class="pq-note">Modo demostración: esta cuenta es ficticia. No se crean credenciales ni se envían datos a un servidor.</div><dl class="pq-summary"><dt>Nombre de prueba</dt><dd>${role==='doctor'?'Doctora de demostración':'Paciente de prueba'}</dd><dt>Correo ficticio</dt><dd>${role==='doctor'?'doctora':'paciente'}@example.test</dd></dl><form data-form="demo-auth"><label class="pq-check"><input type="checkbox" required><span>Entiendo que es una demostración y usaré únicamente un caso inventado.</span></label><button class="pq-btn" type="submit">${role==='doctor'?'Entrar como doctora de prueba':'Crear cuenta de prueba y continuar'}</button></form>${config.accountsEnabled?`<div class="pq-actions">${button('Usar cuenta de pruebas en Cloudflare',action('cloud-auth',()=>{mode='cloudflare';emailPage(role);}),true)}</div>`:''}</div><aside class="pq-auth-aside"><span class="eyebrow">UN LUGAR PARA TODO</span><h2>${role==='doctor'?'Cada caso,<br>con <em>contexto.</em>':'Acompañarte,<br>paso a <em>paso.</em>'}</h2><ul><li>${role==='doctor'?'Revisa las respuestas originales.':'Consulta el estado de tu solicitud.'}</li><li>${role==='doctor'?'Pide información adicional.':'Responde las preguntas de la doctora.'}</li><li>${role==='doctor'?'Autoriza la respuesta cuando corresponda.':'Encuentra tus documentos en un solo lugar.'}</li></ul><p class="pq-fine">${role==='doctor'?'El acceso profesional real será restringido a cuentas autorizadas.':'El pago y el documento también son simulados.'}</p></aside></div>`);
  action('demo-auth', async()=>{
    mode='demo'; state[role==='doctor'?'doctor':'patient']=true; save();
    if(role==='doctor') doctorPage();
    else if(state.answers?.urgent==='No'){await submitCase();checkout();}
    else patientPage();
  });
}
function emailPage(role) {
  render(`<div class="pq-narrow pq-card"><span class="eyebrow">CUENTA DE PRUEBAS · CLOUDFLARE</span><h1>${role==='doctor'?'Acceso<br><em>profesional.</em>':'Tu cuenta,<br>sin <em>contraseña.</em>'}</h1><p>Te enviaremos un código de un solo uso. ${role==='doctor'?'El acceso requiere además la protección de Cloudflare Access.':'Si es tu primera vez, crearemos tu cuenta de pruebas al verificar tu correo.'}</p><form data-form="email"><label class="pq-field">Correo electrónico<input name="email" type="email" autocomplete="email" maxlength="254" required></label><label class="pq-check"><input type="checkbox" required><span>Acepto usar este entorno exclusivamente con casos ficticios.</span></label><button type="submit" class="pq-btn">Enviar código de acceso</button></form><div class="pq-actions">${button('Volver a la demostración local',action('local',()=>{mode='demo';authPage(role);}),true)}</div></div>`);
  action('email',async data=>{
    const result=await api('auth/request','POST',{email:data.get('email'),purpose:role});
    challengeId=result.challengeId;codePage(role);
  });
}
function codePage(role) {
  render(`<div class="pq-narrow pq-card"><span class="eyebrow">VERIFICA TU CORREO</span><h1>Revisa tu<br><em>bandeja.</em></h1><p>Si el acceso está disponible, recibirás un código válido por 10 minutos.</p><form data-form="code"><label class="pq-field">Código de 8 dígitos<input name="code" inputmode="numeric" pattern="[0-9]{8}" autocomplete="one-time-code" maxlength="8" required></label><button type="submit" class="pq-btn">Verificar y entrar</button></form><div class="pq-actions">${button('Cambiar correo o pedir otro código',action('resend',()=>emailPage(role)),true)}</div></div>`);
  action('code',async data=>{
    const result=await api('auth/verify','POST',{challengeId,code:data.get('code')}); remoteUser=result.user;mode='cloudflare';
    await loadCases();
    if(role==='doctor'){doctorPage();return;}
    if(state.answers?.urgent==='No'){await submitCase();checkout();}else patientPage();
  });
}
function payload() {
  return {submissionId:state.submissionId, questionnaireId:questionnaire.id, questionnaireVersion:questionnaire.version, isDemo:true,
    answers:questionnaire.questions.map(q=>({questionId:q.id,question:q.label,answer:state.answers[q.id]})),
    consent:{accepted:true,version:'demo-1'}};
}
async function submitCase() {
  if(mode==='cloudflare') {
    const result=await api('cases','POST',payload()); selectedId=result.case.id; await loadCases();
  } else if(!state.case || state.case.submissionId!==state.submissionId) {
    state.case={id:crypto.randomUUID(),...payload(),createdAt:new Date().toISOString(),status:'pending_payment',messages:[],events:[{label:'Cuestionario recibido',at:new Date().toISOString()}],patientName:'Paciente de prueba'}; save();
  }
  state.submitted=true; save();
}
async function loadCases() { const result=await api('cases');remoteCases=result.cases; }
async function changeCase(actionName, data={}) {
  if(mode==='cloudflare') {await api(`cases/${current().id}/${actionName}`,'POST',data);await loadCases();return;}
  const c=current(), at=new Date().toISOString();
  if(actionName==='payment'){if(c.status!=='pending_payment') return;c.status='in_review';c.events.push({label:'Pago simulado confirmado',at});}
  if(actionName==='review'){
    if(!['in_review','needs_information'].includes(c.status))throw new Error('El caso ya fue resuelto o todavía no está pagado.');
    c.status=data.decision;c.messages.push({author:'doctor',text:data.message,at});
    c.events.push({label:statuses[c.status],at});
  }
  if(actionName==='reply'){
    if(c.status!=='needs_information') throw new Error('La doctora no ha solicitado información adicional.');
    c.messages.push({author:'patient',text:data.message,at});c.status='in_review';c.events.push({label:'Respuesta del paciente recibida',at});
  }
  save();
}
function checkout() {
  const c=current(); if(!c){patientPage();return;} if(c.status!=='pending_payment'){patientPage();return;}
  render(`<div class="pq-heading"><span class="eyebrow">CUESTIONARIO RECIBIDO</span><h1>El siguiente paso,<br>con <em>claridad.</em></h1><p class="pq-lead">Una revisión de tus antecedentes para definir cómo continuar.</p></div><div class="pq-layout"><section class="pq-card"><h2>Antes de continuar</h2><p>La evaluación puede terminar en una orden, una solicitud de más información o una derivación a consulta. Completar el pago no garantiza una orden de exámenes.</p><ul class="pq-list"><li>Revisión de las respuestas por la doctora.</li><li>Respuesta disponible en tu cuenta.</li><li>Orden de exámenes, solo si corresponde.</li></ul><div class="pq-note">Esta es una prueba: el botón simula un pago. No solicita tarjetas ni realiza cargos. Los exámenes no están incluidos.</div><form data-form="pay"><label class="pq-check"><input type="checkbox" required><span>Entiendo el alcance de esta demostración.</span></label><button class="pq-btn" type="submit">Simular pago y enviar a revisión</button></form></section><aside class="pq-card"><h2>Resumen de prueba</h2><span class="pq-pill">HERPES · SOLICITUD DE ORIENTACIÓN</span><p class="pq-price" style="margin-top:24px">$0 <small>CLP · simulación</small></p><p class="pq-fine">El precio y el plazo del servicio real aún no están definidos.</p>${answerList(c)}</aside></div>`);
  action('pay',async()=>{await changeCase('payment');patientPage();});
}
function messages(c){return (c.messages||[]).map(m=>`<div class="pq-message"><small>${m.author==='doctor'?'Doctora de prueba':'Paciente de prueba'} · ${esc(date(m.at))}</small>${esc(m.text)}</div>`).join('');}
function patientPage() {
  const c=current();
  render(`<div class="pq-heading"><span class="eyebrow">MI CUENTA · ${mode==='cloudflare'?'ENTORNO CLOUDFLARE':'DEMOSTRACIÓN LOCAL'}</span><h1>Hola,<br><em>este es tu espacio.</em></h1><p>Tu solicitud y las respuestas, en un solo lugar.</p></div>${!c?`<div class="pq-card"><h2>Tu primera conversación empieza aquí.</h2><p>Aún no tienes solicitudes en este entorno.</p><div class="pq-actions"><a class="pq-btn" href="/tratamientos/herpes/cuestionario/">Comenzar cuestionario de Herpes</a></div></div>`:`<div class="pq-layout"><section><div class="pq-card"><div class="pq-case-row"><div><h2>Solicitud de Herpes</h2><p class="pq-fine">${esc(date(c.createdAt))} · ${esc(c.id.slice(0,8).toUpperCase())}</p></div>${badge(c.status)}</div><div class="pq-note">${({pending_payment:'Completa el pago simulado para enviar tu caso a revisión.',in_review:'Tu caso está pendiente de revisión. En esta prueba puedes abrir el espacio de la doctora para continuar.',needs_information:'La doctora necesita un poco más de información. Puedes responder aquí.',document_ready:'La doctora de prueba ha autorizado un documento de muestra.',referred:'La doctora de prueba ha indicado continuar mediante una consulta.'})[c.status]}</div>${messages(c)}${c.status==='pending_payment'?`<div class="pq-actions">${button('Continuar al pago simulado',action('checkout',checkout))}</div>`:''}${c.status==='needs_information'?`<form data-form="reply"><label class="pq-field">Tu respuesta de prueba<textarea name="message" required maxlength="2000" placeholder="Escribe información ficticia para probar la conversación."></textarea></label><button class="pq-btn" type="submit">Enviar respuesta</button></form>`:''}${c.status==='document_ready'?`<div class="pq-doc"><h3>Documento de muestra</h3><p>PDF de demostración. No es una orden médica válida.</p><div class="pq-actions">${button('Descargar PDF de muestra',action('download',downloadDocument))}</div></div>`:''}</div><div class="pq-card"><h2>Tus respuestas</h2>${answerList(c)}</div></section><aside class="pq-card"><h2>Así va tu solicitud</h2><ol class="pq-timeline">${(c.events||[]).map(e=>`<li class="complete"><strong>${esc(e.label)}</strong><span>${esc(date(e.at))}</span></li>`).join('')}</ol><div class="pq-actions">${button('Actualizar estado',action('refresh-patient',async()=>{if(mode==='cloudflare')await loadCases();patientPage();}),true)}</div></aside></div>`}<div class="pq-actions">${mode==='cloudflare'?button('Cerrar sesión',action('logout',logout),true):button('Cerrar cuenta de prueba',action('logout',()=>{state.patient=false;save();authPage('patient');}),true)}</div>${resetControl()}`);
  action('reply',async data=>{await changeCase('reply',{message:data.get('message')});patientPage();});
}
function doctorPage() {
  const cases=mode==='cloudflare'?remoteCases:state.case?[state.case]:[];
  const visible=cases.filter(c=>c.status!=='pending_payment' && (filter==='all'||c.status===filter));
  render(`<div class="pq-heading"><span class="eyebrow">ESPACIO DE LA DOCTORA · PRUEBA</span><h1>Escuchar.<br>Revisar. <em>Acompañar.</em></h1><p>Revisa cada caso antes de definir el siguiente paso.</p></div><div class="pq-toolbar"><span>${cases.filter(c=>c.status!=='pending_payment').length} solicitud(es) recibida(s)</span>${button('Actualizar bandeja',action('refresh-doctor',async()=>{if(mode==='cloudflare')await loadCases();doctorPage();}),true)}</div><div class="pq-inbox-tabs" role="group" aria-label="Filtrar solicitudes">${[['all','Todas'],['in_review','Por revisar'],['needs_information','Esperando respuesta'],['document_ready','Resueltas']].map(([id,label])=>`<button type="button" class="${filter===id?'active':''}" data-action="filter-${id}">${label}</button>`).join('')}</div>${visible.length?visible.map(c=>`<section class="pq-card pq-case-row"><div><span class="pq-pill">HERPES · CASO FICTICIO</span><h2 style="margin-top:18px">${esc(c.patientName || 'Paciente de prueba')}</h2><p class="pq-fine">${esc(c.id.slice(0,8).toUpperCase())} · ${esc(date(c.createdAt))}</p>${badge(c.status)}</div>${button('Abrir solicitud',action(`open-${c.id}`,()=>{selectedId=c.id;reviewPage();}))}</section>`).join(''):`<div class="pq-card"><h2>No hay solicitudes en esta vista.</h2><p>Completa el cuestionario y el pago simulado para probar la revisión.</p><div class="pq-actions"><a class="pq-btn" href="/tratamientos/herpes/cuestionario/">Probar el recorrido del paciente</a></div></div>`}<div class="pq-actions">${button('Salir del espacio de prueba',action('doctor-out',mode==='cloudflare'?logout:()=>{state.doctor=false;save();authPage('doctor');}),true)}</div>${resetControl()}`);
  for(const id of ['all','in_review','needs_information','document_ready'])action(`filter-${id}`,()=>{filter=id;doctorPage();});
}
function reviewPage() {
  const c=current(); if(!c){doctorPage();return;}
  const editable=['in_review','needs_information'].includes(c.status);
  render(`<div class="pq-heading"><span class="eyebrow">REVISIÓN INDIVIDUAL · CASO FICTICIO</span><h1>Primero,<br><em>el contexto.</em></h1><p>Solicitud ${esc(c.id.slice(0,8).toUpperCase())} · ${badge(c.status)}</p></div><div class="pq-layout"><section><div class="pq-card"><h2>Antecedentes recibidos</h2>${answerList(c)}<div class="pq-note">Cuestionario de demostración ${esc(questionnaire.version)}. No es un protocolo clínico validado. Esta vista no propone diagnósticos ni exámenes.</div></div><div class="pq-card"><h2>Conversación</h2>${messages(c)||'<p>Aún no hay mensajes.</p>'}</div></section><aside class="pq-card"><h2>Define el siguiente paso</h2>${editable?`<form data-form="review"><div class="pq-field"><label for="pq-decision">Acción</label><select id="pq-decision" name="decision"><option value="needs_information">Pedir información adicional</option><option value="document_ready">Autorizar documento de muestra</option><option value="referred">Derivar a consulta</option></select></div><label class="pq-field">Mensaje para el paciente<textarea name="message" required maxlength="2000" placeholder="Escribe una respuesta ficticia para probar el recorrido."></textarea></label><label class="pq-check"><input type="checkbox" required><span>He revisado las respuestas y confirmo esta acción de prueba.</span></label><button class="pq-btn" type="submit">Guardar y comunicar respuesta</button></form>`:'<p>Esta solicitud ya fue resuelta. La decisión y el historial se conservan.</p>'}<div class="pq-actions">${button('Volver a la bandeja',action('inbox',doctorPage),true)}</div></aside></div>${resetControl()}`);
  action('review',async data=>{await changeCase('review',{decision:data.get('decision'),message:data.get('message')});reviewPage();});
}
async function downloadDocument() {
  const c=current(); let blob;
  if(mode==='cloudflare') {
    const r=await fetch(`/api/cases/${c.id}/document`,{credentials:'same-origin'});
    if(!r.ok)throw new Error('El documento no está disponible para esta cuenta.');blob=await r.blob();
  }else{const {makeDemoPdf}=await import('./contract.mjs');blob=new Blob([makeDemoPdf(c.id)],{type:'application/pdf'});}
  const url=URL.createObjectURL(blob), a=document.createElement('a');a.href=url;a.download=`unmute-muestra-${c.id.slice(0,8)}.pdf`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function resetControl(){return `<button type="button" class="pq-link-btn pq-clear" data-action="reset">Borrar esta demostración del navegador</button>`;}
action('reset',()=>{state={};save();step=0;if(view==='questionnaire')questionPage();else if(view==='doctor')doctorPage();else patientPage();});
async function logout(){await api('auth/logout','POST',{});remoteUser=null;remoteCases=[];mode='demo';authPage(view==='doctor'?'doctor':'patient');}
async function init(){
  try{const response=await fetch('/api/config');if(response.ok && response.headers.get('content-type')?.includes('application/json'))config=await response.json();}catch{/* Static preview uses only explicit local demo data. */}
  if(config.accountsEnabled){try{const result=await api('auth/me');remoteUser=result.user;mode='cloudflare';await loadCases();}catch{/* An unauthenticated visitor can still use the local demo. */}}
  if(view==='questionnaire'){if(state.submitted){state.answers={};state.submissionId=crypto.randomUUID();state.submitted=false;save();}questionPage();return;}
  if(view==='doctor'){
    if(remoteUser?.role==='doctor'||(mode==='demo'&&state.doctor))doctorPage();
    else if(remoteUser){render('<div class="pq-card"><h1>Acceso profesional<br><em>restringido.</em></h1><p>Tu cuenta de paciente no tiene permisos para esta bandeja.</p><div class="pq-actions"><a class="pq-btn" href="/mi-cuenta/">Volver a mi cuenta</a></div></div>');}
    else authPage('doctor');
  }else if(remoteUser?.role==='doctor'){render('<div class="pq-card"><h1>Tu espacio<br><em>profesional.</em></h1><p>Esta cuenta corresponde al equipo médico.</p><div class="pq-actions"><a class="pq-btn" href="/equipo-medico/">Ir a la bandeja</a></div></div>');}
  else if(remoteUser||state.patient)patientPage();else authPage('patient');
}
init().catch(error=>showError(error.message));

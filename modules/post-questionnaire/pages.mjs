import fs from 'node:fs';
export function addPostQuestionnairePages(pages) {
  const assets = '<link rel="stylesheet" href="/post-cuestionario/flow.css">';
  pages.tratamientos = {
    title: 'Tratamientos', description: 'Conoce el recorrido de atención de Unmute.',
    body: `${assets}<section class="pq-catalog container"><span class="eyebrow">A TU RITMO, SIN JUICIOS</span><h1>Hablemos de<br>lo que te <em>pasa.</em></h1><p class="pq-lead">Un primer paso para sentirte acompañado/a.</p><div class="pq-treatment-grid"><a href="/tratamientos/herpes/" class="pq-treatment"><span class="pq-pill">RECORRIDO DE PRUEBA</span><div class="pq-flower" aria-hidden="true">✳</div><h2>Herpes</h2><p>Tus preguntas tienen un lugar.<br>Conoce cómo sería pedir orientación.</p><span class="pq-treatment-link">Conocer el proceso</span></a><div class="pq-next"><span class="eyebrow">ESTAMOS PREPARANDO MÁS</span><h2>Más formas<br>de <em>cuidarte.</em></h2><p>Por ahora puedes explorar el recorrido de Herpes con un caso ficticio.</p></div></div><p class="pq-fine">Demostración del servicio. No ofrece diagnóstico, tratamiento ni cobros reales.</p></section>`
  };
  pages['tratamientos/herpes'] = {
    title: 'Herpes · Empieza por tus preguntas', description: 'Prueba el recorrido de atención con tres preguntas y un caso ficticio.',
    body: `${assets}<section class="pq-landing container"><div><a class="pq-back" href="/tratamientos/">Volver a tratamientos</a><span class="eyebrow">HERPES · TE ESCUCHAMOS</span><h1>Hablarlo es<br>un buen<br><em>comienzo.</em></h1><p class="pq-lead">Cuéntanos qué te preocupa.<br>El siguiente paso lo damos contigo.</p><a href="/tratamientos/herpes/cuestionario/" class="button primary">Comenzar cuestionario</a><p class="pq-fine">3 preguntas de prueba · Sin cobros reales</p></div><aside class="pq-landing-card"><span class="pq-pill">ASÍ SERÁ TU RECORRIDO</span><h2>Un espacio<br>para <em>ti.</em></h2><ol class="pq-journey"><li><strong>Cuéntanos</strong><span>Responde unas preguntas a tu ritmo.</span></li><li><strong>Crea tu espacio</strong><span>Revisa tu solicitud en tu cuenta.</span></li><li><strong>Te acompañamos</strong><span>La doctora revisa y define cómo seguir.</span></li></ol><p class="pq-fine">Esta prueba usa un caso inventado. No ingreses información personal ni de salud real. Las tres preguntas no constituyen una evaluación médica.</p></aside></section>`
  };
  const routes = {
    'tratamientos/herpes/cuestionario': ['Cuestionario de prueba', 'questionnaire'],
    'mi-cuenta': ['Tu espacio en Unmute', 'patient'],
    'equipo-medico': ['Espacio de la doctora', 'doctor']
  };
  for (const [path, [title, view]] of Object.entries(routes)) pages[path] = {
    title, description: 'Recorrido de prueba de Unmute con casos ficticios.',
    body: `${assets}<section class="pq-app" data-pq-view="${view}"><div class="pq-demo-banner"><strong>Demostración</strong><span>Solo casos ficticios. Sin cobros ni documentos médicos válidos.</span></div><div id="pq-root" class="pq-root"><h1>${title}</h1><p>Cargando tu espacio…</p></div><noscript>Activa JavaScript para probar este recorrido.</noscript></section><script type="module" src="/post-cuestionario/flow.js"></script>`
  };
}
export function copyPostQuestionnaireAssets(out) {
  fs.mkdirSync(`${out}/post-cuestionario`, { recursive: true });
  fs.cpSync(new URL('./public/', import.meta.url), `${out}/post-cuestionario`, { recursive: true });
  fs.copyFileSync(new URL('./contract.mjs', import.meta.url), `${out}/post-cuestionario/contract.mjs`);
}

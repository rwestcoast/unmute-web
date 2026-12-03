
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const o=(v,l,fl)=>({v,l,fl});
const NO=o('no','Ninguno de estos');
const has=(a,id,v)=>(a[id]||[]).includes(v);
const LV={1:'Nota',2:'Teleconsulta',3:'Urgencia'};

function head(k){
  const P={
    itu:[[1,'Embarazo: cefadroxilo + urocultivo obligatorio y urocultivo de control; avisar a su equipo obstétrico'],[1,'Posible embarazo: solicitar test antes de indicar antibiótico']],
    flujo:[[1,'Embarazo: tratamiento tópico para hongos; metronidazol oral si vaginosis; informar en control prenatal'],[1,'Posible embarazo: considerarlo al elegir tratamiento']],
    herpes:[[1,'Embarazo: antiviral seguro; coordinar supresión desde las 36 semanas con su obstetra'],[1,'Posible embarazo: considerarlo al indicar antiviral']],
    its:[[1,'Embarazo: asegurar VIH, sífilis y hepatitis B (tamizaje prenatal)'],[1,'Posible embarazo: ofrecer test de embarazo']]}[k];
  const male={itu:[2,'ITU en hombres es complicada: teleconsulta y urocultivo'],flujo:[2,'Cuestionario diseñado para síntomas vaginales: teleconsulta']}[k];
  return [
    {id:'edad',s:'Edad',type:'num',q:'¿Qué edad tienes?',min:12,max:110,unit:'años',
     fd:'Menor de 18 → Presencial'+(k==='itu'?'; 65 o más → Nota':''),
     f:v=>v<18?[[2,'Menor de 18 años: teleconsulta con un adulto responsable']]:(k==='itu'&&v>=65?[[1,'65 años o más: menor umbral para pedir urocultivo']]:null)},
    {id:'sexo',s:'Sexo asignado al nacer',type:'one',q:'¿Cuál es tu sexo asignado al nacer?',help:'Lo preguntamos porque cambia qué exámenes y tratamientos son seguros para ti.',
     opts:[o('f','Femenino'),o('m','Masculino',male),o('x','Intersex'),o('n','Prefiero no decirlo')]},
    {id:'emb',s:'Embarazo',type:'one',q:'¿Estás embarazada o podrías estarlo?',c:'Si el sexo asignado no es masculino',show:a=>a.sexo!=='m',
     opts:[o('si','Sí',P[0]),o('nose','No lo sé',P[1]),o('no','No')]},
    {id:'lact',s:'Lactancia',type:'one',q:'¿Estás dando pecho?',c:'Si no está embarazada y el sexo asignado no es masculino',show:a=>a.sexo!=='m'&&a.emb!=='si',
     opts:[o('si','Sí',[1,'Lactancia: elegir fármacos compatibles']),o('no','No')]}
  ];
}
function tail(k){
  const inm=k==='its'?1:2;
  return [
    {id:'cron',s:'Condiciones de salud',type:'many',q:'¿Tienes alguna de estas condiciones de salud?',opts:[
      o('dm','Diabetes',[1,'Diabetes: considerarla en la elección y duración del tratamiento']),
      o('renal','Enfermedad de los riñones',[1,'Enfermedad renal: ajustar dosis']),
      o('hep','Enfermedad del hígado',[1,'Enfermedad hepática: revisar fármacos']),
      o('inm','Defensas bajas: VIH, cáncer en tratamiento, trasplante, o remedios que bajan las defensas (como corticoides por mucho tiempo)',[inm,inm===2?'Inmunosupresión: teleconsulta':'Inmunosupresión: considerarla al interpretar y tratar']),NO]},
    {id:'meds',s:'Medicamentos',type:'text',opt:1,q:'¿Qué remedios, anticonceptivos o suplementos tomas?',help:'Escribe los nombres si los sabes. Si no tomas nada, déjalo en blanco.'},
    {id:'alerg',s:'Alergias',type:'many',q:'¿Tienes alergia a alguno de estos medicamentos?',opts:[
      o('pen','Penicilina o amoxicilina'),o('cef','Cefalosporinas (como cefadroxilo o ceftriaxona)'),o('sulfa','Sulfas (cotrimoxazol o Bactrim)'),o('nitro','Nitrofurantoína (Macrodantina)'),o('fosfo','Fosfomicina (Monurol)'),
      o('metro','Metronidazol (Flagyl) o tinidazol'),o('azol','Fluconazol (pastilla para los hongos)'),o('acic','Aciclovir o valaciclovir (pastillas para el herpes)'),o('otra','Otro medicamento'),o('no','No tengo alergias a medicamentos')]},
    {id:'alergtx',s:'Otra alergia',type:'text',q:'¿A qué otro medicamento tienes alergia y qué te pasó?',c:'Si marcó “Otro medicamento”',show:a=>has(a,'alerg','otra')},
    {id:'contacto',s:'Contacto',type:'fields',q:'Último paso: <em>tus datos</em>',help:'Los necesitamos para tu receta u orden y para avisarte cuando tu médica revise el caso.',
     fields:[{id:'nombre',l:'Nombre completo',req:1,ac:'name'},{id:'rut',l:'RUT',req:1,ph:'12.345.678-9'},{id:'correo',l:'Correo electrónico',req:1,t:'email',ac:'email'},{id:'tel',l:'Teléfono (WhatsApp)',t:'tel',ac:'tel'},{id:'comuna',l:'Comuna'}],
     consent:'Confirmo que mis respuestas son verdaderas. Entiendo que esto no es un diagnóstico: el equipo médico las revisará y, si hace falta, me indicará una teleconsulta.'}
  ];
}

const FORMS={
itu:{t:'Infección urinaria',d:'Ardor al orinar, urgencia, ganas de ir a cada rato.',min:3,q:[
  {id:'sint',s:'Síntomas',type:'many',q:'¿Qué sientes?',help:'Marca todo lo que tengas.',
   fd:'Sin ardor, urgencia ni frecuencia → Presencial',
   f:v=>['dis','urg','pol'].some(x=>(v||[]).includes(x))?null:[[2,'Sin síntomas urinarios típicos: teleconsulta para evaluar otra causa']],
   opts:[o('dis','Ardor o dolor al orinar'),o('urg','Ganas urgentes de orinar'),o('pol','Orinar muy seguido y en poca cantidad'),o('sup','Dolor o presión bajo el ombligo'),o('hem','Sangre en la orina',[1,'Hematuria: control de orina post tratamiento']),o('olor','Orina turbia o con mal olor')]},
  {id:'dur',s:'Duración',type:'one',q:'¿Hace cuánto empezaron los síntomas?',opts:[o('h24','Menos de 24 horas'),o('d3','1 a 3 días'),o('d7','4 a 7 días'),o('mas','Más de 7 días',[1,'Síntomas de más de 7 días: urocultivo y evaluación'])]},
  {id:'alarma',s:'Signos de alarma',type:'many',q:'¿Tienes alguno de estos síntomas?',opts:[
    o('fie','Fiebre de 38 °C o más',[3,'Fiebre: posible infección renal (pielonefritis). Necesitas que te examinen hoy en un servicio de urgencia.']),
    o('esc','Escalofríos',[3,'Escalofríos: posible infección renal. Acude hoy a un servicio de urgencia.']),
    o('lum','Dolor en la espalda baja o en un costado',[3,'Dolor lumbar o de costado: posible infección renal. Acude hoy a un servicio de urgencia.']),
    o('vom','Náuseas o vómitos',[3,'Náuseas o vómitos con síntomas urinarios: posible infección renal. Acude hoy a un servicio de urgencia.']),NO]},
  {id:'gen',s:'Síntomas genitales',type:'many',q:'¿Y alguno de estos?',opts:[
    o('flu','Flujo vaginal distinto a lo habitual',[1,'Flujo anormal: menor probabilidad de cistitis; considerar vaginitis o ITS']),
    o('pic','Picazón o irritación genital',[1,'Picazón genital: considerar vaginitis']),
    o('ulc','Heridas, ampollas o úlceras genitales',[2,'Úlceras genitales: teleconsulta (herpes, sífilis)']),
    o('disp','Dolor en las relaciones sexuales',[1,'Dispareunia: considerar ITS o EPI']),NO]},
  {id:'rec',s:'Episodios previos',type:'one',q:'¿Has tenido infecciones urinarias antes?',opts:[
    o('pri','No, es la primera vez'),o('ant','Sí, pero hace más de 6 meses'),
    o('rec','2 o más en los últimos 6 meses, o 3 o más en un año',[1,'ITU recurrente: tratar + urocultivo; control por teleconsulta para estudio y prevención'])]},
  {id:'recien',s:'Tratamiento reciente',type:'one',q:'¿Te trataste una infección urinaria en las últimas 4 semanas?',opts:[o('si','Sí',[1,'ITU tratada hace menos de 4 semanas: posible falla o resistencia, pedir urocultivo']),o('no','No')]},
  {id:'comp',s:'Factores de complicación',type:'many',q:'¿Te pasa alguna de estas cosas?',opts:[
    o('son','Usas sonda para orinar',[2,'Sonda urinaria: ITU complicada']),
    o('cal','Tienes cálculos en los riñones, o te han dicho que tienes un problema en los riñones o la vejiga',[2,'Alteración de la vía urinaria: ITU complicada']),
    o('cir','Te operaron en el último mes (vejiga, riñones, útero u ovarios)',[2,'Cirugía reciente: teleconsulta']),
    o('hos','Estuviste hospitalizada/o en el último mes',[2,'Hospitalización reciente: riesgo de gérmenes resistentes']),NO]},
  {id:'tom',s:'Ya tomó',type:'text',opt:1,q:'¿Ya tomaste algo para esto?',help:'Por ejemplo, un antibiótico, un remedio para el dolor o jugo de arándano. Si no, déjalo en blanco.'}
]},
flujo:{t:'Flujo, picazón u olor',d:'Hongos, vaginosis bacteriana y otros cambios del flujo.',min:4,q:[
  {id:'nota',s:'Lo que nota',type:'many',q:'¿Qué notas distinto?',help:'Marca todo lo que tengas.',opts:[
    o('abun','Más flujo de lo habitual'),o('gru','Flujo blanco y grumoso, como quesillo'),o('gris','Flujo gris o blanco, fluido'),
    o('ama','Flujo amarillo o verdoso',[1,'Flujo amarillo-verdoso: considerar tricomonas u otra ITS; ofrecer test']),
    o('olor','Olor fuerte, como a pescado'),o('pic','Picazón en la vulva (la parte de afuera)'),o('ard','Ardor, o la zona roja o hinchada'),o('dis','Ardor al orinar')]},
  {id:'dur',s:'Duración',type:'one',q:'¿Hace cuánto lo notas?',opts:[o('d3','Menos de 3 días'),o('d7','3 a 7 días'),o('w2','1 a 2 semanas'),o('mas','Más de 2 semanas',[1,'Más de 2 semanas de evolución: considerar cultivo'])]},
  {id:'alarma',s:'Signos de alarma',type:'many',q:'¿Tienes alguno de estos síntomas?',
   fd:'Dolor pélvico + fiebre → Urgencia',
   f:v=>(v||[]).includes('pel')&&(v||[]).includes('fie')?[[3,'Dolor pélvico con fiebre: posible enfermedad inflamatoria pélvica. Necesitas que te examinen hoy en un servicio de urgencia.']]:null,
   opts:[
    o('pel','Dolor en la parte baja del abdomen o la pelvis',[2,'Dolor pélvico: descartar EPI en teleconsulta']),
    o('fie','Fiebre',[2,'Fiebre: teleconsulta']),
    o('san','Sangrado fuera de la regla o después de las relaciones',[2,'Sangrado anormal: teleconsulta']),
    o('ulc','Heridas o úlceras genitales',[2,'Úlceras genitales: teleconsulta (herpes, sífilis)']),
    o('disp','Dolor en las relaciones sexuales',[1,'Dispareunia: considerar ITS o EPI']),NO]},
  {id:'ev',s:'Eventos recientes',type:'many',q:'¿Te pasó algo de esto recientemente?',opts:[
    o('par','Parto, pérdida o aborto en las últimas 6 semanas',[2,'Puerperio o post aborto: teleconsulta']),
    o('diu','Te pusieron una T de cobre u otro DIU en el último mes',[2,'DIU reciente: descartar infección en teleconsulta']),
    o('proc','Te hicieron otro examen o procedimiento ginecológico en el último mes (biopsia, legrado u otro)',[2,'Procedimiento reciente: teleconsulta']),
    o('atb','Tomaste antibióticos en el último mes',[1,'Antibiótico reciente: favorece candidiasis']),NO]},
  {id:'riesgo',s:'Pareja nueva',type:'one',q:'En los últimos 3 meses, ¿has tenido una pareja sexual nueva o más de una?',opts:[o('si','Sí',[1,'Riesgo de ITS: ofrecer test de clamidia, gonorrea y tricomonas']),o('no','No'),o('nd','Prefiero no decirlo')]},
  {id:'prev',s:'Episodios previos',type:'one',q:'¿Te ha pasado antes?',opts:[
    o('nun','Nunca'),o('igual','Sí, me lo diagnosticaron y se siente igual'),
    o('rec','Sí, 4 o más veces en el último año',[1,'Vulvovaginitis recurrente: tratar episodio + cultivo; mantención en teleconsulta de control'])]},
  {id:'trat',s:'Tratamiento previo',type:'one',q:'En las últimas 2 semanas, ¿usaste óvulos, cremas o pastillas para esto?',opts:[
    o('sinm','Sí, y no mejoré',[1,'Sin respuesta a tratamiento: sin empírico, examen de flujo']),
    o('volv','Sí, mejoré pero volvió',[1,'Recaída precoz: considerar cultivo']),o('no','No')]}
]},
herpes:{t:'Llagas o ampollas',d:'Heridas, ampollitas o ardor en los genitales o la boca, aunque no sepas qué es.',min:3,q:[
  {id:'sit',s:'Motivo',type:'one',q:'¿Qué te está pasando?',help:'No necesitas saber qué es. Muchas personas tienen herpes sin saberlo, y otras causas se ven parecido.',opts:[
    o('ahora','Tengo llagas, ampollitas o heridas ahora'),
    o('horm','Siento hormigueo, ardor o picazón donde antes me salieron ampollitas',[1,'Pródromo: momento ideal para iniciar antiviral si se confirma herpes']),
    o('vuelven','Me salen ampollitas que vuelven cada cierto tiempo y quiero que dejen de salir'),
    o('par','Mi pareja tiene herpes o le salen ampollitas, y quiero orientación',[1,'Consulta por pareja: consejería y ofrecer test de ITS'])]},
  {id:'zona',s:'Zona',type:'many',q:'¿Dónde están?',c:'Si tiene lesiones o molestias ahora',show:a=>a.sit==='ahora'||a.sit==='horm',opts:[
    o('gen','Genitales'),o('ana','Zona anal o entre los glúteos'),o('lab','Labios o boca'),
    o('ojo','Cerca del ojo o en el ojo',[3,'Lesiones en o cerca del ojo: riesgo para la visión. Acude hoy a un servicio de urgencia.']),o('otra','Otra zona')]},
  {id:'asp',s:'Aspecto',type:'many',q:'¿Cómo se ven?',help:'Marca lo que más se parezca.',c:'Si tiene lesiones ahora',show:a=>a.sit==='ahora',opts:[
    o('ves','Ampollitas pequeñas con líquido, agrupadas'),
    o('ulc','Heridas abiertas o costritas'),
    o('chan','Una sola herida redonda, firme, que no duele',[2,'Úlcera única indolora: descartar sífilis primaria; teleconsulta y serología']),
    o('verr','Verrugas o bultitos de piel',[2,'Lesiones verrucosas: probable VPH, no herpes; teleconsulta']),
    o('fol','Granitos con pus o pelitos encarnados',[1,'Probable foliculitis; confirmar en teleconsulta con foto o video']),
    o('ns','No sé describirlo',[1,'Lesión no caracterizada: teleconsulta por video'])]},
  {id:'dol',s:'Dolor',type:'one',q:'¿Te duelen o arden?',c:'Si tiene lesiones ahora',show:a=>a.sit==='ahora',opts:[o('si','Sí, duelen, arden o pican'),o('no','No duelen',[1,'Lesión indolora: menos sugerente de herpes, descartar sífilis'])]},
  {id:'vez',s:'Episodios previos',type:'one',q:'¿Te había pasado antes?',c:'Si tiene lesiones o molestias ahora',show:a=>a.sit==='ahora'||a.sit==='horm',opts:[
    o('pri','No, es la primera vez',[1,'Probable primer episodio: teleconsulta por video, PCR de la lesión y ofrecer test de ITS completo']),
    o('misma','Sí, en la misma zona'),o('otra','Sí, pero en otra zona')]},
  {id:'dx',s:'Diagnóstico previo',type:'one',q:'¿Algún médico te dijo que era herpes?',c:'Si ya le había pasado antes o consulta por brotes que vuelven',show:a=>a.sit==='vuelven'||a.vez==='misma'||a.vez==='otra',opts:[
    o('ex','Sí, con un examen'),o('vis','Sí, solo mirándolo'),
    o('no','No, nunca me lo han diagnosticado',[1,'Episodios recurrentes sin diagnóstico: confirmar con PCR de lesión en el próximo brote'])]},
  {id:'ini',s:'Inicio',type:'one',q:'¿Hace cuánto aparecieron?',c:'Si tiene lesiones ahora',show:a=>a.sit==='ahora',opts:[
    o('h72','Hace menos de 3 días'),o('d5','Hace 3 a 5 días'),
    o('mas','Hace más de 5 días',[1,'Más de 5 días: menor beneficio del antiviral salvo lesiones nuevas'])]},
  {id:'alarma',s:'Signos de alarma',type:'many',q:'¿Tienes alguno de estos síntomas?',c:'Si tiene lesiones o molestias ahora',show:a=>a.sit==='ahora'||a.sit==='horm',opts:[
    o('cef','Dolor de cabeza intenso o el cuello rígido',[3,'Dolor de cabeza intenso o cuello rígido: hay que descartar meningitis. Acude hoy a un servicio de urgencia.']),
    o('ori','No puedes orinar o te cuesta mucho',[3,'Retención urinaria: necesitas atención hoy en un servicio de urgencia.']),
    o('ext','Muchas heridas o se están extendiendo',[2,'Lesiones extensas: teleconsulta']),
    o('fie','Fiebre o malestar general, como un resfrío',[1,'Síntomas sistémicos: frecuentes en el primer episodio, controlar evolución']),NO]},
  {id:'frec',s:'Episodios al año',type:'one',q:'¿Cuántas veces al año te salen?',c:'Si ya le había pasado antes o consulta por brotes que vuelven',show:a=>a.sit==='vuelven'||a.vez==='misma'||a.vez==='otra',opts:[
    o('1','1 vez o menos'),o('2','2 a 5 veces'),o('6','6 o más veces',[1,'6 o más episodios al año: candidata/o a terapia supresiva'])]},
  {id:'antiv',s:'Tratamientos previos',type:'one',q:'¿Has tomado pastillas para esto alguna vez?',help:'Por ejemplo, aciclovir o valaciclovir.',c:'Salvo si consulta por su pareja',show:a=>a.sit!=='par',opts:[
    o('bien','Sí, y me fueron bien'),o('mal','Sí, pero me cayeron mal',[1,'Efectos adversos previos a antivirales: revisar']),o('no','No, o no me acuerdo')]},
  {id:'charla',s:'Orientación pareja',type:'one',q:'¿Te gustaría orientación para hablar de esto con tu pareja?',opts:[o('si','Sí'),o('no','No por ahora')]}
]},
its:{t:'Examen de infecciones sexuales',d:'VIH, sífilis, clamidia y otras. Te ayudamos a elegir cuáles hacerte, aunque no tengas síntomas.',min:4,q:[
  {id:'mot',s:'Motivo',type:'many',q:'¿Por qué quieres hacerte un test?',help:'Marca todo lo que aplique.',opts:[
    o('rut','Control de rutina'),o('nue','Tengo una pareja nueva'),
    o('pit','A mi pareja le diagnosticaron una infección sexual',[1,'Contacto de ITS: considerar tratamiento del contacto sin esperar resultado']),
    o('sc','Tuve relaciones sin condón'),o('cr','Se rompió o se salió el condón'),o('sin','Tengo síntomas'),
    o('nc','Tuve una relación sexual sin mi consentimiento',[3,'Lo que pasó no es tu culpa y mereces atención. Ve hoy a la urgencia de un hospital público: ahí la profilaxis de VIH (PEP) es gratuita en tu caso, y también pueden darte tratamiento preventivo de otras ITS, anticoncepción de emergencia y, si tú lo decides, registrar lo ocurrido. Orientación: Fono 1455.'])]},
  {id:'expo',s:'Última exposición',type:'one',q:'¿Hace cuánto fue la relación que te preocupa?',c:'Salvo si el único motivo es control de rutina',show:a=>(a.mot||[]).some(x=>x!=='rut'),
   fd:'Menos de 72 h + sin condón/condón roto → receta de PEP con revisión prioritaria; ≤5 días → nota anticoncepción de emergencia; ventana → nota de repetir test',
   f:(v,a)=>{const risky=['sc','cr','nc'].some(x=>has(a,'mot',x)),r=[];
     if(v==='h72'&&risky&&!has(a,'mot','nc'))r.push([1,'Exposición de riesgo hace menos de 72 h: revisión PRIORITARIA para emitir PEP lo antes posible']);
     if((v==='h72'||v==='d5')&&risky&&a.sexo!=='m')r.push([1,'Considerar anticoncepción de emergencia (hasta 5 días post-exposición)']);
     if(['h72','d5','d14'].includes(v))r.push([1,'Período de ventana: PCR de clamidia/gonorrea confiable desde ~2 semanas; repetir VIH y sífilis a las 6 semanas y a los 3 meses']);
     if(v==='w6')r.push([1,'Repetir VIH y sífilis a los 3 meses de la exposición']);
     return r},
   opts:[o('h72','Menos de 72 horas'),o('d5','3 a 5 días'),o('d14','6 a 14 días'),o('w6','2 a 6 semanas'),o('mas','Más de 6 semanas')]},
  {id:'sin',s:'Síntomas',type:'many',q:'¿Tienes alguno de estos síntomas?',opts:[
    o('sec','Flujo distinto, o líquido o pus que sale del pene',[1,'Secreción: considerar tratamiento sindromático']),o('dis','Ardor al orinar'),
    o('ulc','Heridas, llagas o verrugas en los genitales o el ano',[2,'Lesiones genitales: teleconsulta y PCR de lesión']),
    o('pel','Dolor en la parte baja del abdomen o en los testículos',[2,'Dolor pélvico o testicular: descartar EPI u orquiepididimitis en teleconsulta']),
    o('piel','Manchas en la piel, también en las palmas de las manos o las plantas de los pies',[1,'Exantema palmoplantar: descartar sífilis secundaria']),
    o('gri','Fiebre o malestar como de gripe',[1,'Síndrome febril: considerar infección aguda por VIH']),NO]},
  {id:'prac',s:'Prácticas',type:'many',q:'¿Qué tipo de relaciones sexuales has tenido?',help:'Nos ayuda a saber dónde tomar la muestra. Es confidencial.',opts:[
    o('vag','Vaginal'),o('anr','Anal, recibiendo penetración'),o('ora','Sexo oral (hacerlo)'),o('ins','Penetrar con tu pene'),o('nd','Prefiero no decirlo')]},
  {id:'vih',s:'Último test de VIH',type:'one',q:'¿Cuándo fue tu último test de VIH?',opts:[o('nun','Nunca me he hecho uno'),o('m6','Hace menos de 6 meses'),o('m12','Hace 6 a 12 meses'),o('mas','Hace más de un año')]},
  {id:'vac',s:'Vacunas',type:'many',q:'¿Qué vacunas tienes?',opts:[o('hb','Hepatitis B'),o('vph','Virus papiloma (VPH)'),o('ns','No lo sé'),o('ning','Ninguna de estas')]},
  {id:'prep',s:'PrEP',type:'one',q:'¿Te interesa saber de una pastilla que previene el VIH? Se llama PrEP.',opts:[o('si','Sí',[1,'Interés en PrEP: consejería y derivación']),o('ya','Ya la tomo',[1,'Usuaria/o de PrEP: coordinar controles trimestrales']),o('no','No por ahora')]}
]}
};
for(const k in FORMS)FORMS[k].all=[...FORMS[k].q,...head(k),...tail(k)];

const RULES=`<h3>Reglas de receta y exámenes</h3><ul>
<li><b>Todas:</b> 100% virtual. Urgencia → servicio de urgencia, no se emite nada. Teleconsulta → agenda videollamada y paga la teleconsulta; receta después de la llamada. Si “No lo sé” embarazo → test de embarazo.</li><li><b>Embarazo:</b> se trata en línea. ITU → cefadroxilo + urocultivo y urocultivo de control. Hongos → clotrimazol óvulos. Vaginosis → metronidazol. Herpes → valaciclovir.</li><li><b>Recurrencias:</b> se trata el episodio + cultivo, y se propone control por teleconsulta.</li>
<li><b>Infección urinaria:</b> nitrofurantoína 100 mg c/12 h × 5 días → si alergia o enfermedad renal, fosfomicina 3 g dosis única → si alergia, cefadroxilo 500 mg c/12 h × 7 días. Fenazopiridina 200 mg c/8 h × 2 días (no si enfermedad renal). Tratada hace &lt;4 semanas → fosfomicina. Urocultivo si embarazo, recurrente, tratada hace &lt;4 semanas, &gt;7 días, ≥65 años, diabetes o teleconsulta.</li>
<li><b>Flujo:</b> olor a pescado o flujo gris → metronidazol 500 mg c/12 h × 7 días (alergia: clindamicina crema 2% × 7 noches). Flujo grumoso o picazón sin olor → fluconazol 150 mg dosis única (alergia: nistatina óvulos × 14 noches). Mixto, amarillo-verdoso o atípico → sin receta; Gram, cultivo de hongos y PCR de Trichomonas. Pareja nueva → PCR clamidia y gonorrea.</li>
<li><b>Llagas o ampollas:</b> primer episodio → valaciclovir 1 g c/12 h × 7 días + PCR de lesión + VIH y VDRL. Recurrente genital → valaciclovir 500 mg c/12 h × 3 días. Solo labial → valaciclovir 2 g c/12 h × 1 día. ≥6 episodios/año con diagnóstico → supresión 500 mg/día × 6 meses. Lesión atípica (única indolora, verrugas, granitos) → sin receta, teleconsulta.</li>
<li><b>Infecciones sexuales:</b> panel según prácticas y vacunas. Condón roto o sin condón hace 3–5 días → levonorgestrel 1,5 mg (y ofrecer DIU de cobre). Contacto de ITS → nota de tratamiento expedito.</li></ul>`;
let S={},view='home';
const vis=q=>!q.show||q.show(S.a);
const F=()=>FORMS[S.k];
const cur=()=>F().all[S.i];

function flagsOf(q,a){
  const v=a[q.id];let out=[];
  if(q.opts&&v!==undefined)(q.type==='many'?v:[v]).forEach(s=>{const op=q.opts.find(x=>x.v===s);if(op&&op.fl)out.push(op.fl)});
  if(q.f&&v!==undefined){const r=q.f(v,a);if(r)out=out.concat(r)}
  return out;
}
const allFlags=()=>F().all.filter(vis).flatMap(q=>flagsOf(q,S.a));

function shown(q){
  const v=S.a[q.id];
  if(q.type==='one')return q.opts.find(x=>x.v===v)?.l;
  if(q.type==='many')return v.map(s=>q.opts.find(x=>x.v===s)?.l).join('; ');
  if(q.type==='num')return v+' '+q.unit;
  if(q.type==='text')return v||'—';
  if(q.type==='fields')return q.fields.map(f=>f.l+': '+(v[f.id]||'—')).join(' · ');
}
function panel(){
  const a=S.a,p=['VIH (test de 4ª generación)','Sífilis (VDRL o RPR y prueba treponémica)'],s=[];
  if(has(a,'prac','vag'))s.push('vaginal');if(has(a,'prac','anr'))s.push('rectal');if(has(a,'prac','ora'))s.push('faríngea');
  if(has(a,'prac','ins')||!s.length)s.push(a.sexo==='m'?'orina de primer chorro':'vaginal autotomada');
  p.push('Clamidia y gonorrea por PCR: muestra '+[...new Set(s)].join(', '));
  if(a.sexo!=='m')p.push('Tricomonas (PCR)');
  if(!has(a,'vac','hb'))p.push('Hepatitis B (HBsAg y anti-HBs)');
  p.push('Hepatitis C (una vez en la vida o si hay riesgo)');
  if(has(a,'sin','ulc'))p.push('PCR de lesión (herpes y sífilis) en consulta');
  return p;
}
function maxLv(){return S.stop?3:Math.max(0,...allFlags().map(x=>x[0]))}
function plan(){
  const a=S.a,k=S.k,mx=maxLv(),rx=[],lab=[],nt=[],al=a.alerg||[],renal=has(a,'cron','renal');
  const A=v=>al.includes(v);
  if(mx>=3)return {rx,lab,nt:['Derivada a urgencia: sin receta ni orden online.']};
  if(a.emb==='nose')lab.push('Test de embarazo (β-hCG en sangre u orina)');
  if(k==='itu'){
    const emb=a.emb==='si';
    if(mx>=2||emb||a.rec==='rec'||a.recien==='si'||a.dur==='mas'||a.edad>=65||has(a,'cron','dm'))lab.push('Urocultivo con antibiograma');
    if(mx<2){
      if(emb){if(!A('cef'))rx.push(['Cefadroxilo 500 mg','1 cápsula cada 12 horas por 7 días.']);else if(!A('fosfo'))rx.push(['Fosfomicina trometamol 3 g','1 sobre disuelto en medio vaso de agua, dosis única, de noche y con la vejiga vacía.']);else nt.push('Embarazo con alergias a primera línea: definir en teleconsulta.');nt.push('Embarazo: urocultivo de control 1 a 2 semanas después del tratamiento.')}
      else if(a.recien==='si'){if(!A('fosfo'))rx.push(['Fosfomicina trometamol 3 g','1 sobre disuelto en medio vaso de agua, dosis única, de noche y con la vejiga vacía.']);else if(!A('cef'))rx.push(['Cefadroxilo 500 mg','1 cápsula cada 12 horas por 7 días.']);nt.push('Tratada hace menos de 4 semanas: se cambió de antibiótico; ajustar según urocultivo.')}
      else if(!A('nitro')&&!renal)rx.push(['Nitrofurantoína (macrocristales) 100 mg','1 cápsula cada 12 horas por 5 días, con comida.']);
      else if(!A('fosfo'))rx.push(['Fosfomicina trometamol 3 g','1 sobre disuelto en medio vaso de agua, dosis única, de noche y con la vejiga vacía.']);
      else if(!A('cef'))rx.push(['Cefadroxilo 500 mg','1 cápsula cada 12 horas por 7 días.']);
      else nt.push('Alergia a las opciones de primera línea: definir antibiótico en consulta.');
      if(!renal&&!emb&&rx.length)rx.push(['Fenazopiridina 200 mg','1 comprimido cada 8 horas por 2 días si hay mucho ardor. Tiñe la orina de color naranjo.']);
      if(renal)nt.push('Enfermedad renal: se evitó nitrofurantoína y fenazopiridina; confirmar función renal.');
    }
  }
  if(k==='flujo'){
    const n=a.nota||[],h=v=>n.includes(v);
    const cand=h('gru')||(h('pic')&&!h('olor')&&!h('gris')),vb=h('olor')||h('gris'),tri=h('ama');
    const dudoso=(cand&&vb)||tri||(!cand&&!vb)||a.trat==='sinm',emb=a.emb==='si',rec=a.prev==='rec';
    if(dudoso||mx>=2)lab.push('Flujo vaginal: Gram (Nugent), cultivo de hongos y PCR de Trichomonas');
    else if(rec&&cand)lab.push('Cultivo de hongos con identificación de especie (flujo vaginal)');
    if(a.riesgo==='si'||tri)lab.push('PCR de Chlamydia trachomatis y Neisseria gonorrhoeae (muestra vaginal)');
    if(mx<2&&!dudoso){
      if(vb){if(!A('metro'))rx.push(['Metronidazol 500 mg','1 comprimido cada 12 horas por 7 días. No tomar alcohol durante el tratamiento.']);
        else rx.push(['Clindamicina crema vaginal 2%','1 aplicador (5 g) en la vagina, de noche, por 7 noches.'])}
      if(cand&&emb){if(!A('azol'))rx.push(['Clotrimazol óvulos 100 mg','1 óvulo en la vagina, de noche, por 7 noches.']);else rx.push(['Nistatina óvulos 100.000 UI','1 óvulo en la vagina, de noche, por 14 noches.'])}
      else if(cand&&rec&&!A('azol')){rx.push(['Fluconazol 150 mg','1 cápsula cada 3 días, 3 dosis en total (día 1, 4 y 7).']);nt.push('Candidiasis recurrente: evaluar mantención semanal en teleconsulta de control.')}
      else if(cand){if(!A('azol'))rx.push(['Fluconazol 150 mg','1 cápsula, dosis única.']);
        else rx.push(['Nistatina óvulos 100.000 UI','1 óvulo en la vagina, de noche, por 14 noches.'])}
    }
    if(dudoso&&mx<2)nt.push('Cuadro mixto o atípico: sin tratamiento empírico, esperar resultado del flujo.');
  }
  if(k==='herpes'){
    const asp=a.asp||[],atip=['chan','verr','fol'].some(v=>asp.includes(v)),les=a.sit==='ahora'||a.sit==='horm';
    const dxOk=a.dx==='ex'||a.dx==='vis',labial=(a.zona||[]).length===1&&has(a,'zona','lab');
    if(les&&(a.vez==='pri'||a.dx==='no'||asp.includes('ns')))lab.push('PCR de virus herpes simple 1 y 2 (muestra de la lesión)');
    if(a.vez==='pri'||asp.includes('chan')||asp.includes('verr'))lab.push('VIH (4ª generación) y VDRL o RPR');
    if(A('acic'))nt.push('Alergia a aciclovir/valaciclovir: definir en consulta.');
    else if(mx<2&&!atip){
      if(les){
        if(a.vez==='pri')rx.push(['Valaciclovir 1 g','1 comprimido cada 12 horas por 7 días (extender a 10 si no cicatriza).']);
        else if(labial)rx.push(['Valaciclovir 1 g','2 comprimidos cada 12 horas, solo por 1 día.']);
        else rx.push(['Valaciclovir 500 mg','1 comprimido cada 12 horas por 3 días.']);
      }
      if(a.frec==='6'&&dxOk)rx.push(['Valaciclovir 500 mg (supresión)','1 comprimido al día por 6 meses; luego reevaluar.']);
      else if(a.sit==='vuelven'&&dxOk)rx.push(['Valaciclovir 500 mg (para tener a mano)','Al primer hormigueo: 1 comprimido cada 12 horas por 3 días.']);
      if(a.sit==='vuelven'&&!dxOk)nt.push('Sin diagnóstico confirmado: tomar PCR en el próximo episodio antes de indicar supresión.');
      if(renal&&rx.length)nt.push('Enfermedad renal: ajustar dosis de valaciclovir según TFG.');
    }
    if(atip)nt.push('Lesión no sugerente de herpes: sin antiviral; definir en teleconsulta si corresponde.');
  }
  if(k==='its'){
    lab.push(...panel());
    const risky=['sc','cr'].some(v=>has(a,'mot',v));
    if(isPep()&&mx<2){
      rx.push(['Tenofovir disoproxilo 300 mg / emtricitabina 200 mg','1 comprimido al día por 28 días. Empieza hoy, lo antes posible.']);
      rx.push(['Dolutegravir 50 mg','1 comprimido al día por 28 días, junto con el anterior.']);
      lab.push('Basales PEP: creatinina, HBsAg y anti-HBs');
      if(renal)nt.push('Enfermedad renal: confirmar clearance de creatinina antes de tenofovir (ajustar si < 60 ml/min).');
    }
    if(risky&&(a.expo==='h72'||a.expo==='d5')&&a.sexo!=='m'&&a.emb!=='si'&&mx<2){
      rx.push(['Levonorgestrel 1,5 mg','1 comprimido, dosis única, lo antes posible.']);
      if(a.expo==='d5')nt.push('Entre 72 h y 5 días el levonorgestrel es menos eficaz: ofrecer DIU de cobre como alternativa.');
    }
    if(isPep())nt.push('PEP: revisión prioritaria; confirmar riesgo de la exposición antes de emitir. TAR por 28 días. Exámenes basales: VIH, VHB, VHC, sífilis y creatinina; test de embarazo si corresponde. Controles de VIH a las 6 semanas y 3 meses.');
    if(has(a,'mot','pit'))nt.push('Contacto de ITS: si es clamidia, doxiciclina 100 mg cada 12 h por 7 días (azitromicina 1 g si embarazo); si es gonorrea, ceftriaxona 500 mg IM (inyección en un centro de salud o vacunatorio).');
  }
  if(mx>=2)nt.push('Requiere teleconsulta: receta y órdenes se ajustan después de la videollamada.');
  return {rx,lab:[...new Set(lab)],nt};
}
function docs(){
  const p=plan(),c=S.a.contacto||{},hoy=new Date().toLocaleDateString('es-CL'),
    pac=`<div class="pac"><span><b>Paciente:</b> ${esc(c.nombre||'—')}</span><span><b>RUT:</b> ${esc(c.rut||'—')}</span><span><b>Edad:</b> ${S.a.edad??'—'} años</span><span><b>Fecha:</b> ${hoy}</span></div>`,
    firma='<div class="firma"><span>Médica/o tratante</span><span>RUT</span><span>Firma</span></div>';
  let h='';
  if(p.rx.length)h+=`<div class="doc"><div class="dh"><b>unmute<span>.</span></b><span>Receta médica · borrador</span></div>${pac}<p class="rp">Rp.</p><ol>${p.rx.map(r=>`<li><b>${r[0]}</b><br>${r[1]}</li>`).join('')}</ol>${firma}</div>`;
  if(p.lab.length)h+=`<div class="doc"><div class="dh"><b>unmute<span>.</span></b><span>Orden de exámenes · borrador</span></div>${pac}<ol>${p.lab.map(x=>`<li>${x}</li>`).join('')}</ol>${firma}</div>`;
  if(p.nt.length)h+=`<ul class="flags">${p.nt.map(x=>`<li><span class="lv lv1">Nota</span><span>${x}</span></li>`).join('')}</ul>`;
  return h||'<p class="help">Sin receta ni exámenes sugeridos.</p>';
}
function summary(){
  const L=['unmute. · '+F().t,'Fecha: '+new Date().toLocaleString('es-CL'),''];
  F().all.filter(vis).forEach(q=>{if(S.a[q.id]!==undefined)L.push(q.s+': '+shown(q))});
  const fl=allFlags();
  if(fl.length){L.push('','Alertas:');fl.forEach(x=>L.push('['+LV[x[0]]+'] '+x[1]))}
  const P=plan();
  if(P.rx.length){L.push('','Receta (borrador):');P.rx.forEach((r,i)=>L.push((i+1)+'. '+r[0]+': '+r[1]))}
  if(P.lab.length){L.push('','Orden de exámenes (borrador):');P.lab.forEach(x=>L.push('- '+x))}
  if(P.nt.length){L.push('','Notas:');P.nt.forEach(x=>L.push('- '+x))}
  return L.join('\n');
}
const CLP=n=>'$'+n.toLocaleString('es-CL');
const PLAZO='en menos de 24 horas';
const SHOP={
  itu:{p:14990,tag:'El más pedido',time:'3 min',inc:['Revisión por médica ginecóloga','Receta electrónica si corresponde','Urocultivo si lo necesitas','Chat con tu médica por 7 días']},
  flujo:{p:14990,time:'4 min',inc:['Revisión por médica ginecóloga','Receta electrónica para hongos o vaginosis','Examen de flujo si hace falta','Chat con tu médica por 7 días']},
  herpes:{p:14990,time:'3 min',inc:['Revisión por médica ginecóloga','Receta para el brote o para prevenirlos','Orden de PCR si hay que confirmar','Chat con tu médica por 7 días']},
  its:{p:12990,time:'4 min',inc:['Orden de exámenes según tu caso','Revisión de tus resultados','Indicaciones si algo sale alterado','Chat con tu médica por 7 días']}
};
const APARTE=k=>k==='its'?'Los exámenes se pagan aparte en el laboratorio que elijas, según tu previsión.':'Los remedios se compran aparte, en la farmacia que prefieras.';
const SECS=['Síntomas','Sobre ti','Tu salud','Tus datos'];
for(const k in FORMS){const q=FORMS[k].q.length,h=head(k).length;FORMS[k].all.forEach((x,i)=>x.sec=i<q?0:i<q+h?1:x.type==='fields'?3:2)}

function start(k){S={k,a:{},i:0,hist:[],urg:null,stage:'q',stop:false};S.i=F().all.findIndex(vis);view='form';render()}

function top(){
  const t=$('#top');
  if(view==='form'&&S.stage!=='done')t.innerHTML=`<a class="logo" href="#tratamientos">unmute<span>.</span></a><span class="sp"></span><span class="chip">${F().t}</span>`;
  else t.innerHTML=`<a class="logo" href="/">unmute<span>.</span></a><span class="sp"></span><a class="toplink" href="/">Volver al sitio</a><a class="toplink" href="#revision">Revisión clínica</a>`;
}

function home(){
  return `<section class="hero"><div><h1>Salud íntima, <em>resuelta en línea</em></h1>
  <p class="lead">Cuéntanos qué sientes. Al final te mostramos qué puede ser, tu tratamiento y tus exámenes, y una ginecóloga lo confirma ${PLAZO}. Sin sala de espera.</p></div>
  <div class="dra"><span class="av">FB</span><span><b>Dra. Florencia Brito</b><br>Ginecóloga-obstetra · revisa cada evaluación</span></div></section>
  <div class="grid">${Object.entries(FORMS).map(([k,f])=>`<a class="card" href="#${k}">${SHOP[k].tag?`<span class="tagx">${SHOP[k].tag}</span>`:''}
    <span class="t">${f.t}</span><span class="d">${f.d}</span><span class="pr"><span>${k==='its'?'Termina con tu orden de exámenes':'Termina con tu tratamiento y receta'}</span></span>
    <span class="go"><span>Empezar</span><span>${SHOP[k].time} →</span></span></a>`).join('')}</div>
  <section class="how">
    <div><i>1</i><b>Cuéntanos</b><p>Parte por tus síntomas. Unas pocas preguntas, una a la vez.</p></div>
    <div><i>2</i><b>Ve tu resultado</b><p>Qué puede ser, tu tratamiento y tus exámenes. Recién ahí decides si seguir.</p></div>
    <div><i>3</i><b>Una médica lo confirma</b><p>Una ginecóloga revisa tu caso ${PLAZO} y te envía tu receta electrónica u orden.</p></div>
  </section>
  <section class="col" style="margin:0;max-width:720px"><h3>Preguntas frecuentes</h3>
    <details class="faq"><summary>¿Cuánto cuesta?</summary><p>Responder no cuesta nada. Al final ves qué tienes, tu tratamiento y tus exámenes, y recién ahí el valor de la evaluación. Tú decides si seguir.</p></details>
    <details class="faq"><summary>¿Los remedios están incluidos?</summary><p>No. Los compras en la farmacia que elijas con tu receta electrónica, y los exámenes se hacen en el laboratorio que prefieras.</p></details>
    <details class="faq"><summary>¿Y si mi caso necesita más que un cuestionario?</summary><p>Te lo decimos al final y puedes agendar ahí mismo una teleconsulta por videollamada con tu médica. Todo es en línea.</p></details>
    <details class="faq"><summary>¿Quién ve mis respuestas?</summary><p>Solo el equipo médico que revisa tu caso.</p></details>
  </section>`;
}


function question(){
  const q=cur(),v=S.a[q.id],steps=F().all.filter(vis),pos=F().all.slice(0,S.i+1).filter(vis).length;
  const secPos=SECS.map((_,n)=>{const st=steps.filter(x=>x.sec===n),d=st.filter(x=>F().all.indexOf(x)<S.i).length+(q.sec===n?1:0);return st.length?Math.round(d/st.length*100):(n<q.sec?100:0)});
  let body='';
  if(q.opts)body=`<div class="opts" role="group">${q.opts.map(op=>{const on=q.type==='one'?v===op.v:(v||[]).includes(op.v);
    return `<button type="button" class="opt${on?' on':''}" data-v="${op.v}" aria-pressed="${on}"><span class="box ${q.type}"></span><span>${op.l}</span></button>`}).join('')}</div>`;
  else if(q.type==='num')body=`<div class="num"><input id="in" type="number" inputmode="numeric" min="${q.min}" max="${q.max}" value="${v??''}" aria-label="${q.s}"><span>${q.unit}</span></div>`;
  else if(q.type==='text')body=`<textarea id="in" aria-label="${q.s}">${esc(v||'')}</textarea>`;
  else body=`<div style="margin-top:20px">`+q.fields.map(f=>`<label class="f">${f.l}${f.req?'':' <span class="small">(opcional)</span>'}<input id="f_${f.id}" type="${f.t||'text'}" autocomplete="${f.ac||'off'}" placeholder="${f.ph||''}" value="${esc((v||{})[f.id]||'')}"></label>`).join('')
    +`<label class="chk"><input type="checkbox" id="f_ok" ${(v||{}).ok?'checked':''}><span>${q.consent}</span></label></div>`;
  const last=pos===steps.length;
  return `<div class="col"><button class="back" id="back">‹ Atrás</button>
  <div class="prog">${SECS.map((s,n)=>`<div class="${n===q.sec?'on':''}" style="--w:${secPos[n]}%">${s}</div>`).join('')}</div>
  <div class="step"><h2 class="q">${q.q}</h2>${q.help?`<p class="help">${q.help}</p>`:''}${body}<div class="err" id="err" role="alert"></div></div>
  <div class="foot"><button class="btn pri wide" id="next">${last?'Ir al resumen':'Continuar'}</button></div></div>`;
}

function dxOf(){
  const a=S.a,p=plan();
  if(S.k==='itu')return a.emb==='si'?{t:'Infección urinaria en el embarazo',d:'Tus síntomas son típicos de una infección de la vejiga. En el embarazo se trata con un antibiótico seguro para tu guagua y se confirma con un urocultivo.'}:(a.rec==='rec'||a.recien==='si')?{t:'Infección urinaria que se repite',d:'Tus síntomas son típicos de una infección de la vejiga. Como se ha repetido, te tratamos ahora y pedimos un urocultivo para elegir bien si vuelve.'}:{t:'Infección urinaria baja (cistitis)',d:'Tus síntomas son típicos de una infección de la vejiga sin señales de complicación. Se trata bien con un antibiótico corto.'};
  if(S.k==='flujo'){const n=a.nota||[],h=v=>n.includes(v),cand=h('gru')||(h('pic')&&!h('olor')&&!h('gris')),vb=h('olor')||h('gris');
    if(p.rx.length&&cand&&!vb)return{t:'Candidiasis vaginal (hongos)',d:'El flujo grumoso y la picazón son típicos de una infección por hongos. Es muy común y no es una infección de transmisión sexual.'};
    if(p.rx.length&&vb&&!cand)return{t:'Vaginosis bacteriana',d:'El olor fuerte y el flujo gris o fluido son típicos de un desequilibrio de las bacterias de la vagina. Es muy común y se trata con antibiótico.'};
    return{t:'Hay que confirmar la causa',d:'Tus síntomas pueden deberse a más de una causa. Con un examen de flujo sabremos cuál es y te indicaremos el tratamiento exacto.'}}
  if(S.k==='herpes'){
    if(a.sit==='par')return{t:'Orientación para parejas',d:'Te explicamos cómo cuidarte, cómo reducir el contagio y qué exámenes te conviene hacer.'};
    if(a.sit==='vuelven')return{t:'Episodios que se repiten',d:'Por lo que cuentas, es probable que sea herpes recurrente. Hay tratamientos para tener menos brotes y más cortos.'};
    if(a.vez==='pri')return{t:'Probable primer episodio de herpes',d:'Las lesiones que describes son compatibles con herpes. Conviene confirmarlo con un examen de la lesión mientras empiezas el tratamiento.'};
    return{t:'Brote de herpes',d:'Lo que describes es compatible con un nuevo brote. Mientras antes empiezas el tratamiento, más corto suele ser.'}}
  const sx=(a.sin||[]).some(x=>x!=='no');
  if(isPep())return{t:'Todavía puedes prevenir el VIH',d:'Como fue hace menos de 72 horas, puedes tomar un tratamiento que previene el VIH (PEP). Mientras antes empiece, mejor funciona: tu médica revisa tu caso con prioridad y te envía la receta lo antes posible.'};
  return{t:sx?'Chequeo de infecciones sexuales con síntomas':'Chequeo de infecciones sexuales',d:'Según lo que nos contaste, estos son los exámenes que te recomendamos. Muchas infecciones no dan síntomas, por eso chequearse es cuidarse.'};
}
const TELE={dur:'20 minutos',inc:['Videollamada con médica ginecóloga','Receta electrónica y órdenes después de la llamada','Chat con tu médica por 7 días']};
function slots(){
  const d=[],t=new Date();let x=new Date(t.getFullYear(),t.getMonth(),t.getDate());
  while(d.length<6){x=new Date(x.getFullYear(),x.getMonth(),x.getDate()+1);if(x.getDay()!==0)d.push(x)}
  return d;
}
const HORAS=['09:00','10:30','12:00','17:00','18:30','20:00'];
const fdia=x=>x.toLocaleDateString('es-CL',{weekday:'short',day:'numeric',month:'short'});
function isPep(){const a=S.a;return S.k==='its'&&a.expo==='h72'&&['sc','cr'].some(v=>has(a,'mot',v))&&!has(a,'mot','nc')}
function hoyHoras(){const d=new Date(),h=[];let m=Math.ceil((d.getHours()*60+d.getMinutes()+45)/30)*30;while(h.length<6&&m<=23*60){h.push(String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'));m+=30}return h.length?h:['Lo antes posible']}
function tele(){
  const c=S.a.contacto||{},n=esc((c.nombre||'').split(' ')[0]),ds=slots(),pep=isPep();
  if(S.dia==null)S.dia=0;
  if(pep)return `<div class="col step"><button class="back" id="back">‹ Atrás</button>
  <p class="small" style="margin:0 0 6px">Tu evaluación${n?', '+n:''}</p>
  <h2>Necesitas una teleconsulta <em>hoy</em></h2>
  <p class="lead">Como fue hace menos de 72 horas, todavía puedes recibir un tratamiento que previene el VIH (PEP). Funciona mejor mientras antes empiece, así que te damos prioridad: tu médica te ve hoy por videollamada y, si corresponde, te deja la receta al tiro.</p>
  <h3>Elige tu hora de hoy</h3>
  <div class="hours">${hoyHoras().map(h=>`<button class="slot${S.hora===h?' on':''}" data-h="${h}">${h}</button>`).join('')}</div>
  <p class="small">Horarios de ejemplo: aquí se conecta tu agenda real.</p>
  <h3>Lo que pagas</h3><div class="pcard order" style="margin-top:0">
  <div class="row"><span>Teleconsulta prioritaria (hoy)</span><b>Por definir</b></div>
  <ul class="inc"><li>Videollamada hoy con médica</li><li>Receta de PEP si corresponde</li><li>Orden de exámenes de control</li><li>Seguimiento durante el tratamiento</li></ul>
  <div class="row tot"><span>Total</span><b>$ —</b></div></div>
  <p class="small">Los remedios se compran aparte en la farmacia que prefieras. Si ninguna hora de hoy te sirve, ve hoy mismo a una urgencia: no esperes a mañana.</p>
  <div class="err" id="err" role="alert"></div>
  <div class="foot"><button class="btn pri wide" id="book">Agendar hoy y pagar</button>
  <p class="small center" style="margin:10px 0 0">Prototipo: precio por definir y pago sin conectar. No se cobra nada.</p></div></div>`;
  return `<div class="col step"><button class="back" id="back">‹ Atrás</button>
  <p class="small" style="margin:0 0 6px">Tu evaluación${n?', '+n:''}</p>
  <h2>Tu caso necesita una <em>teleconsulta</em></h2>
  <p class="lead">Por lo que nos contaste, tu médica necesita conversar contigo por videollamada antes de indicarte un tratamiento. Es desde tu casa y dura unos ${TELE.dur}.</p>
  <h3>Elige tu hora</h3>
  <div class="days">${ds.map((x,i)=>`<button class="slot${S.dia===i?' on':''}" data-d="${i}">${fdia(x)}</button>`).join('')}</div>
  <div class="hours">${HORAS.map(h=>`<button class="slot${S.hora===h?' on':''}" data-h="${h}">${h}</button>`).join('')}</div>
  <p class="small">Horarios de ejemplo: aquí se conecta tu agenda real.</p>
  <h3>Lo que pagas</h3><div class="pcard order" style="margin-top:0">
  <div class="row"><span>Teleconsulta ginecológica (${TELE.dur})</span><b>Por definir</b></div>
  <ul class="inc">${TELE.inc.map(x=>`<li>${x}</li>`).join('')}</ul>
  <div class="row tot"><span>Total</span><b>$ —</b></div></div>
  <div class="err" id="err" role="alert"></div>
  <div class="foot"><button class="btn pri wide" id="book">Agendar y pagar</button>
  <p class="small center" style="margin:10px 0 0">Prototipo: precio por definir y pago sin conectar. No se cobra nada.</p></div></div>`;
}
function pay(){
  const f=F(),p=plan(),d=dxOf(),c=S.a.contacto||{},n=esc((c.nombre||'').split(' ')[0]);
  return `<div class="col step"><button class="back" id="back">‹ Atrás</button>
  <p class="small" style="margin:0 0 6px">Tu evaluación${n?', '+n:''}</p>
  <h2>${d.t}</h2><p class="lead">${d.d}</p>
  ${p.rx.length?`<h3>Tu tratamiento</h3><div class="pcard" style="margin-top:0"><ul class="inc" style="margin:0">${p.rx.map(r=>`<li><span><b>${r[0]}</b><br><span class="small">${r[1]}</span></span></li>`).join('')}</ul></div>`:''}
  ${p.lab.length?`<h3>Tus exámenes</h3><div class="pcard" style="margin-top:0"><ul class="inc" style="margin:0">${p.lab.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:''}
  ${isPep()?'<p class="alert l2" style="margin:18px 0 0;padding:16px"><b>Revisión prioritaria.</b> Tu caso pasa primero en la fila. Si no recibes tu receta en las próximas horas, ve hoy mismo a una urgencia: no esperes a mañana.</p>':''}<p class="small" style="margin-top:14px">Una médica ginecóloga revisa tus respuestas y confirma esta indicación antes de emitir tu ${p.rx.length?'receta electrónica':'orden'}${p.rx.length&&p.lab.length?' y tu orden de exámenes':''}. ${APARTE(S.k)}</p>
  <h3>Lo que pagas</h3><div class="pcard order" style="margin-top:0">
  <div class="row"><span>Evaluación médica: ${f.t}</span><b>Por definir</b></div>
  <ul class="inc">${SHOP[S.k].inc.map(x=>`<li>${x}</li>`).join('')}</ul>
  <div class="row tot"><span>Total</span><b>$ —</b></div></div>
  <div class="foot"><button class="btn pri wide" id="paybtn">Confirmar y pagar</button>
  <p class="small center" style="margin:10px 0 0">Prototipo: precio por definir y pago sin conectar. No se cobra nada.</p></div></div>`;
}

function done(){
  const mx=maxLv(),c=S.a.contacto||{},n=esc((c.nombre||'').split(' ')[0]),its=S.k==='its'&&!isPep();
  let h;
  if(mx>=3)h=`<div class="alert l3"><h2>Necesitas atención <em>hoy</em></h2><p>Por lo que nos contaste, esto no puede esperar a una evaluación en línea. Sigue las indicaciones que te dimos y, si te sientes muy mal, llama al <b>SAMU 131</b>. No se realizó ningún cobro.</p></div>`;
  else if(mx===2)h=`<div class="check"><svg width="30" height="30" viewBox="0 0 20 20"><path d="M5 10.5l3.2 3.2L15 6.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <h2>Teleconsulta <em>agendada</em></h2><p class="lead">${n?n+', t':'T'}e esperamos ${(S.booked||'').startsWith('hoy')?'':'el '}<b>${esc(S.booked||'')}</b>. Te enviaremos el link de la videollamada${c.correo?' a '+esc(c.correo):''}.</p>
    <ul class="tl"><li class="ok"><b>Hora agendada</b><span>${esc(S.booked||'')}</span></li>
    <li class="now"><b>Tu médica revisa tus respuestas</b><span>Antes de la llamada, para aprovechar el tiempo.</span></li>
    <li><b>Videollamada</b><span>Desde tu celular o computador, con el link que te llega por correo.</span></li>
    <li><b>Receta y órdenes</b><span>Te llegan por correo apenas termina la llamada.</span></li></ul>`;
  else h=`<div class="check"><svg width="30" height="30" viewBox="0 0 20 20"><path d="M5 10.5l3.2 3.2L15 6.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <h2>¡Listo${n?', '+n:''}!</h2><p class="lead">Tu médica revisará tu evaluación y te avisaremos${c.correo?' a '+esc(c.correo):''} apenas confirme tu ${S.k==='its'?'orden':'tratamiento'}.</p>
    <ul class="tl"><li class="ok"><b>Respuestas recibidas</b><span>Ahora</span></li>
    <li class="now"><b>Revisión médica</b><span>${isPep()?'Con prioridad, en las próximas horas':PLAZO[0].toUpperCase()+PLAZO.slice(1)}. Si necesita algo más, te escribe por chat.</span></li>
    <li><b>${its?'Orden de exámenes':'Receta electrónica'}</b><span>${its?'Te llega por correo para llevarla al laboratorio.':'Te llega por correo y la ves con tu ClaveÚnica en recetaelectronica.minsal.cl.'}</span></li>
    <li><b>${its?'Resultados':'Retiras en tu farmacia'}</b><span>${its?'Tu médica los revisa y te indica qué hacer.':'La que te quede más cerca.'}</span></li></ul>`;
  const fl=allFlags();
  return `<div class="col step">${h}
  <details class="clin"><summary>Vista médica (solo equipo unmute.)</summary>
  <h3>Alertas</h3>${fl.length?`<ul class="flags">${fl.map(x=>`<li><span class="lv lv${x[0]}">${LV[x[0]]}</span><span>${x[1]}</span></li>`).join('')}</ul>`:'<p class="small">Sin alertas.</p>'}
  <h3>Receta y exámenes</h3><p class="small">Borradores según las respuestas: revisar, ajustar y emitir con firma en el sistema de receta electrónica.</p>${docs()}
  <h3>Resumen</h3><pre class="sum" id="sum">${esc(summary())}</pre>
  <button class="btn sec" id="copy">Copiar resumen</button></details>
  <div class="foot"><a class="btn sec wide" href="#tratamientos">Volver al inicio</a></div></div>`;
}

function urgent(){
  return `<div class="col step"><div class="alert l3"><h2>Necesitas atención <em>hoy</em></h2>
  <ul class="flags">${S.urg.map(m=>`<li>${m}</li>`).join('')}</ul>
  <p>Si te sientes muy mal o en riesgo, llama al <b>SAMU 131</b> o ve al servicio de urgencia más cercano. No se realizó ningún cobro.</p></div>
  <div class="foot" style="display:grid;gap:10px"><button class="btn pri wide" id="ok">Entendido</button><button class="btn sec wide" id="chg">Me equivoqué, cambiar respuesta</button></div></div>`;
}

function review(){
  return `<div class="rv"><h1>Revisión <em>clínica</em></h1><p class="lead">Todas las preguntas, cuándo aparecen y qué alerta genera cada respuesta. Para validar antes de publicar.</p>${RULES}
  ${Object.values(FORMS).map(f=>`<h3>${f.t}</h3><ol>${f.all.map(q=>`<li><b>${q.q.replace(/<[^>]+>/g,'')}</b>${q.c?`<div class="c">${q.c}</div>`:''}
    ${q.opts?`<ul>${q.opts.map(op=>`<li>${op.l}${op.fl?` → <span class="lv lv${op.fl[0]}">${LV[op.fl[0]]}</span> ${op.fl[1]}`:''}</li>`).join('')}</ul>`:''}
    ${q.fd?`<ul><li>Regla: ${q.fd}</li></ul>`:''}</li>`).join('')}</ol>`).join('')}</div>`;
}

function render(){
  top();const app=$('#app');
  if(view==='home'){app.innerHTML=home();return}
  if(view==='rev'){app.innerHTML=review();return}
  if(S.urg){app.innerHTML=urgent();
    $('#chg').onclick=()=>{S.urg=null;render()};
    $('#ok').onclick=()=>{S.urg=null;S.stop=true;S.stage='done';render()};return}
  if(S.stage==='tele'){app.innerHTML=tele();$('#back').onclick=()=>{S.stage='q';render()};
    app.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{S.dia=+b.dataset.d;render()});
    app.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{S.hora=b.dataset.h;render()});
    $('#book').onclick=()=>{if(!S.hora){$('#err').textContent='Elige una hora para seguir.';return}S.booked=(isPep()?'hoy':fdia(slots()[S.dia]))+', '+S.hora;S.stage='done';render();scrollTo(0,0)};return}
  if(S.stage==='pay'){app.innerHTML=pay();$('#back').onclick=()=>{S.stage='q';render()};$('#paybtn').onclick=()=>{S.stage='done';render();scrollTo(0,0)};return}
  if(S.stage==='done'){app.innerHTML=done();
    $('#copy').onclick=async e=>{try{await navigator.clipboard.writeText(summary());e.target.textContent='Copiado'}catch(_){const r=document.createRange();r.selectNodeContents($('#sum'));const s=getSelection();s.removeAllRanges();s.addRange(r);e.target.textContent='Selecciona y copia'}};return}
  const q=cur();app.innerHTML=question();
  app.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
    const x=b.dataset.v;
    if(q.type==='one'){S.a[q.id]=x;app.querySelectorAll('.opt').forEach(y=>{const on=y===b;y.classList.toggle('on',on);y.setAttribute('aria-pressed',on)});$('#err').textContent='';return}
    let arr=[...(S.a[q.id]||[])];const excl=['no','ning','nd','ns'];
    if(arr.includes(x))arr=arr.filter(y=>y!==x);else if(excl.includes(x))arr=[x];else arr=arr.filter(y=>!excl.includes(y)).concat(x);
    S.a[q.id]=arr;app.querySelectorAll('.opt').forEach(y=>{const on=arr.includes(y.dataset.v);y.classList.toggle('on',on);y.setAttribute('aria-pressed',on)});$('#err').textContent='';
  });
  $('#back').onclick=back;if($('#next'))$('#next').onclick=next;
  const inp=$('#in');if(inp){inp.focus({preventScroll:true});if(q.type==='num')inp.onkeydown=e=>{if(e.key==='Enter')next()}}
}
function collect(q){
  const err=m=>{$('#err').textContent=m;return false};
  if(q.type==='one')return S.a[q.id]?true:err('Elige una opción para seguir.');
  if(q.type==='many')return (S.a[q.id]||[]).length?true:err('Marca al menos una opción.');
  if(q.type==='num'){const n=Number($('#in').value);if(!Number.isInteger(n)||n<q.min||n>q.max)return err('Escribe una edad válida.');S.a[q.id]=n;return true}
  if(q.type==='text'){const t=$('#in').value.trim();if(!t&&!q.opt)return err('Cuéntanos un poco para seguir.');S.a[q.id]=t;return true}
  const r={};q.fields.forEach(f=>r[f.id]=$('#f_'+f.id).value.trim());r.ok=$('#f_ok').checked;
  S.a[q.id]=r;
  for(const f of q.fields)if(f.req&&!r[f.id])return err('Falta: '+f.l.toLowerCase()+'.');
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.correo))return err('Revisa tu correo electrónico.');
  if(!/^\d{1,2}\.?\d{3}\.?\d{3}-?[\dkK]$/.test(r.rut))return err('Revisa tu RUT (por ejemplo 12.345.678-9).');
  if(!r.ok)return err('Necesitamos tu confirmación para enviar.');
  return true;
}
function next(){
  if(view!=='form'||S.stage!=='q'||S.urg)return;
  const q=cur();if(!collect(q))return;
  for(const step of F().all){
    if(!vis(step))delete S.a[step.id];
  }
  const u=flagsOf(q,S.a).filter(x=>x[0]===3).map(x=>x[1]);
  if(u.length){S.urg=u;render();scrollTo(0,0);return}
  const all=F().all;let j=S.i+1;while(j<all.length&&!vis(all[j]))j++;
  if(j>=all.length)S.stage=maxLv()>=3?'done':maxLv()===2?'tele':'pay';else{S.hist.push(S.i);S.i=j}
  render();scrollTo(0,0);
}
function back(){
  const q=cur();if(['fields','text','num'].includes(q.type)){try{collect(q)}catch(e){}}
  if(!S.hist.length){location.hash='tratamientos';return}
  S.i=S.hist.pop();render();scrollTo(0,0);
}
function route(){
  const h=location.hash.slice(1) || (/^\/(its|cuestionario-its)\/?$/.test(location.pathname) ? 'its' : 'tratamientos');
  if(Object.hasOwn(FORMS,h)){if(S.k!==h||view!=='form')start(h);else render()}
  else{view=h==='revision'?'rev':'home';render()}
  scrollTo(0,0);
}
addEventListener('hashchange',route);
route();
}

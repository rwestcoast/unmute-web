export const questionnaire = {
  id: 'herpes-demo', version: '1.0', isDemo: true,
  questions: [
    { id: 'reason', label: '¿Qué te gustaría consultar?', options: ['Es la primera vez que me pasa', 'Ya me ha pasado antes', 'Quiero resolver una duda'] },
    { id: 'onset', label: '¿Desde cuándo notas el cambio?', options: ['Hoy o ayer', 'Hace unos días', 'Hace más de una semana', 'No tengo molestias ahora'] },
    { id: 'urgent', label: '¿Consideras que necesitas atención inmediata?', options: ['No', 'Sí', 'No estoy seguro/a'] }
  ]
};
export const statuses = {
  pending_payment: 'Pendiente de pago', in_review: 'En revisión médica',
  needs_information: 'Necesita tu respuesta', document_ready: 'Documento disponible', referred: 'Derivada a consulta'
};
export function validateSubmission(input) {
  if (!input || input.questionnaireId !== questionnaire.id || input.questionnaireVersion !== questionnaire.version || input.isDemo !== true) return false;
  if (typeof input.submissionId !== 'string' || !/^[a-zA-Z0-9-]{16,80}$/.test(input.submissionId)) return false;
  if (!input.consent || input.consent.version !== 'demo-1' || input.consent.accepted !== true) return false;
  if (!Array.isArray(input.answers) || input.answers.length !== 3) return false;
  if (!questionnaire.questions.every(q => input.answers.filter(a => a.questionId === q.id && a.question === q.label && q.options.includes(a.answer)).length === 1)) return false;
  // This brief demonstration has no clinical protocol. Uncertain/urgent cases do not enter payment.
  return input.answers.find(a => a.questionId === 'urgent').answer === 'No';
}

export function makeDemoPdf(caseId) {
  // A valid, deliberately nonclinical, ASCII PDF. No names, signatures or exam instructions.
  const safeId = String(caseId).replace(/[^a-zA-Z0-9-]/g, '').slice(0,80);
  const lines = ['UNMUTE - DOCUMENTO DE DEMOSTRACION', 'SIN VALIDEZ MEDICA', '', `Caso ficticio: ${safeId}`, '', 'Esta muestra permite probar la descarga privada.', 'No contiene diagnosticos, examenes ni tratamientos.', 'No es una receta ni una orden medica.'];
  const stream = `BT /F1 15 Tf 50 780 Td ${lines.map((s,i)=>`${i?'0 -28 Td ':''}(${s}) Tj`).join('\n')} ET`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let pdf = '%PDF-1.4\n', offsets = [0];
  objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=`${i+1} 0 obj\n${obj}\nendobj\n`;});
  const start = pdf.length;
  pdf+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(o=>`${String(o).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

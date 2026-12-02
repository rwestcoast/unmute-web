# Unmute: flujo posterior al cuestionario

Rama: `cuestionario-listo`. Base: `main`. Esta entrega es un entorno de prueba, no un servicio clínico habilitado.

## Recorrido entregado

`/tratamientos/` → `/tratamientos/herpes/` → `/tratamientos/herpes/cuestionario/` (3 preguntas) → cuenta de prueba → pago simulado → bandeja de la doctora → mensaje y PDF de muestra.

- `/mi-cuenta/`: estado, respuestas originales, conversación y descarga del documento de muestra.
- `/equipo-medico/`: bandeja, filtros, revisión, solicitud de más información, derivación y autorización de un PDF ficticio.
- El modo local usa exclusivamente `sessionStorage` para un caso ficticio y no crea credenciales. Nunca ingresar datos reales. Borrar la demostración elimina la información del navegador, no los registros del servidor.
- El modo Cloudflare usa correo verificado con OTP, sesiones HttpOnly y registros en D1. La cuenta pública siempre es de paciente. La doctora debe estar provisionada en D1 y acceder desde una aplicación Cloudflare Access protegida.
- El PDF dice SIN VALIDEZ MEDICA. No incorpora exámenes, medicamentos, firmas ni diagnósticos. No existe un interruptor que convierta este prototipo en atención clínica.

## Evitar pisarse con el cuestionario

La implementación está en `modules/post-questionnaire/`, `functions/api/[[path]].js` y `migrations/0001_post_questionnaire.sql`.

El único punto de entrada compartido es `generate.mjs`: importación del módulo, llamada para añadir páginas/copiarlas y enlace Tratamientos. No se modifica la sección ITS ni el cuestionario existente. Los HTML de `dist/` se regeneran y no deben resolverse manualmente durante un conflicto.

Antes de integrar:

1. Confirmar quién mantiene el registro de cuentas. El cuestionario existente debe consumirlo, no crear un segundo sistema.
2. `git fetch origin` y, desde esta rama, `git merge origin/main`.
3. Si hay conflictos en `generate.mjs`, conservar los cambios de ambos y las llamadas al módulo nuevo. Regenerar con `npm run build`; resolver los HTML generados con el resultado de esa compilación.
4. `npm run check` y `npm test`. Probar también la sección ITS de la socia.
5. Revisar la vista previa de Cloudflare y la pull request. Integrar mediante merge de GitHub. Nunca reemplazar `main` con una carpeta antigua ni hacer force push.
6. Si la rama de la socia todavía no está integrada, actualizarla con el nuevo `main` y repetir las comprobaciones antes de su merge. Una integración limpia de Git no prueba la compatibilidad funcional.

## Cloudflare Pages: configuración de pruebas

Usar el proyecto existente conectado a GitHub. Mantener `main` como producción y habilitar previews para `cuestionario-listo`. No cambiar el dominio público ni la rama de producción para probar esta entrega.

Build: `npm run build`. Directorio de salida: `dist`. Pages detecta `functions/` en la raíz del repositorio y ejecuta la API en Functions. Si el proyecto actual es un **Worker**, no asumir que detectará Pages Functions: adaptar el despliegue o crear un proyecto Pages de pruebas, sin mover el dominio productivo.

Crear recursos distintos para pruebas, sin reutilizar bases o buckets de producción:

- D1 `unmute-post-cuestionario-preview`, binding `DB`.
- Bucket R2 privado `unmute-documentos-preview`, binding `DOCUMENTS`. No habilitar dominio público ni r2.dev.
- Ejecutar en orden `migrations/0001_post_questionnaire.sql` y `migrations/0002_platform_foundation.sql` en D1 (consola SQL o Wrangler). Ver [estructura completa de datos](estructura-datos-unmute.md).
- En el entorno **Preview** del proyecto, configurar los bindings y estas variables:

| Variable | Tipo | Valor / propósito |
| --- | --- | --- |
| `ENVIRONMENT` | Variable | `preview` |
| `ENABLE_DEMO_PAYMENTS` | Variable | `true` (solo simulación) |
| `AUTH_SECRET` | Secreto | Cadena aleatoria de al menos 32 caracteres, exclusiva de pruebas |
| `CLOUDFLARE_ACCOUNT_ID` | Variable | ID real de la cuenta |
| `EMAIL_API_TOKEN` | Secreto | Token con permiso limitado `Email Sending Write` |
| `EMAIL_FROM` | Variable | Remitente del dominio verificado en Email Sending |
| `ACCESS_TEAM_DOMAIN` | Variable | Dominio real del equipo: `nombre.cloudflareaccess.com` |
| `ACCESS_AUD` | Variable | AUD de la aplicación Access para el portal profesional |

No subir secretos a GitHub. El archivo `wrangler.post-cuestionario.example.jsonc` es una referencia; no se activa ni modifica automáticamente la configuración del proyecto actual.

La API queda cerrada si faltan bindings/secretos, si el entorno no es preview, si `CF_PAGES_BRANCH` es `main`, o si el hostname es `unmute.cl`/`www.unmute.cl`. La interfaz conserva el modo local explícito.

## Correo y acceso profesional

Habilitar el dominio en Cloudflare Email Service → Email Sending y verificar su DNS. El envío a destinatarios arbitrarios requiere Workers Paid; el plan gratuito sirve para destinos verificados de la cuenta. El servicio se encuentra en beta a la fecha de esta entrega. La API utiliza el endpoint oficial `POST /accounts/{account_id}/email/sending/send`.

Para la doctora, usar un hostname de pruebas dedicado apuntando al mismo Pages y proteger **todo ese hostname** con Cloudflare Access. La política debe permitir únicamente a los profesionales autorizados y exigir MFA en el proveedor de identidad. Entrar a `/equipo-medico/` desde ese hostname. Proteger solo el HTML no protege las llamadas `/api/`: el hostname completo hace que Access inyecte su JWT también en la API. El backend verifica firma RS256, emisor, audiencia, vencimiento y coincidencia del correo, sin confiar solo en la presencia de la cabecera.

Crear la cuenta profesional desde la consola D1 con un correo real autorizado:

```sql
INSERT INTO pq_users (id, email, role, created_at)
VALUES ('UUID_NUEVO', 'CORREO_PROFESIONAL_VERIFICADO', 'doctor', datetime('now'));
```

No existe un endpoint de registro como doctora. Crear esta cuenta **antes** de los casos. Si existen casos previos sin asignación, asignarlos explícitamente desde D1 al ID de la doctora.

El ingreso usa códigos de 8 dígitos: 10 minutos de vigencia, máximo 5 intentos, consumo atómico de un solo uso y límites por IP/correo. La sesión dura 8 horas, usa cookie `__Host-` Secure/HttpOnly/SameSite=Strict y solo se conserva su hash en D1. Hacer limpieza periódica de sesiones/códigos vencidos y ventanas de rate limit antiguas.

## Contrato del cuestionario

`POST /api/cases` con sesión del paciente y `Origin` del mismo sitio. La cuenta se toma de la sesión, nunca de un `patientId` enviado por el navegador.

```json
{
  "submissionId": "UUID-UNICO-DEL-ENVIO",
  "questionnaireId": "herpes-demo",
  "questionnaireVersion": "1.0",
  "isDemo": true,
  "answers": [
    {"questionId":"reason","question":"¿Qué te gustaría consultar?","answer":"Quiero resolver una duda"},
    {"questionId":"onset","question":"¿Desde cuándo notas el cambio?","answer":"No tengo molestias ahora"},
    {"questionId":"urgent","question":"¿Consideras que necesitas atención inmediata?","answer":"No"}
  ],
  "consent": {"accepted":true,"version":"demo-1"}
}
```

El servidor valida versión, opciones y consentimiento, añade su fecha y deduplica por paciente/envío. Una respuesta urgente o incierta no entra al circuito de pago. Este filtro es de demostración, no un triaje validado.

Para sustituirlo por el cuestionario de la socia, versionar y ampliar el contrato en `contract.mjs`, validar en el servidor y acordar los datos de entrada. No basta con enviar solo un resultado calculado: la doctora necesita las respuestas originales. No pasar respuestas por query strings ni enlaces públicos.

## Estados y seguridad

- `pending_payment` → `in_review`: solo el paciente propietario, solo pago simulado y solo entorno preview.
- `in_review` / `needs_information` → `needs_information`, `document_ready` o `referred`: solo doctora asignada con Access válido.
- `needs_information` → `in_review`: respuesta del paciente propietario.
- Solicitudes resueltas no se editan silenciosamente.
- La actualización de estado, mensaje, evento, referencia del documento y notificación se escribe en una transacción D1 con control de concurrencia. R2 guarda únicamente el PDF ficticio; la descarga exige sesión y autorización por caso.
- Los correos de actualización son genéricos, sin diagnóstico ni condición médica. La outbox retiene fallos; una doctora puede reintentarlos con `POST /api/cases/ID/notify` desde su sesión autorizada. El envío es al menos una vez y puede duplicarse si el proveedor acepta el correo antes de un fallo del guardado de confirmación.

## Pendiente antes de pacientes reales

No habilitar datos de salud reales en esta versión. Faltan el cuestionario y protocolo clínico validados, condiciones/consentimiento definitivos e identificación del prestador, emisión/firma real, recuperación/MFA de cuentas según el modelo final, operación de respaldo y retención de ficha clínica, asignación operativa de profesionales y la pasarela de pago con webhook verificado (monto, moneda, orden, idempotencia y reembolsos). No se añadieron claves ni se aprovisionaron recursos de Cloudflare desde esta entrega.

Referencias: [Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/), [Email Service](https://developers.cloudflare.com/email-service/), [Email REST](https://developers.cloudflare.com/email-service/api/send-emails/rest-api/).

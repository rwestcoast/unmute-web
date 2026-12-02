# Estructura de datos de Unmute

## Recursos a crear en Cloudflare

Una base relacional por ambiente y un bucket privado por ambiente. Administradores, profesionales y pacientes usan la misma identidad de cuenta y se relacionan por IDs; no se crean bases distintas por tipo de usuario.

| Ambiente | Base D1 | Bucket R2 privado | Uso |
| --- | --- | --- | --- |
| Pruebas | `unmute-post-cuestionario-preview` | `unmute-documentos-preview` | Rama `cuestionario-listo`, cuentas y casos ficticios |
| Producción | `unmute-production` | `unmute-documentos-production` | Recursos reservados para la futura apertura; no conectarlos a las pruebas |

Si la base de pruebas ya está creada con el nombre indicado, conservarla. Crear la estructura no habilita atención clínica ni cobros reales.

D1 contiene los datos estructurados y las referencias. R2 contiene los bytes de PDFs, imágenes y adjuntos. Un archivo privado se entrega por un endpoint que verifica sesión, propietario/asignación y permisos. Una carpeta o una clave R2 no sustituyen esa autorización.

## Tablas y relaciones

| Área | Tablas | Información |
| --- | --- | --- |
| Identidad | `pq_users`, `pq_user_roles` | Correo, identidad única y roles paciente, doctora y administrador |
| Acceso | `pq_sessions`, `pq_challenges`, `pq_rate_limits` | Sesiones y códigos de acceso con hash, expiración e intentos |
| Pacientes | `pq_patient_profiles` | Nombre, fecha de nacimiento y teléfono, cuando sean necesarios; zona horaria |
| Profesionales | `pq_professional_profiles` | Nombre, registro, especialidad y estado de verificación |
| Tratamientos/servicios | `pq_treatments` | Catálogo de áreas de atención, estado y descripción; no contiene pautas médicas automáticas |
| Cuestionarios | `pq_questionnaire_versions` | Definición, versión, tratamiento asociado y estado de publicación |
| Solicitudes/casos | `pq_cases`, `pq_case_context`, `pq_events` | Paciente, doctora asignada, respuestas originales, tratamiento, versión del cuestionario y evolución del caso |
| Conversaciones | `pq_messages` | Mensajes entre el paciente y el profesional |
| Archivos | `pq_files`, `pq_documents` | Propietario, caso, tipo, referencia privada en R2 y estado. `pq_documents` conserva compatibilidad con el PDF de demostración actual |
| Revisiones | `pq_reviews` | Notas privadas, resumen para el paciente, profesional, versión y estado de autorización |
| Exámenes | `pq_exam_catalog`, `pq_case_exams` | Catálogo validado, exámenes asociados al caso y referencia al archivo del resultado |
| Pagos | `pq_payments`, `pq_payment_events` | Proveedor, orden externa, monto, moneda, estado, devolución y deduplicación de eventos |
| Consentimientos | `pq_legal_documents`, `pq_consents` | Texto/versiones de documentos y aceptación o rechazo registrado |
| Notificaciones | `pq_notifications`, `pq_outbox` | Avisos en la cuenta, correo, intentos y estado. `pq_outbox` conserva el envío genérico de la demostración |
| Auditoría | `pq_audit_log` | Actor, acción, recurso y fecha; sin duplicar contenido clínico ni guardar secretos |

## Qué puede ver cada rol

| Rol | Acceso previsto |
| --- | --- |
| Paciente | Su perfil y sus casos, mensajes y documentos autorizados |
| Doctora | Su perfil profesional y los casos asignados para atención, con la información clínica necesaria |
| Administrador | Operación de la plataforma: usuarios, asignaciones, catálogo y estado de pagos. El rol administrativo por sí solo no autoriza consultar notas privadas ni documentos clínicos |

Una persona puede tener más de un rol. Las membresías se asignan desde operaciones internas, nunca desde un selector del registro público. La autorización se comprueba en el servidor en cada ruta, no solo ocultando elementos de la interfaz.

Compatibilidad: `pq_users.role` conserva el rol básico que ya utiliza la API de demostración (`patient` o `doctor`). `pq_user_roles` amplía la identidad con membresías. La migración rellena y mantiene el rol básico para cuentas nuevas o existentes. La API actual mantiene sus controles de paciente/doctora y **no ofrece todavía funciones administrativas**. El futuro panel debe consumir las membresías y verificar explícitamente sus permisos; añadir una fila de rol no crea automáticamente un endpoint o una pantalla.

## Instalación

Aplicar en orden, una sola base a la vez:

1. `migrations/0001_post_questionnaire.sql`
2. `migrations/0002_platform_foundation.sql`

Ambos archivos pueden ejecutarse otra vez sin borrar tablas ni datos. La segunda migración es aditiva: no renombra ni reconstruye las tablas de la demostración. El catálogo solo añade Herpes en borrador; no inventa profesionales, pacientes, exámenes, precios, textos legales ni protocolos clínicos.

Desde la consola SQL de D1, ejecutar el contenido de cada archivo. Los archivos SQL para copiar no deben llevar comentarios de línea `--`: si la consola aplana los saltos de línea, esos comentarios pueden ocultar toda la consulta y devolver «No SQL statements detected». El archivo 0002 se entrega sin esos comentarios. Con Wrangler, utilizar la configuración del proyecto y el ID real de la base, indicando explícitamente el ambiente y `--remote` cuando se quiera escribir en Cloudflare. No reutilizar un ID de producción al configurar la rama de pruebas.

Verificación inicial en la consola:

```sql
SELECT name FROM sqlite_master
WHERE type='table' AND name LIKE 'pq_%'
ORDER BY name;
PRAGMA foreign_key_check;
```

La primera consulta debe listar 25 tablas de aplicación. `foreign_key_check` no debe devolver errores.

## Límites implementados en el esquema

- Las relaciones mantienen los vínculos con usuarios y casos existentes.
- Un archivo vinculado a un caso debe tener como propietario al paciente de ese caso.
- El archivo de resultado de un examen debe pertenecer al mismo caso.
- No se admiten devoluciones de pagos mayores al monto registrado ni órdenes externas duplicadas para el mismo proveedor.
- Un cuestionario publicado conserva su definición; se crea otra versión para cambiar preguntas o respuestas disponibles.
- Una revisión firmada conserva su contenido y fecha; las correcciones requieren otra versión.
- Los eventos de auditoría se agregan; no se actualizan ni eliminan mediante operaciones de filas.

Estos controles no sustituyen la autorización de la API. Por ejemplo, un ID con clave foránea demuestra que existe una cuenta, no que el profesional esté habilitado o tenga permiso para esa acción.

## Activación por etapas

1. Crear D1 y R2 de pruebas y ejecutar ambas migraciones.
2. Configurar correo y sesiones, y verificar registro/acceso entre dispositivos.
3. Habilitar las cuentas profesionales con correo confirmado y Access/MFA, y probar la asignación de casos.
4. Desarrollar los endpoints y pantallas administrativas sobre los roles previstos.
5. Conectar cuestionarios versionados, archivos y seguimiento de los casos.
6. Integrar pago verificado y operación clínica después de completar sus requisitos.

Hasta conectar estos componentes, las tablas nuevas son la base preparada para las siguientes etapas. La aplicación conserva su modo de demostración. Los recursos físicos de Cloudflare aún deben crearse desde la cuenta del usuario.

No almacenar contraseñas en texto plano, datos de tarjeta, claves de pasarelas ni tokens de Cloudflare en estas tablas. Los secretos de integración van en Variables y secretos de Cloudflare.

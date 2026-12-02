# unmute. — La salud no se calla.

Sitio informativo en español, inspirado en la organización y experiencia de navegación de hellowisp.com, adaptado a la identidad entregada: burdeos #641C31, azul hielo #C5D9E9 y marfil #F5F0E7. El contenido es original; no se trasladan las credenciales, testimonios, marcas ni métricas de Wisp.

## Publicarlo en tu dominio

1. Descomprime el archivo.
2. Sube **el contenido de `dist/`** a la carpeta pública de tu hosting (habitualmente `public_html/` en cPanel/Hostinger).
3. Asegúrate de que `index.html` quede directamente en la raíz pública.
4. Configura tu dominio y HTTPS desde tu proveedor. No requiere Node, base de datos ni compilación en el servidor.
5. Si lo alojas dentro de una subcarpeta y no en la raíz del dominio, adapta las rutas absolutas antes de subirlo.

Las fotografías, fuentes y demás recursos ya están incluidos. El sitio no depende de CDNs externos para funcionar. Las rutas tienen directorios con su propio `index.html`, por lo que no necesitan un enrutador de aplicación. Configura `404.html` como página de error desde tu hosting si deseas personalizar los errores.

## Contenido y edición

- 20 páginas: inicio, índice de temas y seis áreas de bienestar, cómo funciona, nosotros, enfoque, Journal y tres artículos, ayuda, contacto, privacidad, términos y accesibilidad.
- `generate.mjs`: contenido y estructura de todas las páginas. Ejecuta `node generate.mjs` después de editarlo.
- `dist/style.css`: estilos, paleta y diseño adaptable a móvil.
- `dist/app.js`: navegación, menú móvil, búsqueda local, filtros del Journal, preguntas frecuentes y preferencias locales.
- `dist/assets/`: fotografías, fuentes e icono de marca.
- `node verify.mjs`: verifica encabezados y referencias locales.
- `npm run check`: comprueba sintaxis de JavaScript y referencias locales.

## Alcance de esta versión

Las consultas médicas, el registro/inicio de sesión, el área de pacientes, los tests, el catálogo de productos, las recetas, los pagos y el envío de mensajes no están implementados. Los canales de contacto y los datos del equipo no se inventaron: deben incorporarse con la información real del proyecto. Las páginas legales describen la versión informativa actual; antes de habilitar la atención deberán completarse con la entidad responsable y las condiciones reales.

## Imágenes y tipografías

Fotografías editoriales obtenidas de Unsplash. No son testimonios de pacientes ni retratos del equipo médico. Las páginas lo explican en el pie. Identificadores de las fotografías:

- hero.jpg: photo-1524504388940-b1c1722653e1
- friends.jpg: photo-1529156069898-49953e39b3ac
- portrait.jpg: photo-1531123897727-8f129e1688ce
- couple.jpg: photo-1516589178581-6cd7833ae3b2
- journal.jpg: photo-1517841905240-472988babdf9

Licencia de fotografía: https://unsplash.com/license
Tipografías DM Sans y DM Serif Display, distribuidas por Google Fonts bajo SIL Open Font License. Licencias incluidas en `LICENSES/`.
Las páginas del Journal que mencionan la definición de salud sexual de la OMS incluyen un enlace directo a su fuente.

## Flujo posterior al cuestionario (rama cuestionario-listo)

Prueba Herpes desde `/tratamientos/`. Incluye 3 preguntas ficticias, cuenta de demostración, pago simulado y revisión profesional de muestra. La API para un entorno Cloudflare de pruebas está en `functions/`; requiere configurar D1, R2 y correo antes de usar cuentas persistentes. Ver [configuración e integración](docs/post-cuestionario-cloudflare.md). El servicio clínico y los cobros reales permanecen deshabilitados.

# CRUDA — AUDITORÍA DE SEGURIDAD APPSEC

### RESUMEN
- Estado general: CRÍTICO.
- Vulnerabilidades críticas: 2
- Vulnerabilidades altas: 4
- Vulnerabilidades medias: 5
- Vulnerabilidades bajas: 3
- Hallazgos informativos: 0

### HALLAZGOS

- ID: CRUDA-001
- Nombre: Credenciales administrativas débiles y secretos JWT estáticos habilitados por defecto en producción (`MODO_PRUEBAS_AUTH`)
- Categoría OWASP: A07:2025 Authentication Failures / A02:2025 Security Misconfiguration / A04:2025 Cryptographic Failures (API2:2023, ASVS V2.1/V6.2, CWE-798, CWE-1188)
- Severidad: CRÍTICA.
- Archivo y ubicación: `server/configuracion/entorno.ts:15, 20-32, 42-59`; `server/rutas/autenticacionRutas.ts:41-87`; `.env` (exposición local de contraseña administrativa débil de 4 caracteres y secretos operativos de SMTP/Meta/IA; valores omitidos).
- Descripción breve: La bandera `MODO_PRUEBAS_AUTH` (`process.env.STRICT_PRODUCTION_AUTH !== 'true'`) queda activa por defecto incluso cuando `ES_PRODUCCION` o `ES_VERCEL` son verdaderos, habilitando usuarios, contraseñas débiles de respaldo y secretos de firma HMAC-SHA256 estáticos en código fuente para los roles `ADMIN` y `BACK`, además de desactivar el bloqueo de credenciales débiles en `ADMIN_CONFIGURADO` y `BACK_CONFIGURADO`. `STRICT_PRODUCTION_AUTH` tampoco está documentada en `.env.example`.
- Impacto: Compromiso administrativo total en producción si las variables de entorno no se configuran o conservan claves débiles, o falsificación offline de tokens JWT válidos (`role: 'ADMIN'`) si `JWT_SECRET` se omite, permitiendo acceso a todo el PII de pedidos (`GET /api/admin/orders`), alteración o borrado del catálogo y precios (`POST/PATCH/DELETE /api/materas`), cambio de estados de órdenes y despacho de correos oficiales.
- Evidencia: En `server/configuracion/entorno.ts:15` `MODO_PRUEBAS_AUTH` evalúa a `true` por omisión; las líneas `20-32` asignan credenciales y secretos JWT literales de respaldo en código; y las líneas `48-49` y `57-58` fuerzan `ADMIN_CONFIGURADO` y `BACK_CONFIGURADO` a `true` ignorando `ADMIN_TIENE_CREDENCIALES_DEBILES` en producción. Además, el archivo local `.env` contiene una credencial `ADMIN_PASSWORD` de 4 caracteres incluida en la lista interna de claves débiles.
- Recomendación: Eliminar todos los valores literales de respaldo para credenciales y secretos JWT; aplicar *Fail Securely* devolviendo `503` si `ADMIN_USER`, `ADMIN_PASSWORD` (mínimo 16 caracteres) o `JWT_SECRET` (mínimo 32 bytes aleatorios) no están definidos; bloquear incondicionalmente credenciales débiles cuando `ES_PRODUCCION === true` y rotar las credenciales locales en `.env` y `cruda-lab/.env`.
- Confianza: ALTA.

---

- ID: CRUDA-002
- Nombre: Path Traversal en resolución de imágenes para correos de pedido permite exfiltración de archivos del servidor
- Categoría OWASP: A01:2025 Broken Access Control / A05:2025 Injection (API1:2023, ASVS V12.3, CWE-22)
- Severidad: CRÍTICA.
- Archivo y ubicación: `server/servicios/correoServicio.ts:216, 238-263`; `server/rutas/materasRutas.ts:64-86, 313, 687`; `server/rutas/pedidosRutas.ts:379-384`.
- Descripción breve: `resolverImagenParaCorreo()` concatena cualquier ruta de imagen de producto que inicie con `/` (distinta de `/uploads/`) directamente con `DIRECTORIO_PUBLICO_CORREO` mediante `path.join()`, sin validar que la ruta canónica resultante permanezca confinada dentro de `public/`. Dado que `POST/PATCH /api/materas` permite almacenar rutas arbitrarias que comiencen por `/` en `imagenesConservar` sin filtrar segmentos `..`, al registrar un pedido sobre ese producto Nodemailer adjunta el archivo local resuelto al correo enviado al comprador.
- Impacto: Exfiltración remota por correo electrónico de archivos sensibles legibles por el proceso Node.js (como `.env`, `server/data/orders.json` con PII completo de clientes o código fuente), explotable de extremo a extremo al encadenarse con un acceso administrativo comprometido (véase `CRUDA-001`).
- Evidencia: En `server/rutas/materasRutas.ts:74-75`, `extraerListaImagenesConservar()` acepta cualquier cadena que cumpla `limpia.startsWith('/')`. En `server/servicios/correoServicio.ts:247-260`, `path.join(DIRECTORIO_PUBLICO_CORREO, relativoLimpio)` resuelve secuencias relativas `..` fuera de `public/` y, al cumplirse `fs.existsSync(rutaDisco)`, inserta `{ path: rutaDisco, cid, contentDisposition: 'inline' }` en los adjuntos MIME enviados a `pedido.customer.email`.
- Recomendación: Resolver la ruta real con `path.resolve` / `fs.realpathSync` y verificar estrictamente que inicie con `DIRECTORIO_PUBLICO_CORREO + path.sep`, que `fs.statSync(ruta).isFile()` sea verdadero y que la extensión pertenezca a la lista blanca de imágenes; rechazar en `extraerListaImagenesConservar()` cualquier ruta con segmentos `..` o fuera de `/uploads/` y activos públicos permitidos.
- Confianza: ALTA.

---

- ID: CRUDA-003
- Nombre: Formulario público de n8n sin autenticación permite aprobar o rechazar cotizaciones arbitrarias y escribir en Google Drive con credenciales de superusuario
- Categoría OWASP: A01:2025 Broken Access Control / A06:2025 Insecure Design (API5:2023 Broken Function Level Authorization, ASVS V4.1/V4.2, CWE-306, CWE-250)
- Severidad: ALTA.
- Archivo y ubicación: `cruda-lab/workflows/02-cruda-aprobar-y-drive.json:5-90, 121-159`; `cruda-lab/db/init/01-init.sql:237-255`.
- Descripción breve: El flujo `02 - CRUDA Aprobar Cotización y Guardar en Drive` utiliza un disparador público `n8n-nodes-base.formTrigger` sin autenticación configurada, recibe un `ID de la Cotización` entero secuencial (`SERIAL`), ejecuta `UPDATE cotizaciones SET estado = $2, aprobado_por = 'Yeison'` usando la credencial superusuario de PostgreSQL (`CRUDA Postgres (Admin)`) y genera documentos en Google Drive.
- Impacto: Si el flujo se publica y la instancia n8n queda expuesta (LAN o túnel de webhooks), cualquier usuario no autenticado puede enumerar IDs secuenciales para aprobar o rechazar cotizaciones comerciales suplantando a gerencia y creando archivos no autorizados en Google Drive. Incumple además el principio de mínimo privilegio en base de datos.
- Evidencia: `cruda-lab/workflows/02-cruda-aprobar-y-drive.json:27-29` define `formTrigger` con `"options": {}` (sin autenticación); las líneas `62-88` actualizan `cotizaciones` fijando `aprobado_por = 'Yeison'` con la credencial administrativa de PostgreSQL. Actualmente el archivo registra `"active": false` (`línea 159`), por lo que la explotación depende de la activación y exposición de red del flujo.
- Recomendación: Activar autenticación obligatoria en el `formTrigger` o sustituirlo por un endpoint administrativo autenticado con JWT y token firmado por cotización, registrar la identidad real del aprobador autenticado y operar en PostgreSQL mediante un rol de privilegios mínimos en lugar del superusuario.
- Confianza: ALTA.

---

- ID: CRUDA-004
- Nombre: Verificación de firma de webhook de Meta en modo "Fail-Open" cuando `META_APP_SECRET` no está configurada
- Categoría OWASP: A08:2025 Software or Data Integrity Failures / A07:2025 Authentication Failures / A10:2025 Mishandling of Exceptional Conditions (API2:2023, ASVS V13.2, CWE-345, CWE-636)
- Severidad: ALTA.
- Archivo y ubicación: `server/rutas/metaWebhookRutas.ts:8, 19-28, 43-51, 146-214`; `cruda-lab/workflows/03-cruda-marketing-instagram-mvp.json:62`; `.env.example:1-38`; `cruda-lab/.env` (ausencia de `META_APP_SECRET`; valores existentes omitidos).
- Descripción breve: Tanto `verificarFirmaMeta()` en Express como el nodo validador del flujo 03 en n8n omiten la validación HMAC-SHA256 (`X-Hub-Signature-256`) y aceptan cualquier petición cuando `META_APP_SECRET` está vacía. Adicionalmente, `META_VERIFY_TOKEN` posee un valor por defecto estático en código fuente y `META_APP_SECRET` no figura en el `.env.example` raíz ni está configurada en `cruda-lab/.env`.
- Impacto: En cualquier entorno donde `META_APP_SECRET` no esté definida, un tercero no autenticado puede falsificar eventos `POST /api/meta/webhook` (o hacia n8n) para inyectar leads/handoffs falsos en PostgreSQL y forzar respuestas salientes automáticas vía Meta Graph API utilizando el `META_IG_ACCESS_TOKEN` oficial de CRUDA hacia IDs arbitrarios.
- Evidencia: `server/rutas/metaWebhookRutas.ts:20-21` ejecuta `if (!appSecret) return true;`; `metaWebhookRutas.ts:48` usa `JSON.stringify(body)` como respaldo si falta `rawBody`; `metaWebhookRutas.ts:8` define un token de verificación estático de respaldo en código; y `cruda-lab/workflows/03-cruda-marketing-instagram-mvp.json:62` condiciona la validación HMAC a `if (appSecret)`.
- Recomendación: Rechazar con `503` o `401` todo webhook `POST` de Meta si `META_APP_SECRET`, `rawBody` o `X-Hub-Signature-256` están ausentes (*Fail Closed*), eliminar el valor por defecto en código de `META_VERIFY_TOKEN` e incorporar `META_APP_SECRET` como variable obligatoria en `.env.example` y despliegues.
- Confianza: ALTA.

---

- ID: CRUDA-005
- Nombre: Abuso del canal SMTP oficial para envío de correos a destinatarios arbitrarios (`/api/contact`, `/api/ai-reports/send` y `/api/admin/email/test`)
- Categoría OWASP: A06:2025 Insecure Design / A01:2025 Broken Access Control (API4:2023 Unrestricted Resource Consumption, API6:2023, CWE-940, CWE-799)
- Severidad: ALTA.
- Archivo y ubicación: `server/rutas/contactoRutas.ts:17-53`; `server/servicios/correoServicio.ts:175-204, 521-606`; `server/rutas/correoRutas.ts:36-84`.
- Descripción breve: El endpoint público sin autenticación `POST /api/contact` envía automáticamente un correo desde la cuenta oficial Gmail de CRUDA hacia cualquier dirección `email` recibida en el formulario, reflejando en el cuerpo HTML los campos libres `name` y `message`. Paralelamente, `POST /api/ai-reports/send` y `POST /api/admin/email/test` no tienen rate limiting y aceptan destinatarios arbitrarios (`recipients` / `to`) sin lista blanca, riesgo crítico al combinarse con `CRUDA-001`.
- Impacto: Uso del servidor SMTP autenticado (SPF/DKIM) de CRUDA para campañas de spam, bombardeo de correo o phishing con plantilla corporativa hacia terceros arbitrarios (agravado en Vercel donde el limitador por IP en memoria no persiste entre instancias), con riesgo de suspensión de la cuenta de correo oficial.
- Evidencia: `server/servicios/correoServicio.ts:175-202` despacha un correo automático a `entrada.email` insertando `entrada.name` y `entrada.message` en cada llamada a `POST /api/contact`; `server/rutas/correoRutas.ts:36-84` acepta `to` y `recipients: string[]` desde el cliente sin restricción de dominio/lista permitida ni middleware `crearLimitadorPeticiones`.
- Recomendación: Suprimir el auto-reply con contenido libre del usuario en `POST /api/contact` (o exigir protección anti-automatización y enviar solo acuse estático sin reflejar el mensaje), restringir destinatarios en `/api/ai-reports/send` y `/api/admin/email/test` a una lista blanca configurada en servidor (`CRUDA_REPORT_RECIPIENTS`) e implementar limitación de tasa persistente.
- Confianza: ALTA.

---

- ID: CRUDA-006
- Nombre: Almacenamiento efímero en JSON sin control de concurrencia y descuento de inventario previo al pago (Denial of Inventory y pérdida de órdenes)
- Categoría OWASP: A06:2025 Insecure Design / A08:2025 Software or Data Integrity Failures / A10:2025 Mishandling of Exceptional Conditions (API6:2023, CWE-362, CWE-400, CWE-703)
- Severidad: ALTA.
- Archivo y ubicación: `server/configuracion/entorno.ts:62-67, 106-131`; `server/datos/almacenJson.ts:15-52`; `server/rutas/pedidosRutas.ts:88-107, 297-386`; `server/servicios/wompiServicio.ts:194-207`; `server/rutas/wompiRutas.ts:164-170`.
- Descripción breve: En Vercel, `orders.json`, `materas.json`, `contacts.json` y `/uploads` se ubican en `/tmp`, almacenamiento efímero no compartido entre instancias serverless. Además, las lecturas y escrituras sobre archivos JSON carecen de bloqueo o transacciones atómicas (TOCTOU), `almacenJson.ts` devuelve `[]` ante errores de lectura/parseo (pudiendo sobrescribir datos previos), y `POST /api/orders` (público) descuenta stock real inmediatamente en estado `PENDING_PAYMENT` sin expiración automática.
- Impacto: Pérdida de pedidos y fallos silenciosos al conciliar webhooks de Wompi entre instancias serverless (`wompiRutas.ts` responde `200 OK` aunque el pedido no exista en `/tmp` local), condiciones de carrera con sobreventa o pérdida de órdenes concurrentes, y bloqueo malicioso de todo el stock disponible (*Denial of Inventory*) creando pedidos sin pagar.
- Evidencia: `server/configuracion/entorno.ts:62-63` dirige datos y subidas a `/tmp/cruda-data` y `/tmp/cruda-uploads` cuando `ES_VERCEL` es verdadero; `server/rutas/pedidosRutas.ts:374-376` persiste la reducción de stock antes de confirmar pago; y `server/servicios/wompiServicio.ts:205-207` retorna `pedido: null` mientras `wompiRutas.ts:169` confirma `HTTP 200` a Wompi.
- Recomendación: Migrar pedidos, inventario, contactos e idempotencia a PostgreSQL gestionado con transacciones ACID (`SELECT ... FOR UPDATE`), implementar reservas temporales de stock con TTL o descontar al pasar a `PAID`, mover archivos subidos a almacenamiento persistente (S3/R2/Vercel Blob) y responder código de error reintentable si un webhook válido referencia una orden aún no sincronizada.
- Confianza: ALTA.

---

- ID: CRUDA-007
- Nombre: Manipulación de sesiones de chat, sobrescritura no autenticada de clientes en BD y superficie de Prompt Injection en Agente IA
- Categoría OWASP: A05:2025 Injection / A01:2025 Broken Access Control / A06:2025 Insecure Design (API1:2023, API4:2023, CWE-77, CWE-284, CWE-770)
- Severidad: MEDIA.
- Archivo y ubicación: `cruda-lab/workflows/01-cruda-agente-ventas.json:7-21, 59-69, 113-227`; `server/rutas/chatIaRutas.ts:27-36, 260-355`.
- Descripción breve: El webhook público del agente en n8n (`public: true`, `allowedOrigins: "*"`) y `POST /api/ai-chat` utilizan `sessionId` suministrado libremente por el cliente sin autenticación ni firma. En n8n, la herramienta SQL `registrar_cliente` invocada por el LLM ejecuta `ON CONFLICT (telefono_whatsapp) DO UPDATE`, permitiendo sobrescribir `nombre`, `email` y `ciudad` de cualquier cliente existente indicando su número telefónico en la conversación. En Express, `memoriaSesiones` (`Map`) almacena sesiones en RAM sin límite de claves ni expiración TTL.
- Impacto: Colisión o envenenamiento de contexto conversacional de otros usuarios mediante `sessionId` predecibles, alteración no autorizada de datos de contacto de clientes en PostgreSQL, inserción masiva de cotizaciones o señales de mercado falsas vía *Prompt Injection*, y agotamiento gradual de memoria en `/api/ai-chat` con múltiples `sessionId`.
- Evidencia: `01-cruda-agente-ventas.json:15` declara `"allowedOrigins": "*"`; `líneas 62-63` vinculan la memoria directamente a `$json.sessionId`; `líneas 118-120` actualizan registros existentes en `clientes` ante conflicto en `telefono_whatsapp`; y `server/rutas/chatIaRutas.ts:27-36` agrega entradas indefinidamente en `memoriaSesiones`.
- Recomendación: Emitir identificadores de sesión firmados por el servidor con política LRU y TTL máximo en `memoriaSesiones`, exigir `X-CRUDA-Secret` entre Express y n8n cerrando `allowedOrigins`, evitar sobrescribir PII existente en `clientes` desde sesiones web no verificadas y validar precios/reglas comerciales fuera del LLM antes de insertar en `cotizaciones`.
- Confianza: ALTA.

---

- ID: CRUDA-008
- Nombre: Validación de carga de archivos basada solo en extensión, sin tope de archivos en `fotos`, cabeceras aisladas en `/uploads` ni límite geométrico STL
- Categoría OWASP: A05:2025 Injection / A06:2025 Insecure Design / A10:2025 Mishandling of Exceptional Conditions (API4:2023, ASVS V12.1/V12.2, CWE-434, CWE-400)
- Severidad: MEDIA.
- Archivo y ubicación: `server/configuracion/archivos.ts:6-37`; `server/rutas/materasRutas.ts:56-62`; `server/index.ts:62`; `src/visor3d/VisorStl.tsx:207-230`; `src/visor3d/usarMotor3D.ts:336-350`.
- Descripción breve: Multer filtra archivos revisando únicamente la extensión del nombre original (`path.extname`), sin verificar firmas binarias (*magic bytes*) ni estructura interna. El campo multipart `fotos` carece de `maxCount` (con límite de 20 MB por archivo), el directorio `/uploads` sirve archivos bajo el mismo origen sin `Content-Security-Policy` dedicada, y el visor Three.js carga archivos `.stl` sin validar tamaño ni número máximo de triángulos antes de procesarlos en memoria/GPU.
- Impacto: Con credenciales administrativas comprometidas (p. ej. vía `CRUDA-001`), es posible agotar almacenamiento o memoria enviando múltiples archivos de 20 MB en una sola solicitud, alojar contenido arbitrario con extensión permitida en `/uploads`, o provocar denegación de servicio en el navegador de los clientes mediante un STL con millones de facetas.
- Evidencia: `server/configuracion/archivos.ts:20-36` solo valida `path.extname(file.originalname)` y no establece `limits.files`; `server/rutas/materasRutas.ts:59` define `{ name: 'fotos' }` comentando explícitamente `Sin límite`; y `server/index.ts:62` expone `express.static(DIRECTORIO_UPLOADS)` sin cabeceras `Content-Security-Policy: sandbox` ni `Content-Disposition`.
- Recomendación: Limitar `maxCount` en `fotos` (p. ej. 10) y `limits.files` en Multer; validar *magic bytes* reales para imágenes y estructura/conteo máximo de triángulos para archivos STL tanto en backend como antes de parsear en `STLLoader`; y añadir `Content-Security-Policy: default-src 'none'; sandbox` en `/uploads`.
- Confianza: ALTA.

---

- ID: CRUDA-009
- Nombre: Exposición de JWT en `sessionStorage`, ausencia de CSP/HSTS, carga de script CDN sin SRI en checkout y validación JWT incompleta
- Categoría OWASP: A02:2025 Security Misconfiguration / A07:2025 Authentication Failures / A08:2025 Software or Data Integrity Failures (A03:2025, ASVS V3.4/V3.5/V14.4, CWE-922, CWE-693, CWE-829, CWE-347)
- Severidad: MEDIA.
- Archivo y ubicación: `src/App.tsx:196, 353, 364`; `src/mapa/AplicacionMapaSistema.tsx:33-34, 83-85`; `src/componentes/SelectorMapaDireccion.tsx:118-126`; `server/middlewares/autenticacion.ts:29, 55, 68`; `server/configuracion/entorno.ts:28-32`; `server/index.ts:35-41`; `vercel.json:1-14`.
- Descripción breve: Los JWT de `ADMIN` y `BACK` (8 horas de duración) se guardan en `sessionStorage` sin política `Content-Security-Policy` (CSP) ni `Strict-Transport-Security` (HSTS), mientras el flujo de checkout inyecta dinámicamente `https://unpkg.com/leaflet@1.9.4/dist/leaflet.js` sin atributo Subresource Integrity (`integrity`). En servidor, `jwt.verify()` no restringe `algorithms`, `issuer` ni `audience`, `SECRETO_JWT_BACK` reutiliza `SECRETO_JWT` cuando este existe, y no hay mecanismo de revocación al cerrar sesión.
- Impacto: Cualquier ejecución de JavaScript de terceros comprometido (por ejemplo, en el CDN público `unpkg.com` durante el checkout, donde también transita el PII del comprador) permitiría robar el token `ADMIN` de `sessionStorage` y mantener acceso privilegiado durante 8 horas sin posibilidad de revocar la sesión.
- Evidencia: `SelectorMapaDireccion.tsx:124-126` inserta `<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js">` sin `integrity` ni `crossOrigin`; `src/App.tsx:196` persiste el JWT en `sessionStorage`; `server/index.ts:35-41` y `vercel.json` omiten `Content-Security-Policy` y `Strict-Transport-Security`; y `autenticacion.ts:29` llama a `jwt.verify(token, SECRETO_JWT)` sin fijar `{ algorithms: ['HS256'], issuer, audience }`.
- Recomendación: Almacenar la sesión en cookie `HttpOnly; Secure; SameSite=Strict` con protección CSRF, instalar `leaflet` como dependencia local empaquetada (o añadir hash SRI `sha384-...`), definir `Content-Security-Policy` y `Strict-Transport-Security` en backend y `vercel.json`, separar secretos de `ADMIN` y `BACK`, y fijar `algorithms: ['HS256']`, `issuer` y `audience` en `jwt.verify()`.
- Confianza: ALTA.

---

- ID: CRUDA-010
- Nombre: Reflexión de cabecera `Origin` no validada en `redirectUrl` de Wompi (Open Redirect post-pago), fuga de PII en replay idempotente y CORS permisivo en desarrollo
- Categoría OWASP: A01:2025 Broken Access Control / A02:2025 Security Misconfiguration / A04:2025 Cryptographic Failures (API8:2023, CWE-601, CWE-942, CWE-338)
- Severidad: MEDIA.
- Archivo y ubicación: `server/rutas/pedidosRutas.ts:91-107, 378`; `server/servicios/wompiServicio.ts:88, 97`; `src/modales/ModalCarrito.tsx:178`; `server/index.ts:43-53`.
- Descripción breve: `POST /api/orders` acepta cualquier cabecera HTTP `Origin` con esquema `http(s)://` sin validarla contra `URL_PUBLICA_SITIO` ni `ORIGENES_PERMITIDOS` para construir `wompiCheckout.redirectUrl`. Además, cuando se reenvía un `Idempotency-Key` existente (generado en el cliente con `Date.now()` y `Math.random()`), el endpoint devuelve el objeto `PedidoRegistro` íntegro sin enmascarar PII ni verificar coincidencia del payload; y fuera de producción `cors()` refleja cualquier origen con `credentials: true`.
- Impacto: Posibilidad de generar enlaces de pago legítimos en `checkout.wompi.co` que, tras completar la transacción, redirijan automáticamente al comprador hacia un dominio controlado por un atacante (phishing post-pago), exposición de PII completo si se predice o intercepta un `Idempotency-Key`, y exposición cross-origin del backend local en estaciones de desarrollo.
- Evidencia: `server/rutas/pedidosRutas.ts:91-92` define `originCliente = /^https?:\/\//i.test(originHeader) ? originHeader : URL_PUBLICA_SITIO`; `pedidosRutas.ts:97-98` responde `order: existente` sin pasar por `proyectarPedidoPublico()`; `ModalCarrito.tsx:178` usa `Math.random()` para el `Idempotency-Key`; y `server/index.ts:50-51` configura `origin: true, credentials: true` cuando `!ES_PRODUCCION`.
- Recomendación: Fijar `redirectUrl` usando únicamente `URL_PUBLICA_SITIO` (o validar `Origin` contra `ORIGENES_PERMITIDOS`), generar `Idempotency-Key` con `crypto.randomUUID()`, validar hash del payload antes de responder un replay idempotente y restringir `cors` en desarrollo a orígenes locales explícitos (`localhost:3000`).
- Confianza: ALTA.

---

- ID: CRUDA-011
- Nombre: Archivos JSON de pedidos y contactos indexados en Git con PII real en árbol local y exposición de puertos de BD en `0.0.0.0`
- Categoría OWASP: A02:2025 Security Misconfiguration / A04:2025 Cryptographic Failures (ASVS V8.3/V14.2, CWE-538, CWE-359, CWE-798)
- Severidad: MEDIA.
- Archivo y ubicación: `.gitignore:1-22`; `server/data/orders.json`; `server/data/contacts.json`; `cruda-lab/docker-compose.yml:13, 29`; `cruda-lab/db/init/01-init.sql:10`.
- Descripción breve: `server/data/orders.json` y `server/data/contacts.json` están rastreados por Git (`git ls-files`) en lugar de estar excluidos en `.gitignore`. Aunque en `HEAD` `orders.json` figura vacío (`[]`), el árbol de trabajo local ya contiene registros modificados con PII real de clientes (nombres, correos, celulares, direcciones y coordenadas). Adicionalmente, `cruda-lab/docker-compose.yml` publica PostgreSQL (`5432`) y n8n (`5678`) en todas las interfaces de red (`0.0.0.0`), y `01-init.sql` incluye una contraseña inicial literal para `cruda_agente` si `POSTGRES_AGENT_PASSWORD` no se define.
- Impacto: Alto riesgo de publicar permanentemente datos personales de clientes (sujetos a Ley 1581/2012) en el historial del repositorio remoto durante un `git commit` habitual, y exposición innecesaria de PostgreSQL y n8n en redes locales compartidas.
- Evidencia: `git ls-files server/data` incluye `server/data/orders.json` y `server/data/contacts.json`, ausentes en `.gitignore`; el estado local muestra modificaciones sin confirmar en `server/data/orders.json` con 6 pedidos; `cruda-lab/docker-compose.yml:13, 29` mapea `"5432:5432"` y `"5678:5678"` sin prefijo `127.0.0.1:`; y `01-init.sql:10` declara una clave literal por defecto para `cruda_agente`.
- Recomendación: Retirar `server/data/orders.json` y `server/data/contacts.json` del índice de Git (`git rm --cached`) añadiéndolos a `.gitignore`, limitar los puertos publicados en `docker-compose.yml` a `"127.0.0.1:5432:5432"` y `"127.0.0.1:5678:5678"`, y exigir `${POSTGRES_AGENT_PASSWORD:?...}` obligatorio en `docker-compose.yml`.
- Confianza: ALTA.

---

- ID: CRUDA-012
- Nombre: Enumeración sin límite de tasa en rastreo público de pedidos, sondeo externo no autenticado a Wompi (`?probe=1`) y rate limiting no distribuido
- Categoría OWASP: A01:2025 Broken Access Control / A07:2025 Authentication Failures (API1:2023, API4:2023, CWE-639, CWE-307, CWE-200)
- Severidad: BAJA.
- Archivo y ubicación: `server/rutas/pedidosRutas.ts:36-41, 61-86, 388-401`; `server/rutas/wompiRutas.ts:77-111`; `server/middlewares/limitePeticiones.ts:14-45`; `server/index.ts:33`.
- Descripción breve: `GET /api/orders/:orderNumber` no aplica rate limiting y utiliza códigos `CRU-YYYY-XXXXXX` de 6 dígitos (900.000 combinaciones generadas con `Math.random()`) o `id` basados en `Date.now()`, exponiendo nombre enmascarado, últimos 4 dígitos telefónicos, ciudad, productos, totales e ID de transacción Wompi. Asimismo, `GET /api/payments/wompi/status?probe=1` es público, carece de rate limit, lanza 2 peticiones a Wompi por llamada y revela prefijos/longitud de llaves; mientras `crearLimitadorPeticiones` opera solo en memoria local por proceso.
- Impacto: Enumeración masiva de órdenes e inteligencia comercial (volumen de ventas, ciudades y tickets), amplificación de tráfico saliente hacia la API de Wompi y evasión de límites de intentos en `/api/admin/login` entre instancias serverless de Vercel o mediante cabeceras `X-Forwarded-For` si el servidor se expone sin proxy inverso.
- Evidencia: `pedidosRutas.ts:37` genera el código con `Math.floor(100000 + Math.random() * 900000)` y `línea 388` expone la consulta sin limitador; `wompiRutas.ts:86-110` ejecuta sondas externas cuando `req.query.probe === '1'` sin `verificarToken`; y `limitePeticiones.ts:15` mantiene contadores únicamente en `Map` local.
- Recomendación: Requerir verificación del correo o celular del comprador (o token criptográfico aleatorio) para consultar `/api/orders/:orderNumber`, proteger `?probe=1` con `verificarToken`, e integrar rate limiting compartido (Redis / Vercel Firewall).
- Confianza: ALTA.

---

- ID: CRUDA-013
- Nombre: Ausencia de ventana temporal anti-replay y de verificación cruzada obligatoria contra la API de Wompi en recepción de webhooks
- Categoría OWASP: A08:2025 Software or Data Integrity Failures (ASVS V13.2, CWE-294, CWE-345)
- Severidad: BAJA.
- Archivo y ubicación: `server/servicios/wompiServicio.ts:104-136, 175-247`; `server/rutas/wompiRutas.ts:150-170`.
- Descripción breve: `verificarFirmaEventoWompi()` valida el checksum SHA-256 concatenando únicamente las rutas listadas por el propio emisor en `signature.properties`, sin exigir un conjunto mínimo obligatorio de propiedades firmadas (`transaction.id`, `transaction.status`, `transaction.amount_in_cents`), sin validar la antigüedad máxima de `timestamp` y sin consultar `consultarTransaccionWompi(tx.id)` antes de marcar la orden como `PAID`.
- Impacto: Aunque un atacante externo necesita un evento firmado con `WOMPI_EVENTS_SECRET`, la falta de control anti-replay por `timestamp` y de confirmación directa contra la API oficial de Wompi reduce la defensa en profundidad si un payload firmado fuese capturado o reutilizado con campos no incluidos en `signature.properties` (como `transaction.reference`).
- Evidencia: En `server/servicios/wompiServicio.ts:120-128` no se comprueba la diferencia entre `cuerpo.timestamp` y el reloj actual ni se valida el contenido mínimo de `signature.properties`; y `server/rutas/wompiRutas.ts:164-167` procesa directamente el cuerpo del webhook sin invocar `consultarTransaccionWompi()`.
- Recomendación: Validar que `signature.properties` contenga obligatoriamente `transaction.id`, `transaction.status` y `transaction.amount_in_cents`, rechazar eventos fuera de ventana temporal (p. ej. > 5-10 minutos) registrando IDs/checksums ya procesados, y confirmar siempre el estado y referencia mediante `consultarTransaccionWompi(tx.id)` antes de acreditar el pago.
- Confianza: ALTA.

---

- ID: CRUDA-014
- Nombre: Ausencia de registro de eventos de seguridad (Security Logging) y controles incompletos en cadena de suministro (`n8n:latest` sin fijar versión)
- Categoría OWASP: A09:2025 Security Logging and Alerting Failures / A03:2025 Software Supply Chain Failures (ASVS V7.1/V7.2/V14.2, CWE-778, CWE-1104)
- Severidad: BAJA.
- Archivo y ubicación: `server/rutas/autenticacionRutas.ts:31-88`; `server/middlewares/autenticacion.ts:16-79`; `server/rutas/wompiRutas.ts:159-162`; `server/rutas/metaWebhookRutas.ts:48-51`; `server/rutas/materasRutas.ts:914-987`; `cruda-lab/docker-compose.yml:24`.
- Descripción breve: El backend no genera trazas de auditoría ante eventos críticos de seguridad: fallos de inicio de sesión administrativo, rechazos `401`/`403` por tokens inválidos, firmas inválidas en webhooks de Wompi o Meta, ni operaciones administrativas sensibles (creación, edición o borrado permanente de productos y cambios de estado de órdenes). En infraestructura, `cruda-lab/docker-compose.yml` referencia `docker.n8n.io/n8nio/n8n:latest` sin fijar versión ni digest inmutable, y no existe pipeline CI/CD con análisis automatizado de dependencias (SCA).
- Impacto: Ceguera operativa y forense frente a intentos de intrusión, fuerza bruta, fraude en webhooks o cambios administrativos no autorizados; además de riesgo de deriva o introducción no controlada de código al desplegar imágenes mutables `:latest`.
- Evidencia: `autenticacionRutas.ts:70-73`, `autenticacion.ts:30-37`, `wompiRutas.ts:159-161` y `metaWebhookRutas.ts:48-50` retornan respuestas `401`/`403` sin emitir logs de seguridad; `cruda-lab/docker-compose.yml:24` utiliza la etiqueta flotante `:latest`.
- Recomendación: Incorporar logging estructurado de seguridad (timestamp, evento, IP, usuario/rol, ruta y resultado, excluyendo secretos y PII sensible) con alertas sobre picos de `401`/`403` y fallos de firma; fijar la imagen Docker de n8n a una versión específica y digest SHA-256; y añadir validación `npm ci` + auditoría SCA en integración continua.
- Confianza: ALTA.

### RIESGOS PRIORITARIOS

1. **CRUDA-001 (CRÍTICA):** Desactivar `MODO_PRUEBAS_AUTH` por defecto, eliminar todas las credenciales y secretos JWT de respaldo en `server/configuracion/entorno.ts` y rotar las credenciales débiles de entorno.
2. **CRUDA-002 (CRÍTICA):** Corregir el Path Traversal en `resolverImagenParaCorreo()` (`server/servicios/correoServicio.ts`) y restringir `imagenesConservar` en `server/rutas/materasRutas.ts` para impedir la exfiltración de archivos del servidor por correo.
3. **CRUDA-004 (ALTA):** Cambiar la validación HMAC de Meta (`/api/meta/webhook` y flujo 03 de n8n) a *Fail Closed* exigiendo `META_APP_SECRET` obligatoria y eliminando `META_VERIFY_TOKEN` por defecto.
4. **CRUDA-006 (ALTA):** Reemplazar la persistencia efímera en `/tmp/*.json` por una base de datos transaccional persistente (PostgreSQL) y almacenamiento de objetos (S3/R2/Blob), evitando el descuento definitivo de stock antes de confirmar el pago.
5. **CRUDA-003 (ALTA):** Proteger con autenticación y rol de mínimo privilegio el formulario de aprobación de cotizaciones en `cruda-lab/workflows/02-cruda-aprobar-y-drive.json` antes de activarlo o exponer n8n.
6. **CRUDA-005 (ALTA):** Restringir por lista blanca los destinatarios de `/api/ai-reports/send` y `/api/admin/email/test`, y eliminar la reflexión automática de mensajes libres hacia correos arbitrarios en `/api/contact`.

### COMPONENTES NO VERIFICADOS

- **Variables de entorno y configuración activa en Vercel Producción (`https://cruda-kappa.vercel.app`):** Pendiente de validación; no se inspeccionó el panel de Vercel ni se ejecutaron pruebas contra producción por restricción expresa de alcance (Fase 5). No es posible confirmar estáticamente si `STRICT_PRODUCTION_AUTH=true`, `JWT_SECRET`, `ADMIN_PASSWORD`, `WOMPI_EVENTS_SECRET` y `META_APP_SECRET` están configurados de forma robusta en la nube.
- **Consulta activa contra bases externas de vulnerabilidades CVE (`npm audit` / OSV):** No ejecutada en red para cumplir la prohibición de enviar metadatos del proyecto a servicios externos sin autorización. La inspección estática local de `package-lock.json` verificó versiones recientes (`express@5.3.0`, `jsonwebtoken@9.0.3`, `multer@2.5.0`, `nodemailer@10.6.2`, `three@0.187.0`, `vite@6.4.5`), quedando pendiente correr SCA en un pipeline autorizado.
- **Bóveda cifrada de credenciales internas de n8n y alcances OAuth en consolas externas (Meta / Google Cloud / Wompi):** Los secretos almacenados en el volumen Docker `n8n_data` y los permisos otorgados a tokens OAuth/API fuera del código no son verificables desde el repositorio.
- **Controles perimetrales de plataforma (Vercel Firewall / WAF / DNS):** No existen reglas WAF versionadas en el repositorio y su estado en la cuenta de Vercel requiere verificación directa en consola.

### CONCLUSIÓN

**CRUDA NO está preparado actualmente para operar en producción con clientes y pagos reales desde la perspectiva de seguridad.**

Antes de habilitar tráfico comercial en producción deben resolverse como bloqueos obligatorios:
1. El modo de autenticación permisivo con credenciales y secretos JWT por defecto (`CRUDA-001`).
2. La vulnerabilidad de Path Traversal y exfiltración de archivos locales por correo en confirmaciones de pedido (`CRUDA-002`).
3. La validación *Fail-Open* de firmas en webhooks de Meta (`CRUDA-004`) y la falta de autenticación en el flujo n8n de aprobación de cotizaciones (`CRUDA-003`).
4. El abuso del SMTP corporativo hacia destinatarios arbitrarios (`CRUDA-005`).
5. La persistencia efímera en archivos JSON (`/tmp` en Vercel) y el descuento de stock sin pago confirmado (`CRUDA-006`).

# CRUDA v2 (`crudaVersion2`) — Memoria de Decisiones, Hoja de Ruta y Prompt Maestro

**Fecha de registro:** 2026-12-07  
**Objetivo:** Conservar todo lo acordado en la sesión de diagnóstico y arquitectura para evolucionar CRUDA hacia una plataforma de *Agentic Commerce* (orquestación de agentes + PostgreSQL único + n8n + Wompi + Meta), operativa en producción desde \$0 (modo Lean) y lista para escalar a 24/7 o replicarse en otros productos y marcas sin romper la versión actual.

---

## 1. Diagnóstico de CRUDA v1 (Qué conservar y qué corregir)

### 1.1 Activos que ya están a gran nivel (NO romper)
- **Identidad visual brutalista y editorial:** Paleta `#111313` / `#F1F0EB` / `#B6A17E` / `#D95D24`, tipografías serif/mono/sans y jerarquía de secciones.
- **Laboratorio 3D / STL + WebXR:** Visor 360° en Three.js, carga de `.STL`, cambio de acabado/escala en vivo, selector de escenarios y carga de foto propia del cliente (`src/visor3d/*`).
- **Modo Admin inline en catálogo:** Gestión directa sobre el catálogo (`CatalogoSeccion.tsx`, `FormularioMateraInline.tsx`, `ModalAdmin.tsx`).
- **Checkout híbrido Wompi + WhatsApp:** Recálculo autoritativo de precios/envío en el servidor, `idempotency-key`, verificación de firma en webhooks (`server/rutas/pedidosRutas.ts`, `server/rutas/wompiRutas.ts`) y aceptación de Ley 1581/2012.
- **PostgreSQL blindado para IA (`cruda-lab/db/init/01-init.sql`):** Rol `cruda_agente` con principio de menor privilegio (sin `UPDATE`/`DELETE` en `productos` o `cotizaciones`), trigger `fn_preparar_cotizacion()` que recalcula precios/stock y fuerza `estado = 'pendiente_aprobacion'`, y auditoría inmutable (`auditoria_cotizaciones`).
- **Human-in-the-Loop y ciclo cerrado:** Aprobación humana (`02-cruda-aprobar-y-drive.json`), silencio automático ante reclamos y ruteo B2B vs. B2C en redes (`03-cruda-marketing-instagram-mvp.json`), más `semaforo_taller`, `handoffs_sociales` (`codigo_ref`), `senales_mercado` y vistas SQL para retroalimentación semanal (`02-marketing-y-catalogo.sql`, `04-cruda-digest-marketing-semanal.json`).
- **Sala de Gerencias (`CRUDA/SALA_DE_GERENCIAS/`):** Gobierno separado por roles (`asistente-comercial`, `asistente-empresarial`, `asistente-marca-contenido`) bajo principios de evidencia real y control humano.

### 1.2 Brechas actuales a resolver en v2
1. **Dos fuentes de verdad separadas + `/tmp` en Vercel:** La tienda web (`server/`) guarda catálogo, pedidos y uploads en JSON locales o `/tmp` en Vercel (`server/configuracion/entorno.ts`, `server/datos/almacenJson.ts`), mientras `cruda-lab/` corre en PostgreSQL local. En serverless `/tmp` es efímero y no hay descuento real de stock ni atribución si el cliente paga directo por Wompi sin pasar por el chat.
2. **SPA de una sola URL (`/`):** Sin rutas canónicas por producto (`/producto/:slug`) ni metadatos OpenGraph / Schema.org `Product` en `index.html`, lo que impide pautar directo a un SKU, compartir links y posicionar en Google.
3. **Señales de prototipo técnico:**
   - Toda la colección permanente comparte 2 fotos demo (`compartido/catalogo.ts`).
   - El chat expone jerga técnica al comprador final (`Asesor IA · n8n`, `Gemini · n8n`, `PostgreSQL Blindado`, `Consultando n8n & PostgreSQL...` en `src/chat/DrawerChatIa.tsx`).
   - Falta prueba social (reseñas/fotos reales) y bloque claro de garantía anti-rotura en envío y FAQ.
4. **Rendimiento móvil en `ProductCard.tsx`:** Monta un visor WebGL (`VisorStl`) por defecto en cada tarjeta; en gama media móvil conviene mostrar foto optimizada por defecto y cargar el 3D bajo demanda.
5. **Cables sueltos en los 4 workflows de n8n:**
   - **WF 01:** Usa `Simple Memory` en RAM (volátil), no guarda `codigo_ref`/`canal_origen`/`origen_content_id` desde `metadata` (`socialRef`), no marca `handoffs_sociales.consumido_en`, no tiene tool para registrar objeciones en `senales_mercado`, y `fn_preparar_cotizacion()` aún no aplica recargos de `acabados_minerales`.
   - **WF 02:** Tiene `aprobado_por = 'Yeison'` hardcodeado y guarda un `.txt` en Drive sin generar el link de pago Wompi ni notificar al cliente.
   - **WF 03:** Tiene `IG_ACCOUNT_ID`, `FB_PAGE_ID`, WhatsApp, dominio y palabras clave quemados en el nodo Code.
   - **WF 04:** Está inactivo y termina en el nodo del LLM sin entregar el informe por correo/WhatsApp.
6. **Ciega en analítica:** Faltan eventos de embudo (`view_item`, `add_to_cart`, `begin_checkout`, `purchase`) para GA4 y Meta Pixel/CAPI, además de recordatorio de carritos/cotizaciones sin pagar.

---

## 2. Estrategia de Replicabilidad y Monetización

### 2.1 Parametrización para clonar rápido (`config_tienda`)
Sacar toda configuración específica de CRUDA a una tabla `config_tienda` indexada por `store_id`:
- Identidad y contacto: nombre de marca, dominio, WhatsApp, correo oficial, IDs de Meta (`ig_account_id`, `fb_page_id`).
- Reglas comerciales: zonas/tarifas de envío en `JSONB`, `umbral_envio_gratis_cop`, `activar_3d` (para negocios sin visor 3D), categorías de objeciones, palabras clave de redes y prompt base del agente.
- Reglas fiscales: `regimen_fiscal` y `tasa_iva`.

Con esto, clonar la máquina para otra marca o producto se reduce a: clonar repo -> ejecutar migración SQL + insertar fila en `config_tienda` + cargar catálogo -> importar workflows n8n -> configurar `.env`.

### 2.2 Caminos de ingresos y regla de oro
1. **Marca propia (CRUDA y nuevas líneas):** Atención 24/7, cero enfriamiento de leads y pauta guiada por ventas reales.
2. **Implementación "llave en mano" para pymes/marcas en LATAM (vía más rápida a caja):** Setup inicial + mensualidad de operación/hosting vendiendo el diferencial de *"IA con PostgreSQL blindado que no inventa precios ni descuentos"*.
3. **Producto / SaaS:** Solo después de operar CRUDA + 3 a 5 clientes reales.

> **Regla de oro:** No intentar convertirlo en plantilla genérica ni venderlo a terceros antes de cerrar un ciclo completo real en producción con CRUDA.

---

## 3. Presupuesto y Estrategia de Lanzamiento (\$0 Lean vs. Producción 24/7)

### 3.1 Modo Lanzamiento \$0 (Lean) — Para validar demanda sin costo fijo
| Pieza | Opción \$0 | Nota operativa |
|---|---|---|
| **Web + API** | Vercel Hobby (`*.vercel.app`) | Suficiente para tráfico orgánico de IG/WhatsApp antes de comprar dominio |
| **PostgreSQL único** | Neon Free o Supabase Free (500 MB) | Elimina la pérdida de datos de `/tmp` |
| **Fotos y `.stl`** | Cloudflare R2 Free (10 GB) o `public/` | \$0 fijo |
| **Pagos** | Wompi + WhatsApp (`wa.me`) | \$0 fijo; Wompi solo cobra comisión por venta aprobada |
| **IA (LLM)** | Google AI Studio (Gemini API Free Tier) | Independiente de la suscripción Gemini Pro de usuario |
| **n8n (opcional al inicio)** | Docker local en Mac + `cloudflared` en horario activo, o endpoint `/api/ai-chat` directo contra Neon + Gemini Free Tier | Con fallback automático a WhatsApp cuando el túnel esté apagado |
| **Correos y analítica** | Gmail SMTP / Resend Free + GA4 + Meta Pixel | \$0 fijo |

### 3.2 Salto a Producción 24/7 (cuando ya haya tracción real)
- **Dominio propio (`.com` o `.co`):** ~\$10–\$15 USD/año (`.com`) o ~\$25–\$35 USD/año (`.co`).
- **Hosting 24/7 para `n8n`:** VPS pequeño con Docker (Hetzner / Hostinger KVM / DigitalOcean) ~\$5–\$7 USD/mes, o Railway/Render ~\$5–\$10 USD/mes *(evitar Render Free porque se duerme y rompe webhooks)*.
- **Tokens Gemini API en pago por uso (Flash / Flash-Lite):** ~\$1–\$5 USD/mes según volumen.
- **Total fijo al escalar:** ~\$6–\$15 USD/mes (+ dominio anual), capacidad suficiente para operar CRUDA y las primeras replicaciones.

---

## 4. Lineamientos Fiscales (Colombia / DIAN) y "Agente Auxiliar Contable"

> *Nota operativa: validar el encuadre tributario exacto con un Contador Público en Colombia antes de operar a escala.*

### 4.1 Cuidados inmediatos en código
- **Si se inicia como Persona Natural no responsable de IVA:** sacar RUT ante la DIAN (\$0) y **NO discriminar ni cobrar IVA (19%)** en comprobantes. Hoy `server/rutas/pedidosRutas.ts` calcula `taxIncluded` con `TASA_IVA` fija; en v2 debe leer `tasa_iva` y `regimen_fiscal` desde `config_tienda`.
- **Si opera como SAS / responsable de IVA:** usar el facturador gratuito de la DIAN (\$0 manual al inicio) o conectar un facturador electrónico certificado con API (Alegra, Siigo, Factus, FacturaTech) desde `n8n` al aprobarse el pago. Nunca programar XML/CUFE/firma DIAN desde cero ni dejar que un LLM calcule impuestos.

### 4.2 Arquitectura del Agente Auxiliar Contable (Frontera Segura)
- **Prohibido para el LLM:** calcular IVA/retenciones o alterar asientos legales sin validación.
- **Permitido y valioso para el agente/n8n:**
  1. **OCR de gastos de taller:** recibe foto/PDF de factura de cemento, pigmentos, moldes o fletes -> extrae proveedor/valor/concepto -> pide confirmación humana -> registra egreso en PostgreSQL y guarda soporte en Drive.
  2. **Disparador determinístico de facturación:** al recibir webhook `APPROVED` de Wompi, `n8n` (sin LLM) llama la API contable configurada (cuando esté activa), guarda `CUFE`, número y URL del PDF.
  3. **Conciliación operativa y paquete mensual:** cruza ventas aprobadas vs. comisiones reales de Wompi vs. gastos del taller y entrega resumen + soportes al contador humano.

### 4.3 Campos contables/fiscales a dejar listos desde Fase 1 (\$0)
1. En `config_tienda`: `regimen_fiscal` (`'no_responsable_iva' | 'responsable_iva' | 'regimen_simple'`) y `tasa_iva`.
2. En `clientes` y `pedidos`: campos opcionales de facturación (`tipo_documento`, `numero_documento`, `razon_social`) para B2C/B2B.
3. En `pedidos`: `comision_pasarela`, `monto_neto`, `estado_facturacion` (`'no_requerida' | 'pendiente' | 'emitida' | 'error'`), `factura_numero`, `factura_cufe`, `factura_pdf_url`.
4. Tabla inmutable `movimientos_financieros` (ingresos automáticos por venta Wompi + egresos confirmados con URL de soporte).

---

## 5. Checklist Previo Antes de Lanzar `crudaVersion2`

1. **Aislar el proyecto para no romper v1:** crear rama limpia (`git checkout -b cruda-v2`) desde un commit estable en `main`, o clonar en una carpeta separada `crudaVersion2`.
2. **Respaldar datos y secretos:** copiar `.env`, `cruda-lab/.env`, `server/data/` y exportar respaldo de Postgres local si hay registros valiosos.
3. **Elegir el modo inicial:**
   - **Modo \$0 Lean:** cuenta en Neon/Supabase Free + (opcional) Cloudflare R2 Free + Gemini API Free Tier.
   - **Modo 24/7:** lo anterior + dominio + VPS/Railway para `n8n` + credenciales Wompi/Meta/SMTP.
4. **Completar los campos `[ENTRE CORCHETES]` del Prompt Maestro** antes de pegarlo en la sesión de `crudaVersion2` (recomendado usar `/plan` por cada fase).

---

## 6. Prompt Maestro Definitivo para `crudaVersion2`

```markdown
Vamos a evolucionar este proyecto hacia **CRUDA v2 (`crudaVersion2`)**: una arquitectura de e-commerce moderna impulsada por orquestación de agentes (PostgreSQL único + n8n + Wompi + Meta), operativa en producción y parametrizada para poder replicarla fácilmente en otros productos o marcas.

### Decisiones de entorno para esta sesión
- Modo de despliegue inicial: [Lanzamiento $0 Lean (Neon/Supabase Free + Gemini Free Tier + fallback local/WhatsApp) / Producción 24/7 (VPS n8n + dominio propio)]
- Proveedor PostgreSQL en nube: [Neon / Supabase / Postgres local primero]
- Proveedor de Storage (fotos y .STL): [Cloudflare R2 / Vercel Blob / carpeta public local por ahora]
- Hosting de n8n: [Local + cloudflared con fallback / Railway / VPS Docker]
- Régimen fiscal inicial de la tienda: [no_responsable_iva (tasa_iva = 0) / responsable_iva (tasa_iva = 0.19)]
- ¿Ya tengo las variables en `.env`?: [Sí / No, dejar preparado con `.env.example` y fallback seguro]

---

### REGLAS ESTRICTAS DE NO REGRESIÓN (NO ROMPER LO QUE YA FUNCIONA)
Antes de proponer o editar cualquier archivo, audita el repo actual y respeta estas garantías:
1. **Conservar intacto lo que ya funciona:**
   - Identidad visual brutalista (`#111313`, `#F1F0EB`, `#B6A17E`, `#D95D24`, tipografías serif/mono/sans).
   - Laboratorio 3D + carga de modelos `.STL` + selector de escenarios + foto propia + WebXR (`src/visor3d/*`).
   - Modo Admin inline en catálogo (`CatalogoSeccion.tsx`, `FormularioMateraInline.tsx`, `ModalAdmin.tsx`).
   - Checkout híbrido Wompi + WhatsApp, idempotencia (`idempotency-key`), recálculo autoritativo de precios/envío en servidor y verificación de firma de webhooks (`server/rutas/pedidosRutas.ts`, `server/rutas/wompiRutas.ts`).
   - Principio de menor privilegio en PostgreSQL: el rol `cruda_agente` NUNCA puede modificar precios ni hacer `UPDATE`/`DELETE` en `productos` o `cotizaciones`; todo cálculo de cotización sigue blindado por trigger SQL.
   - Frontera fiscal/contable segura: ningún LLM calcula IVA/retenciones ni emite facturación electrónica DIAN; los cálculos y disparadores de facturación son 100% determinísticos.
2. **Prohibido trabajar todo en un solo mega-cambio:** trabaja **estrictamente fase por fase**. Al terminar cada fase debes:
   - Ejecutar `npm run build` (`typecheck` frontend + `typecheck:server` + `vite build`) y verificar cero errores.
   - Probar las rutas/flujos modificados.
   - Mostrarme un resumen corto de lo cambiado y **esperar mi confirmación** antes de iniciar la siguiente fase.
3. **Nunca quemar secretos ni datos de marca:** toda credencial va en `.env` / `.env.example`, y toda configuración específica de marca (nombre, WhatsApp, Meta IDs, tarifas de envío, prompts, categorías de objeciones, flag `activar_3d`, `regimen_fiscal`, `tasa_iva`) debe vivir en `config_tienda` para clonar la plataforma sin reescribir código.

---

### PLAN POR FASES

#### FASE 1 — Fuente Única de Verdad (PostgreSQL + Storage + `config_tienda` + Base Contable/Fiscal)
1. Crear migración SQL unificada (compatible con `cruda-lab/db/init/01-init.sql` y `02-marketing-y-catalogo.sql`) que agregue:
   - Tabla `config_tienda` (multitienda por `store_id`: nombre, dominio, WhatsApp, correo, `ig_account_id`, `fb_page_id`, zonas/tarifas de envío en JSONB, `umbral_envio_gratis_cop`, `activar_3d`, `regimen_fiscal`, `tasa_iva`, categorías de objeciones, palabras clave sociales, prompt base del agente).
   - Tablas `pedidos`, `pedido_items`, `pedido_historial` y `contactos`, vinculables con `cotizaciones.id` y `handoffs_sociales.codigo_ref`.
   - Campos fiscales opcionales en `clientes` y `pedidos` (`tipo_documento`, `numero_documento`, `razon_social`) y campos contables/facturación en `pedidos` (`comision_pasarela`, `monto_neto`, `estado_facturacion`, `factura_numero`, `factura_cufe`, `factura_pdf_url`).
   - Tabla inmutable `movimientos_financieros` (ingresos por ventas aprobadas y egresos de taller con soporte en Drive/Storage).
   - Actualizar `fn_preparar_cotizacion()` para soportar recargos de `acabados_minerales` sin romper el formato actual.
2. Refactorizar `server/datos/` creando un adaptador limpio:
   - Usar PostgreSQL (`pg`) cuando exista `DATABASE_URL` y mantener fallback seguro al almacén JSON solo en desarrollo local sin BD.
   - Conectar `materasRutas.ts`, `pedidosRutas.ts`, `wompiRutas.ts`, `contactoRutas.ts` al repositorio PostgreSQL y calcular IVA según `config_tienda.tasa_iva` / `regimen_fiscal`.
   - Al confirmarse pago `APPROVED` en Wompi (webhook o verify), actualizar pedido, descontar `stock_disponible` transaccionalmente (protegido contra sobreventa), registrar ingreso en `movimientos_financieros` y, si aplica, marcar `handoffs_sociales.consumido_en` y `cotizaciones.estado = 'convertida_pedido'`.
3. Migrar subida de imágenes y `.stl` (`server/configuracion/archivos.ts` y `server/rutas/materasRutas.ts`) al Storage persistente elegido (con validación real de tamaño/tipo y fallback local cuando no exista token).

#### FASE 2 — Cerrar el Ciclo Agéntico en n8n (Parametrizado + Seguimiento + Auxiliar Contable)
Actualizar y ampliar los workflows en `cruda-lab/workflows/` (manteniendo formato importable en n8n):
1. **WF 01 (`01-cruda-agente-ventas.json`):**
   - Cargar `config_tienda` junto al catálogo activo.
   - Reemplazar `Simple Memory` (RAM) por memoria persistente en PostgreSQL.
   - Guardar `codigo_ref`, `canal_origen` y `origen_content_id` desde `metadata` (`socialRef`) al crear cotizaciones y marcar `handoffs_sociales.consumido_en`.
   - Agregar tool `registrar_senal_mercado` para registrar objeciones reales en `senales_mercado`.
   - (Si estoy en Modo \$0 Lean sin n8n 24/7) Asegurar que `/api/ai-chat` soporte modo híbrido/fallback limpio hacia WhatsApp cuando `N8N_CHAT_WEBHOOK_URL` no esté disponible.
2. **WF 02 (`02-cruda-aprobar-y-drive.json`):**
   - Eliminar el `'Yeison'` hardcodeado (tomar aprobador del formulario).
   - Al aprobar, generar automáticamente el link de pago Wompi con firma SHA-256 (o endpoint autenticado en `server/`) y enviar notificación/comprobante al cliente además de respaldar en Drive.
3. **WF 03 (`03-cruda-marketing-instagram-mvp.json`):**
   - Mover `IG_ACCOUNT_ID`, `FB_PAGE_ID`, WhatsApp, dominio y palabras clave desde el nodo Code hacia `config_tienda` / variables de entorno.
4. **WF 04 (`04-cruda-digest-marketing-semanal.json`):**
   - Añadir entrega automática del digest semanal por correo (vía `/api/reports` o SMTP/Gmail) leyendo destinatarios desde `config_tienda`.
5. **WF 05 (Nuevo — `05-cruda-seguimiento-pagos.json`):**
   - Cron diario: detecta cotizaciones aprobadas o pedidos `PENDING_PAYMENT` con >24h sin pago y envía 1 único recordatorio idempotente (marcando `recordatorio_enviado_en`).
6. **WF 06 (Nuevo, base preparada — `06-cruda-auxiliar-contable.json`):**
   - Flujo base desactivado/listo para operar: (a) recepción de foto/PDF de gasto de taller con OCR + confirmación humana -> inserta egreso en `movimientos_financieros` y sube soporte a Drive; (b) gancho determinístico tras pago `APPROVED` para disparar API de facturador certificado (Alegra/Siigo/Factus) cuando esté configurado, y reporte mensual de conciliación para el contador humano.

#### FASE 3 — Web Lista para Conversión, SEO y Tráfico Pago
1. Agregar enrutamiento real (`react-router-dom`) conservando enlaces con hash (`#coleccion`, `#visualizador-3d`, `#contacto`):
   - `/` (Home), `/producto/:slug` (página dedicada compartible reutilizando lógica de `ModalProducto.tsx`), `/pedido/:orderNumber` (rastreo directo).
   - Actualizar `index.html` y metadatos dinámicos (`title`, `description`, OpenGraph y JSON-LD `Product`).
2. Optimizar `ProductCard.tsx`:
   - Mostrar foto de presentación por defecto para proteger rendimiento móvil (LCP/GPU) y activar el visor WebGL 3D bajo demanda al hacer clic en `360°`.
   - Respetar el flag `activar_3d` de `config_tienda` (ocultar laboratorio 3D y toggle 3D cuando esté apagado en otra marca).
3. Pulir `DrawerChatIa.tsx`:
   - Eliminar toda jerga técnica visible al cliente final (`n8n`, `Gemini`, `PostgreSQL Blindado`, `Consultando n8n & PostgreSQL...`) y usar tono 100% de marca (`Asesor CRUDA`, `Consultando disponibilidad...`).
4. Propagar `socialRef` (`?ref=IG-XXXX&utm_source=...&utm_content=...`) al checkout directo en `ModalCarrito.tsx` -> `POST /api/orders`, además de permitir campos fiscales opcionales (`tipo_documento`, `numero_documento`, `razon_social`).

#### FASE 4 — Analítica de Embudo y Confianza
1. Crear módulo desacoplado `src/utilidades/analitica.ts` para disparar `view_item`, `add_to_cart`, `begin_checkout` y `purchase` hacia GA4 y Meta Pixel cuando existan `VITE_GA4_ID` / `VITE_META_PIXEL_ID` (sin scripts ni errores si están vacíos).
2. Añadir bloque sobrio de garantía de envío / empaque huacal y preguntas frecuentes acorde con la estética brutalista.

#### FASE 5 — Validación End-to-End + Kit de Clonado
1. Crear `docs/CLONAR_TIENDA.md` con el paso a paso exacto para replicar esta plataforma en una nueva marca (nuevo `store_id` en `config_tienda`, carga de catálogo, importación de workflows n8n, configuración fiscal y checklist de `.env`).
2. Entregar checklist de prueba end-to-end (IG/FB -> `codigo_ref` -> Web/Chat -> Cotización/Wompi -> Stock y movimiento en PostgreSQL -> Digest semanal).

---

Empieza ahora auditando los archivos relevantes y preséntame únicamente el **plan técnico detallado de la FASE 1** antes de modificar código.
```

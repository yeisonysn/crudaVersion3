# Toma de Decisiones · Salida de Laboratorio a Producción — CRUDA

**Emitido por:** Gerencia General y Estrategia (`Asistente Empresarial`)  
**Fecha:** 2026-12-08  
**Destinatarios:** Fundadores CRUDA (`yeisonysn@gmail.com`, `jesusestenu@gmail.com`)

---

## 1. Correcciones ya aplicadas en el repositorio

Tras la auditoría integral de arquitectura sobre el estado actual de laboratorio, quedaron corregidos los siguientes riesgos críticos en código:

- **Alerta de fabricación real al aprobar pago Wompi (`PAID`):** Los pedidos creados en `PENDING_PAYMENT` ahora advierten explícitamente no iniciar fabricación hasta confirmar pago, y al pasar a `PAID` se envía correo automático de orden de fabricación al taller y socios (`enviarAlertaFabricacionPagada`).
- **Seguridad del backend (`server/`):** Se bloqueó el acceso `back/1234` con secreto hardcodeado en producción, se restringió CORS a `URL_PUBLICA_SITIO`, se habilitó `trust proxy` y cabeceras HTTP de seguridad, y se añadió autenticación con `X-CRUDA-Secret` hacia n8n y en `POST /api/ai-reports/send`.
- **Limpieza de tienda y telemetría:** Se eliminaron referencias internas (`n8n + PostgreSQL`) y productos ficticios (`Materas Hexagonales S`) del widget de chat web (`DrawerChatIa.tsx`), y se corrigió el estado del nodo `storage` en `/api/sistema/estado` para reflejar disco/`/tmp` mientras S3/R2 no esté integrado.
- **Higiene de base de datos y Docker (`cruda-lab/`):** Se desactivaron los SKUs ficticios `LAB-%` en `02-marketing-y-catalogo.sql`, se creó `03-sincronizar-clave-agente.sh` para sincronizar `POSTGRES_AGENT_PASSWORD`, y se incorporaron `META_APP_SECRET`, `N8N_WEBHOOK_SECRET` y `CRUDA_API_URL` en `docker-compose.yml` y `.env.example`.
- **Workflows n8n (`01`, `03`, `04`):** El agente de ventas (`01`) ahora registra señales reales en `senales_mercado` y atribución `codigo_ref` con `maxIterations: 6`; el flujo Meta (`03`) valida firma HMAC `X-Hub-Signature-256`; y el digest semanal (`04`) ya envía el reporte por correo vía `/api/ai-reports/send`.

---

## 2. Tres decisiones requeridas de los fundadores

Para cerrar la transición de laboratorio a producción sin pérdida de datos ni sobrecostos, se requiere definir:

1. **Topología de infraestructura en producción:**
   - **Opción A (Recomendada por costo y simplicidad):** Frontend estático en **Vercel** (gratis) + **1 VPS Linux (~6–10 USD/mes)** con Docker Compose + HTTPS ejecutando `api-backend`, `n8n` y `PostgreSQL` juntos. Evita límites serverless de 10 s / 4.5 MB y elimina el problema de `/tmp`.
   - **Opción B:** Mantener `api-backend` en **Vercel Serverless** + **PostgreSQL gestionado** (Neon/Supabase) + **VPS aparte** solo para `n8n`.

2. **Almacenamiento durable de modelos `.stl` y fotos:**
   - Elegir **Cloudflare R2** o **Vercel Blob** con carga directa mediante URL prefirmada, reemplazando `/tmp` efímero en Vercel.

3. **Flujo de aprobación de cotizaciones (`02-cruda-aprobar-y-drive`):**
   - **Opción recomendada:** Centralizar la aprobación de cotizaciones dentro del **Panel Admin web** protegido con JWT (unificando pedidos y cotizaciones).
   - **Alternativa:** Mantener el formulario separado en n8n habilitando autenticación previa.

---

## 3. Checklist rápido en Docker local (laboratorio)

1. Reimportar en n8n los workflows actualizados (`01`, `03` y `04`).
2. Crear en n8n la credencial `Header Auth` (`X-CRUDA-Secret` = mismo valor que `N8N_WEBHOOK_SECRET` del backend) y asignarla al nodo **Enviar Digest a Socios** del flujo `04`.
3. Si el volumen de PostgreSQL ya estaba creado, ejecutar manualmente `02-marketing-y-catalogo.sql` y rotar la clave de `cruda_agente`.

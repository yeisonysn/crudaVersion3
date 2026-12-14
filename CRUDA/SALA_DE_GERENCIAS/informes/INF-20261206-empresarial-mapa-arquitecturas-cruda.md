### 1. Producto Digital (E-commerce y Experiencia)
- **Web Frontend (React/Vite):** vitrina de catálogo, carrito, checkout y panel admin.
- **Visor 3D (`visor3d`):** visualización interactiva de materas y modelos STL en el navegador.
- **Chat IA Web:** asistente embebido en la tienda para resolver dudas y capturar intención de compra.

### 2. Core Backend y Datos
- **API Backend (`server/`):** lógica de catálogo, pedidos, contacto, autenticación admin y puente de webhooks.
- **PostgreSQL:** fuente de verdad para leads, conversaciones, cotizaciones, pedidos, métricas y memoria de agentes.
- **Almacenamiento de archivos (Local / S3):** guardado de imágenes de catálogo, STL y comprobantes.
- **Wompi:** pasarela de cobro, firma de integridad y confirmación de pagos por webhook.
- **Gmail SMTP:** correos transaccionales (pedidos/contacto) y envío de reportes internos de agentes.

### 3. Automatización y Agentes Operativos (`cruda-lab`)
- **n8n:** orquestador central de flujos (agente de ventas IA, aprobaciones, webhooks de Meta y digests semanales).
- **Docker Compose:** entorno contenedorizado que levanta y conecta n8n + PostgreSQL.
- **Google Drive:** archivo de cotizaciones PDF, STL aprobados y entregables de producción.

### 4. Adquisición y Canales Comerciales
- **Instagram y Facebook (Meta API):** atracción orgánica, captura de comentarios/DMs y atribución de leads hacia n8n.
- **WhatsApp:** cierre conversacional, seguimiento comercial y atención directa B2C/B2B.

### 5. Gobierno Estratégico IA (`SALA_DE_GERENCIAS`)
- **Asistente Comercial:** diseña y audita embudos, calificación B2C/B2B, cotizaciones y conversión.
- **Asistente Empresarial:** controla márgenes, finanzas, capacidad del taller y prioridades operativas.
- **Asistente de Marca y Contenido:** define línea editorial, guiones para redes y retroalimentación con datos de Postgres.

### 6. Producto Físico e Infraestructura
- **I+D de Moldes y Taller:** investigación de moldes, catálogo físico, prototipado y manufactura en concreto.
- **Vercel / Deploy:** publicación y operación en producción de la web y endpoints API.

# Brief 01 — Debate de Arquitectura Comercial de CRUDA

- **Destinatario principal:** `asistente-comercial`
- **Validación cruzada sugerida:** `asistente-empresarial` (márgenes, capacidad de taller UHPC, fletes y presupuesto de herramientas)
- **Modo de operación:** **Modo 1 — Debate y Arquitectura** (no escribir código, no crear infraestructura productiva ni aprobar decisiones todavía)
- **Objetivo:** Debatir con rigor técnico y estratégico la arquitectura comercial inteligente de CRUDA antes de evolucionar o construir nuevos componentes.

---

## 1. Propuesta Inicial a Someter a Crítica

Evaluar críticamente la propuesta inicial de construir un agente comercial IA principal con capacidades/skills especializadas:
1. Atención al cliente.
2. Calificación profesional de leads.
3. Recomendación de productos.
4. Cotizaciones.
5. Seguimiento comercial.

Elementos bajo evaluación:
- **Metodologías de calificación:** combinar CHAMP, BANT y MEDDIC (este último para cuentas B2B complejas).
- **Stack comercial:** agente IA + skills especializadas + n8n + base de datos/CRM + página web actual de CRUDA (`CrudaAiChatDrawer`, `Interactive3DLab`) + WhatsApp como canal comercial principal/complementario.

> **Nota de evidencia obligatoria:** Antes de opinar, inspeccionar lo que **ya existe** en el repositorio (`cruda-lab/workflows/01-cruda-agente-ventas.json`, `02-cruda-aprobar-y-drive.json`, `cruda-lab/db/init/01-init.sql`, `src/components/CrudaAiChatDrawer.tsx`, `docs/implementation-status.md`).

---

## 2. Ejes del Debate

### A. Arquitectura de agentes
- ¿Conviene un único agente con múltiples capacidades/herramientas, varios agentes especializados o una arquitectura híbrida?
- ¿En qué punto real de volumen o complejidad se justifica separar agentes?

### B. Metodología de calificación
- ¿Tiene sentido combinar CHAMP, BANT y MEDDIC para una marca física de diseño premium, o es sobreingeniería?
- ¿Qué enfoque ligero y efectivo conviene para diferenciar B2C de B2B (arquitectos, diseñadores, hoteles, constructoras)?
- ¿Cómo calificar con tono curatorial de marca premium sin parecer un interrogatorio?

### C. Arquitectura tecnológica y separación de responsabilidades
- Evaluar el encaje real entre: agente IA, skills/prompts, n8n, PostgreSQL actual vs. CRM dedicado, web de CRUDA y WhatsApp (incluyendo restricciones de Meta Cloud API / ventana de 24h / Ley 1581).
- Definir exactamente qué componentes **interpretan/deciden** y cuáles **ejecutan procesos determinísticos** (como el cálculo blindado de precios en PostgreSQL).

### D. Inteligencia comercial y handoff humano
- ¿Cómo detectar intención real de compra y oportunidades mayoristas/B2B?
- ¿Tiene sentido lead scoring en esta etapa o basta con estados/etiquetas accionables?
- ¿Qué casos **deben escalar obligatoriamente a un fundador** (handoff)?
- ¿Cómo nutrir leads que aún no están listos y qué métricas mínimas medir?

### E. Hoja de ruta de escalabilidad
- Evolución por fases realistas: **Fase 1 (MVP rentable hoy)** → **Fase 2 (Tracción multicanal)** → **Fase 3 (Operación comercial escalada)**.

---

## 3. Entregable Esperado del Debate

1. **Preguntas bloqueantes** (máx. 5) si faltan datos críticos de volumen, ticket o operación.
2. **Evaluación crítica** de la propuesta inicial (fortalezas, debilidades y qué descartar desde primeros principios).
3. **Arquitectura alternativa recomendada** (distinguiendo lo ya construido en el repo, desarrollo personalizado y futuro).
4. **Tabla comparativa** (Propuesta Inicial vs. Alternativa) por costo mensual, complejidad, riesgo de experiencia de marca y tiempo de implementación.
5. **Análisis de modos de fallo** (alucinación de precios, plazos imposibles, pérdida de contexto entre web y WhatsApp) y **veredicto fundamentado**.

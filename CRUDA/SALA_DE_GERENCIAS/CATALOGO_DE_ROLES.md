# Catálogo de Roles Gerenciales — CRUDA

Registro maestro para controlar **qué agentes gerenciales existen hoy**, cuál es la frontera exacta de cada uno y **qué nuevos roles conviene crear** a medida que CRUDA crezca.

---

## 1. Roles Activos (Operativos Hoy)

| Rol (ID) | Gerencia | Estado | Archivo vivo (`.agents/agents/`) | Acceso Sala | Responsabilidad Principal |
|---|---|---|---|---|---|
| `asistente-empresarial` | Gerencia General, Estrategia y Rentabilidad | **ACTIVO** | `.agents/agents/asistente-empresarial.md` | `roles/asistente-empresarial.md` | Rentabilidad, pricing, márgenes (S/M/L y acabados), fletes/huacales, capacidad de taller UHPC y priorización estratégica de inversión. |
| `asistente-comercial` | Gerencia Comercial y Arquitectura de Ventas IA | **ACTIVO** | `.agents/agents/asistente-comercial.md` | `roles/asistente-comercial.md` | Arquitectura de agentes IA de venta, calificación B2C/B2B sin fricción, prompts/skills comerciales, embudo Web + WhatsApp, n8n, CRM, cotizaciones, handoff humano y conversión. |
| `asistente-marca-contenido` | Gerencia de Marca, Marketing y Adquisición | **ACTIVO** | `.agents/agents/asistente-marca-contenido.md` | `roles/asistente-marca-contenido.md` | Voz editorial brutalista, guiones de Instagram/Facebook, captación por palabra clave y handoff `ref` hacia Estudio 3D/Ventas, y análisis semanal de objeciones/atribución en PostgreSQL (activado por `ACTA-20261203-agente-marketing-mvp`). |

---

## 2. Matriz de Fronteras (Evitar Solapamiento)

| Tema | Dueño Principal | Rol Consultor (Validación Cruzada) |
|---|---|---|
| Precio base, margen bruto, piso de descuento B2B | `asistente-empresarial` | `asistente-comercial` (impacto en cierre) |
| Diseño de agentes IA de ventas, prompts y flujos n8n | `asistente-comercial` | `asistente-empresarial` (costo de herramientas y ROI) |
| Calificación de leads B2C vs. B2B y reglas de handoff | `asistente-comercial` | `asistente-empresarial` (capacidad real de atender proyectos grandes) |
| Costos de fletes por zona, huacales y tiempos de curado UHPC | `asistente-empresarial` | `asistente-comercial` (cómo comunicarlo sin frenar la compra) |
| Embudo Web Chat (`DrawerChatIa`) y WhatsApp | `asistente-comercial` | `asistente-empresarial` (conversión a margen neto) |
| Voz editorial, guiones IG/FB y captación orgánica (`ref`) | `asistente-marca-contenido` | `asistente-comercial` (alineación de handoff) y `asistente-empresarial` (capacidad de taller) |
| Decisiones de inversión en SaaS/CRM/API pagas o Meta Ads | `asistente-empresarial` | `asistente-comercial` y `asistente-marca-contenido` (justificación y CAC/ROAS) |

---

## 3. Roadmap de Nuevos Roles (Planificados)

No activar estos roles hasta que se cumpla su **disparador real de negocio**. Crear demasiados agentes antes de tiempo fragmenta el contexto y genera burocracia innecesaria.

| Rol Propuesto (ID) | Gerencia | Prioridad | Disparador para Crearlo | Alcance Clave |
|---|---|---|---|---|
| `asistente-operaciones` | Gerencia de Operaciones, Taller y Logística | **Media (Fase 2-3)** | Cuando haya >15–20 pedidos simultáneos o proyectos B2B recurrentes que tensionen moldes, curado y envíos. | Planeación de lotes UHPC, inventario de moldes e insumos, tiempos de curado/sellado, control de calidad, embalaje en huacales y trazabilidad de transportadoras. |
| `asistente-producto-3d` | Gerencia de Producto, Catálogo y Laboratorio 3D | **Media (Fase 2-3)** | Cuando se diseñen nuevas líneas/colecciones o se comercialicen personalizaciones STL de forma recurrente. | Curaduría de moldes (`CRUDA/INVESTIGACION_MOLDES/`), viabilidad geométrica/desmolde, fichas técnicas, catálogo de acabados minerales y evolución de `Interactive3DLab`. |
| `asistente-tecnologia` | Gerencia de Tecnología, E-Commerce e Infraestructura | **Media (Fase 3)** | Cuando se aborde la migración completa a PostgreSQL/Prisma, pagos Wompi en producción, Outbox pattern y CI/CD (`M01`–`M12`). | Arquitectura web/API, seguridad, pagos Wompi, integraciones técnicas n8n/PostgreSQL/Drive, monitoreo y despliegues en Vercel/Docker. |

---

## 4. Roles que NO Conviene Crear Todavía

Para proteger la simplicidad operativa de CRUDA, **no** se deben crear agentes independientes para:
- *"Agente de WhatsApp"*, *"Agente de CRM"* o *"Agente B2B"* (ya son responsabilidades internas de `asistente-comercial`).
- *"Agente Legal / Compliance"* (las reglas base de Ley 1581/2012 y 1480/2011 se revisan transversalmente cuando apliquen).
- *"Agente de Recursos Humanos"* (CRUDA aún no tiene nómina ni estructura de equipo amplio).

---

## 5. Checklist para Dar de Alta un Nuevo Rol

Cuando los fundadores decidan activar un nuevo rol del roadmap:
1. Crear `.agents/agents/<nombre-rol>.md` con frontmatter estándar (`name`, `description`, `tools`, `mainAgent: false`, `subagent: true`).
2. Declarar explícitamente en su prompt: **su dominio**, **sus fronteras frente a los demás roles** y **el protocolo de la Sala de Gerencias**.
3. Crear el enlace simbólico visible en `CRUDA/SALA_DE_GERENCIAS/roles/<nombre-rol>.md`.
4. Actualizar la tabla de **Roles Activos** y la **Matriz de Fronteras** en este documento.
5. Registrar su activación en `CRUDA/SALA_DE_GERENCIAS/actas/`.

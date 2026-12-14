# Acta de Junta de Gerencias — CRUDA

- **ID:** `ACTA-20261203-agente-marketing-mvp`
- **Fecha:** 2026-12-03
- **Participantes:** Fundadores, `asistente-comercial`, `asistente-empresarial`
- **Estado:** `APROBADA`

---

## 1. Agenda / Problema a Resolver
Evaluar la implementación de un agente de marketing interactivo para redes sociales de CRUDA (hoy Instagram, próximamente Facebook, conectado con WhatsApp y el Web Chat) con aprendizaje/retroalimentación entre agentes.

## 2. Posturas de las Gerencias
- **Gerencia Comercial (`asistente-comercial`):** Propone MVP controlado en Instagram (respuesta a comentarios por palabra clave + DM con código de contexto `ref` hacia Estudio 3D / WhatsApp), retroalimentación asíncrona sobre PostgreSQL (atribución, conversión por SKU y objeciones) y fronteras estrictas donde Marketing transfiere a Ventas apenas aparece intención de compra. Descarta "dos agentes chateando en tiempo real" y pospone Facebook y WhatsApp Cloud API para fases posteriores.
- **Gerencia Empresarial (`asistente-empresarial`):** Advierte sobre el riesgo de dispersión y de erosionar margen si se escala tráfico antes de unificar el catálogo Web ↔ PostgreSQL, corregir inconsistencias de tiempos UHPC/fletes por peso y documentar costos unitarios reales. Exige semáforo de capacidad de taller, prohibición de descuentos/promesas autónomas y aprobación humana en publicaciones, precios, pauta y B2B.
- **Tensiones identificadas:** Velocidad de captura de demanda en Instagram (Comercial) vs. disciplina de margen, costos de infraestructura HTTPS y validación previa de ≥15 pedidos pagados (Empresarial).

## 3. Decisión Aprobada por los Fundadores
Se aprueba la **Opción B — MVP Híbrido Controlado**:
1. **Activar el rol gerencial `asistente-marca-contenido`** en la Sala de Gerencias (estrategia editorial brutalista, guiones, atribución y análisis semanal, costo \$0), operando bajo fronteras estrictas con `asistente-comercial` y `asistente-empresarial`.
2. **Sincronizar la fuente única de verdad del catálogo** (`compartido/catalogo.ts` → PostgreSQL `cruda`) y crear las tablas de atribución, handoff y retroalimentación (`leads_sociales`, `handoffs_sociales`, `senales_mercado`, vistas de desempeño) más el rol de solo lectura `cruda_marketing`.
3. **Preparar la arquitectura en `cruda-lab/workflows/`** con dos flujos listos para activar cuando se conecte Meta Graph API en HTTPS:
   - `03-cruda-marketing-instagram-mvp.json`: captura de comentarios por palabra clave y DMs de Instagram → generación de código `ref` (`IG-XXXX`) → redirección contextualizada al Estudio 3D Web o WhatsApp.
   - `04-cruda-digest-marketing-semanal.json`: ciclo semanal determinístico que cruza atribución, cotizaciones y objeciones en PostgreSQL y genera reporte + propuestas de contenido para aprobación humana.
4. **Habilitar lectura de `?ref=IG-XXXX` en el Web Chat (`DrawerChatIa`)** para que Ventas herede contexto sin repetir preguntas.
5. **Reglas innegociables vigentes:**
   - 0 conversaciones libres agente-a-agente en producción (toda retroalimentación pasa por tablas SQL auditadas).
   - 100% de publicación en redes, descuentos, cotizaciones, B2B y pauta paga bajo aprobación humana.
   - Facebook y WhatsApp Cloud API se activan únicamente en Fase 2/3 tras validar tracción en Instagram y rentabilidad.

## 4. Acciones y Responsables
| Acción | Responsable | Fase / Prioridad | Estado |
|---|---|---|---|
| Dar de alta `asistente-marca-contenido` en `.agents/agents/` y `CATALOGO_DE_ROLES.md` | Sala de Gerencias | Fase 1 (Alta) | En progreso |
| Sincronizar catálogo Web → PostgreSQL y crear migración SQL de atribución/handoff | Tecnología / Comercial | Fase 1 (Alta) | En progreso |
| Crear workflows n8n `03-cruda-marketing-instagram-mvp.json` y `04-cruda-digest-marketing-semanal.json` | Comercial / n8n | Fase 1 (Alta) | En progreso |
| Conectar parámetro `?ref=` en `DrawerChatIa` y puente `/api/ai-chat` | Tecnología / Web | Fase 1 (Alta) | En progreso |
| Documentar costos unitarios reales por SKU/talla, huacal/flete por peso y tope semanal de moldes UHPC | Fundadores + `asistente-empresarial` | Pre-pauta (Crítica) | Pendiente |
| Configurar Cuenta Instagram Profesional + Página Facebook + Meta App + n8n en HTTPS público | Fundadores | Pre-activación IG | Pendiente |

## 5. Criterios para Revisar esta Decisión
- **Paso a Fase 2 (WhatsApp Cloud API + automatización avanzada):** alcanzar ≥ 15 pedidos pagados con tasa de conversión de cotización ≥ 20% y costos/márgenes validados.
- **Paso a Meta Ads y apertura de Facebook:** margen neto verificado ≥ 35–40%, capacidad ociosa de taller ≥ 30% y volumen ≥ 30 conversaciones calificadas/semana.

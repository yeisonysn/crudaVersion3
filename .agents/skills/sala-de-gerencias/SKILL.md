---
name: sala-de-gerencias
description: >-
  Orquesta la Sala de Gerencias de CRUDA: coordina debates y decisiones entre
  `asistente-comercial` y `asistente-empresarial` (y futuros roles gerenciales),
  gestiona memorandos y actas en `CRUDA/SALA_DE_GERENCIAS/`, y aplica el estándar
  para dar de alta nuevos roles gerenciales sin duplicar responsabilidades.
  Usar cuando el usuario pida convocar una junta de gerencias, coordinar roles
  de CRUDA, revisar el organigrama de agentes o crear un nuevo rol gerencial.
---

# Sala de Gerencias — CRUDA (Skill Orquestador)

Runbook para moderar la **Sala de Gerencias** de CRUDA como mesa directiva apoyada por subagentes especializados.

## Archivos Rectores
- Mapa maestro: `CRUDA/SALA_DE_GERENCIAS/README.md`
- Inventario de roles y fronteras: `CRUDA/SALA_DE_GERENCIAS/CATALOGO_DE_ROLES.md`
- Reglas de comunicación y resolución de tensiones: `CRUDA/SALA_DE_GERENCIAS/PROTOCOLO_COMUNICACION.md`
- Plantillas: `CRUDA/SALA_DE_GERENCIAS/memorandos/_PLANTILLA_MEMO.md` y `CRUDA/SALA_DE_GERENCIAS/actas/_PLANTILLA_ACTA.md`

---

## Procedimiento 1: Convocar una Junta de Gerencias

1. **Cargar memoria vigente:** Revisa `CRUDA/SALA_DE_GERENCIAS/actas/` y `memorandos/` para conocer políticas ya aprobadas y asuntos abiertos.
2. **Definir agenda acotada:** Formula el problema en 1–3 preguntas claras y verifica en `CATALOGO_DE_ROLES.md` qué gerencias deben intervenir.
3. **Invocar subagentes con ángulos complementarios:**
   - Invoca `asistente-comercial` (arquitectura de ventas IA, experiencia de cliente, conversión, CRM, n8n, WhatsApp, handoff).
   - Invoca `asistente-empresarial` (rentabilidad, márgenes, fletes/huacales, capacidad de taller UHPC y ROI).
   - *Tip:* Pueden lanzarse en paralelo para obtener posturas independientes sin sesgo, y luego hacer una ronda cruzada de validación si surge una tensión concreta.
4. **Sintetizar para los fundadores:**
   - **Acuerdos:** en qué coinciden ambas gerencias.
   - **Tensiones reales:** dónde chocan (ej. conversión/velocidad vs. margen/capacidad), sin maquillar el conflicto.
   - **Opciones recomendadas:** priorizadas por fase, costo y riesgo, dejando clara la decisión que requieren los fundadores.
5. **Persistir resultados:**
   - Si queda una consulta pendiente entre gerencias, crea el memorando en `CRUDA/SALA_DE_GERENCIAS/memorandos/`.
   - Cuando los fundadores aprueben una decisión, redacta el acta en `CRUDA/SALA_DE_GERENCIAS/actas/ACTA-YYYYMMDD-<slug>.md`.

---

## Procedimiento 2: Crear un Nuevo Rol Gerencial

1. Revisa primero `CRUDA/SALA_DE_GERENCIAS/CATALOGO_DE_ROLES.md` para confirmar que existe un disparador real de negocio y no se solapa con un rol activo.
2. Crea la definición viva en `.agents/agents/<nombre-rol>.md` con frontmatter estándar (`name`, `description`, `tools`, `mainAgent: false`, `subagent: true`), declarando explícitamente:
   - Dominio y fronteras frente a los demás roles.
   - Regla de inspección obligatoria del repositorio y rigor documental.
   - Protocolo de comunicación inter-gerencial con regla anti-bucle.
3. Crea el enlace simbólico visible en `CRUDA/SALA_DE_GERENCIAS/roles/<nombre-rol>.md` apuntando a `../../../.agents/agents/<nombre-rol>.md`.
4. Actualiza `CRUDA/SALA_DE_GERENCIAS/CATALOGO_DE_ROLES.md` (tablas de Roles Activos y Matriz de Fronteras) y `CRUDA/SALA_DE_GERENCIAS/README.md`.

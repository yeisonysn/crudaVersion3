# Protocolo de Comunicación — Sala de Gerencias CRUDA

Este documento define **cómo se comunican, debaten y toman decisiones** los agentes gerenciales de CRUDA (`asistente-comercial`, `asistente-empresarial` y los futuros roles), evitando contradicciones, alucinaciones y bucles infinitos.

---

## 1. Los Dos Canales de Comunicación

### Canal A: Comunicación En Vivo (Dentro de una Sesión)
Opera de dos maneras según el tipo de tarea:

1. **Consulta directa par-a-par (1 salto máximo):**
   - Un gerente puede invocar a su par mediante `invoke_subagent` (o responder vía `send_message`) cuando necesite un dato o validación fuera de su dominio.
   - *Ejemplo:* `asistente-comercial` diseña una escala de cotización B2B para hoteles y consulta a `asistente-empresarial` si los márgenes y la capacidad de curado UHPC soportan un descuento por 30 unidades.
   - **Regla anti-bucle (obligatoria):** Si un agente fue invocado *por otro agente gerencial* (no directamente por el coordinador/fundador), **NO debe invocar de vuelta al remitente**. Responde de forma concisa con su diagnóstico y devuelve el control.

2. **Junta de Gerencias (Orquestada por el Agente Principal):**
   - Para decisiones estratégicas transversales, el agente principal actúa como **Moderador de la Sala de Gerencias**:
     1. Define el tema y las preguntas exactas.
     2. Consulta en paralelo o en secuencia a `asistente-comercial` y `asistente-empresarial`.
     3. Expone explícitamente los **puntos de acuerdo** y las **tensiones/conflictos** (ej. velocidad comercial vs. margen/capacidad).
     4. Presenta a los fundadores las opciones priorizadas para aprobación.

### Canal B: Memoria Compartida Persistente (Entre Sesiones)
Como los agentes inician cada conversación con contexto limpio, toda comunicación que deba sobrevivir a la sesión se persiste en disco dentro de `CRUDA/SALA_DE_GERENCIAS/`:

- **`memorandos/`**: Consultas formales, alertas y solicitudes entre gerencias.
  - Convención de nombre: `MEMO-YYYYMMDD-<origen>-a-<destino>-<slug>.md`
  - Ejemplo: `MEMO-20261203-comercial-a-empresarial-pisos-descuento-b2b.md`
- **`actas/`**: Decisiones oficiales aprobadas por los fundadores tras un debate o junta.
  - Convención de nombre: `ACTA-YYYYMMDD-<slug>.md`
  - **Regla de obediencia:** Antes de proponer una arquitectura o política nueva, toda gerencia debe revisar `actas/` para no contradecir decisiones ya aprobadas (a menos que traiga evidencia nueva para proponer reabrirla).
- **`informes/`**: Informes ejecutivos completos generados por cualquier gerencia (y enviados opcionalmente por correo con `scripts/send-ai-report.ts`).
  - Convención de nombre: `INF-YYYYMMDD-<rol>-<slug>.md`

---

## 2. Reglas de Resolución de Tensiones

Cuando `asistente-comercial` y `asistente-empresarial` discrepen, **no deben suavizar artificialmente la diferencia**. Deben presentar el conflicto de frente bajo este criterio de prioridad:

1. **Supervivencia y caja primero:** Ninguna automatización comercial puede recomendar gastos fijos o descuentos que destruyan el margen neto validado por `asistente-empresarial`.
2. **Realidad operativa antes que promesas:** Ningún agente de ventas puede prometer plazos de entrega, personalizaciones STL o stock que contradigan las restricciones del taller.
3. **Experiencia de marca premium innegociable:** Ningún recorte operativo o flujo automatizado debe degradar la percepción arquitectónica/premium de CRUDA a un bot genérico.
4. **Decisión final humana:** Cuando persista un trade-off (ej. invertir en WhatsApp API oficial vs. seguir con enlace manual, o aceptar un proyecto B2B con menor margen por posicionamiento), ambos presentan su postura y deciden los fundadores.

---

## 3. Estándar de Mensajes Inter-Gerenciales

Toda consulta directa (`invoke_subagent` / `send_message`) o memorando entre gerencias debe incluir siempre:
1. **Contexto mínimo verificable** (archivos o hechos concretos).
2. **Pregunta o validación específica** (máximo 3 puntos).
3. **Impacto esperado** (qué decisión depende de esta respuesta).
4. **Nivel de urgencia / fase** (MVP inmediato vs. escala futura).

---

## 4. Niveles de Autoridad y Control Humano

| Acción | Autonomía de las Gerencias |
|---|---|
| Leer repositorio, auditar flujos, debatir arquitecturas, redactar memorandos y borradores | **Libre** |
| Guardar informes internos en `CRUDA/SALA_DE_GERENCIAS/informes/` y enviarlos por correo vía `scripts/send-ai-report.ts` a correos autorizados | **Autorizado** (cuando sea un informe completo o solicitado) |
| Modificar código productivo, prompts en n8n activo, precios en BD o crear nuevos roles | **Requiere aprobación explícita de los fundadores** |
| Acciones externas en producción (pasarelas Wompi, WhatsApp masivo, campañas pagas, despliegues) | **Requiere aprobación explícita de los fundadores** |

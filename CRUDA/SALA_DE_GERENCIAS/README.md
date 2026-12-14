# Sala de Gerencias — CRUDA

Centro de gobierno, coordinación inter-gerencial y control de roles de IA para dirigir **CRUDA** (marca colombiana de materas y objetos arquitectónicos de concreto UHPC de diseño premium).

---

## 1. Arquitectura Gerencial (Organigrama Vivo)

```
                     ┌──────────────────────────────────────┐
                     │        FUNDADORES / DIRECCIÓN        │
                     │   (Decisiones finales y aprobación)  │
                     └──────────────────┬───────────────────┘
                                        │
                        ┌───────────────┴───────────────┐
                        │   MESA / SALA DE GERENCIAS    │
                        │ (Orquestación + Memoria Viva) │
                        └───────┬───────────────┬───────┘
                                │               │
          ┌─────────────────────▼─────┐   ┌─────▼─────────────────────┐
          │   asistente-empresarial   │◄─►│    asistente-comercial    │
          │  Estrategia, Rentabilidad │   │  Ventas IA, CRM, Canales  │
          │  Pricing, Costos, Taller  │   │  n8n, WhatsApp, Embudo    │
          └───────────────────────────┘   └───────────────────────────┘
                     ▲                                   ▲
                     │         (Próxima expansión)       │
        ┌────────────┴───────────┬───────────────────────┴────────────┐
        │ asistente-operaciones  │ asistente-marca-contenido          │
        │ asistente-producto-3d  │ asistente-tecnologia               │
        └────────────────────────┴────────────────────────────────────┘
```

---

## 2. Estructura de Carpetas

> **Nota técnica clave sobre descubrimiento de agentes:**  
> Antigravity descubre y carga los subagentes activos desde `.agents/agents/*.md` en la raíz del repositorio. Para mantener **una sola fuente de verdad** sin perder visibilidad, la carpeta `roles/` aquí abajo contiene enlaces directos a esos archivos vivos: editar cualquiera de ellos actualiza inmediatamente el agente real.

```text
CRUDA/SALA_DE_GERENCIAS/
├── README.md                              # Este mapa maestro de la Sala de Gerencias
├── CATALOGO_DE_ROLES.md                   # Inventario de roles activos, fronteras y roadmap de nuevos roles
├── PROTOCOLO_COMUNICACION.md              # Cómo conversan, debaten y escalan las gerencias
├── roles/                                 # Acceso visible a los agentes activos (enlaces a .agents/agents/)
│   ├── asistente-empresarial.md
│   ├── asistente-comercial.md
│   └── asistente-marca-contenido.md
├── briefs/                                # Encargos puntuales de sesión o debate
│   └── 01-debate-arquitectura-comercial.md
├── memorandos/                            # Consultas y respuestas entre gerencias (trazabilidad asíncrona)
│   └── _PLANTILLA_MEMO.md
├── actas/                                 # Decisiones aprobadas por los fundadores (políticas vigentes)
│   └── _PLANTILLA_ACTA.md
└── informes/                              # Informes ejecutivos emitidos (antes de enviarse por correo)
```

---

## 3. Cómo Usar la Sala de Gerencias

| Objetivo | Qué pedir en el chat |
|---|---|
| **Debate comercial profundo** | *"Activa a `asistente-comercial` con el brief `CRUDA/SALA_DE_GERENCIAS/briefs/01-debate-arquitectura-comercial.md`"* |
| **Auditoría de rentabilidad o costos** | *"Pídele a `asistente-empresarial` un diagnóstico de márgenes y fletes"* |
| **Junta de Gerencias (ambos roles)** | *"Convoca Junta de Gerencias sobre [tema: ej. política de descuentos B2B / inversión en CRM]"* |
| **Crear un nuevo rol gerencial** | *"Revisa `CATALOGO_DE_ROLES.md` y crea el rol `asistente-operaciones` siguiendo el estándar de la Sala de Gerencias"* |
| **Revisar decisiones tomadas** | Consultar `CRUDA/SALA_DE_GERENCIAS/actas/` |

---

## 4. Principios Rectores de Gobierno

1. **Evidencia real sobre teoría:** Ninguna gerencia inventa métricas, precios ni integraciones. Todo análisis parte de los archivos reales del repositorio (`src/`, `server/`, `cruda-lab/`, `docs/`, `CRUDA/`).
2. **Tensión constructiva, no eco:** Comercial busca maximizar conversión y velocidad; Empresarial protege margen, caja y capacidad de taller. Esa fricción sana es el valor de la Sala de Gerencias.
3. **Un rol solo se crea cuando hay dolor real:** No creamos departamentos ficticios por estética. Ver criterios de activación en [`CATALOGO_DE_ROLES.md`](./CATALOGO_DE_ROLES.md).
4. **Control humano en decisiones críticas:** Precios finales, descuentos fuera de política, compras de herramientas pagas, envíos masivos y cambios en producción requieren aprobación de los fundadores.

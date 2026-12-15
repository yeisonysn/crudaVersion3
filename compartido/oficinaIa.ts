export type EstadoAgenteIa = 'trabajando' | 'disponible' | 'pensando' | 'error';

export type AreaEmpresaCruda =
  | 'direccion'
  | 'ventas'
  | 'marketing'
  | 'tecnologia'
  | 'produccion'
  | 'inventario'
  | 'logistica'
  | 'finanzas';

export type AreaVacanteIa =
  | 'ventas'
  | 'marketing'
  | 'produccion'
  | 'inventario'
  | 'logistica'
  | 'finanzas';

export type TipoConectorAgente =
  | 'cruda_internal'
  | 'gemini_api'
  | 'n8n_webhook'
  | 'http_webhook'
  | 'simulacion';

export type ZonaOficinaId =
  | 'escritorios'
  | 'servidores'
  | 'cafeteria'
  | 'sala_reuniones';

export type PrioridadTareaIa = 'baja' | 'media' | 'alta' | 'critica';

export type EstadoTareaIa = 'pendiente' | 'en_progreso' | 'completada' | 'error';

export type AccesorioAvatar = 'ninguno' | 'gafas' | 'headset' | 'casco' | 'corbata' | 'boina';

export interface AparienciaAvatar16Bit {
  pielHex: string;
  cabelloHex: string;
  camisaHex: string;
  pantalonHex: string;
  acentoHex: string;
  accesorio: AccesorioAvatar;
}

export interface ConfiguracionConectorAgente {
  tipo: TipoConectorAgente;
  modeloIa?: string;
  webhookUrl?: string;
  metodoHttp?: 'POST';
  timeoutMs?: number;
  cabeceraSecreta?: boolean;
}

export interface AgenteOficinaIa {
  id: string;
  slug: string;
  nombre: string;
  cargo: string;
  area: AreaEmpresaCruda;
  descripcion: string;
  instruccionesSistema: string;
  estado: EstadoAgenteIa;
  mensajeEstado: string;
  tareaActualId: string | null;
  estacionId: string;
  zonaBase: ZonaOficinaId;
  apariencia: AparienciaAvatar16Bit;
  conector: ConfiguracionConectorAgente;
  esSemilla: boolean;
  tareasCompletadas: number;
  ultimaActividad: string;
  creadoEn: string;
}

export interface TareaOficinaIa {
  id: string;
  titulo: string;
  instrucciones: string;
  agenteId: string;
  prioridad: PrioridadTareaIa;
  estado: EstadoTareaIa;
  conectorUsado?: TipoConectorAgente;
  resultado?: string;
  errorDetalle?: string;
  latenciaMs?: number;
  creadaEn: string;
  actualizadaEn: string;
}

export type EstadoVacanteIa = 'proyectada' | 'prioritaria' | 'cubierta';

export interface VacanteOficinaIa {
  id: string;
  cargo: string;
  area: AreaVacanteIa;
  resumen: string;
  disparadorNegocio: string;
  impactoEsperado: string;
  integracionesSugeridas: string[];
  conectorRecomendado: TipoConectorAgente;
  instruccionesBase: string;
  prioridad: PrioridadTareaIa;
  estado: EstadoVacanteIa;
  agenteContratadoId?: string;
  esSemilla: boolean;
  creadaEn: string;
}

export type TipoEventoActividadOficina =
  | 'tarea_iniciada'
  | 'tarea_completada'
  | 'tarea_error'
  | 'estado_cambiado'
  | 'agente_creado'
  | 'vacante_creada'
  | 'vacante_contratada'
  | 'reunion_convocada';

export interface RegistroActividadOficinaIa {
  id: string;
  tipo: TipoEventoActividadOficina;
  agenteId?: string;
  agenteNombre?: string;
  mensaje: string;
  detalle?: string;
  conector?: TipoConectorAgente;
  latenciaMs?: number;
  timestamp: string;
}

export interface EstadoConectoresServidor {
  crudaInternal: boolean;
  geminiConfigurado: boolean;
  n8nWebhookConfigurado: boolean;
  entorno: 'vercel' | 'local';
}

export interface SnapshotOficinaIa {
  agentes: AgenteOficinaIa[];
  tareas: TareaOficinaIa[];
  vacantes: VacanteOficinaIa[];
  actividades: RegistroActividadOficinaIa[];
  conectores: EstadoConectoresServidor;
  actualizadoEn: string;
}

export type EspecialidadEstacionVisual =
  | 'orquestador'
  | 'comercial'
  | 'marketing'
  | 'investigador'
  | 'programador'
  | 'revisor'
  | 'operaciones'
  | 'finanzas';

export type TipoMuebleIsometrico =
  | 'escritorio_pc'
  | 'totem_orquestador'
  | 'caballete_marketing'
  | 'estante_investigador'
  | 'rack_servidor'
  | 'consola_red'
  | 'barra_cafe'
  | 'dispensador_cafe'
  | 'mesa_cafe'
  | 'sofa_lounge'
  | 'mesa_reuniones'
  | 'pizarra_reuniones'
  | 'matera_cruda'
  | 'pedestal_cruda';

export interface ElementoMuebleOficina {
  id: string;
  etiqueta: string;
  subtitulo: string;
  tipo: TipoMuebleIsometrico;
  especialidad?: EspecialidadEstacionVisual;
  zona: ZonaOficinaId;
  gx: number;
  gy: number;
  asientoGx?: number;
  asientoGy?: number;
  bloqueaPaso: boolean;
  colorAcento?: string;
}

export const DIMENSIONES_GRILLA_OFICINA = {
  columnas: 14,
  filas: 12,
} as const;

export const ETIQUETAS_ESTADO_AGENTE: Record<
  EstadoAgenteIa,
  { etiqueta: string; colorHex: string; badgeBg: string; badgeText: string }
> = {
  trabajando: {
    etiqueta: 'Trabajando',
    colorHex: '#22C55E',
    badgeBg: 'bg-emerald-500/15 border-emerald-400/50',
    badgeText: 'text-emerald-300',
  },
  disponible: {
    etiqueta: 'Disponible',
    colorHex: '#38BDF8',
    badgeBg: 'bg-sky-500/15 border-sky-400/50',
    badgeText: 'text-sky-300',
  },
  pensando: {
    etiqueta: 'Pensando',
    colorHex: '#F59E0B',
    badgeBg: 'bg-amber-500/15 border-amber-400/50',
    badgeText: 'text-amber-300',
  },
  error: {
    etiqueta: 'Error',
    colorHex: '#EF4444',
    badgeBg: 'bg-red-500/15 border-red-400/50',
    badgeText: 'text-red-300',
  },
};

export const ETIQUETAS_AREA_EMPRESA: Record<AreaEmpresaCruda, string> = {
  direccion: 'Dirección & Orquestación',
  ventas: 'Ventas & Comercial',
  marketing: 'Marketing & Marca',
  tecnologia: 'Ingeniería & QA',
  produccion: 'Producción UHPC',
  inventario: 'Inventario & Stock',
  logistica: 'Logística & Envíos',
  finanzas: 'Finanzas & Márgenes',
};

export const ETIQUETAS_AREA_VACANTE: Record<AreaVacanteIa, { etiqueta: string; colorHex: string }> = {
  ventas: { etiqueta: 'Ventas', colorHex: '#D95D24' },
  marketing: { etiqueta: 'Marketing', colorHex: '#EC4899' },
  produccion: { etiqueta: 'Producción', colorHex: '#B6A17E' },
  inventario: { etiqueta: 'Inventario', colorHex: '#38BDF8' },
  logistica: { etiqueta: 'Logística', colorHex: '#22C55E' },
  finanzas: { etiqueta: 'Finanzas', colorHex: '#A855F7' },
};

export const ETIQUETAS_CONECTOR_AGENTE: Record<
  TipoConectorAgente,
  { nombre: string; resumen: string }
> = {
  cruda_internal: {
    nombre: 'Motor Operativo CRUDA',
    resumen: 'Analiza catálogo real, stock por talla/color, pedidos y contactos del servidor.',
  },
  gemini_api: {
    nombre: 'Gemini AI (Google)',
    resumen: 'Ejecuta razonamiento generativo con contexto vivo de CRUDA vía GEMINI_API_KEY.',
  },
  n8n_webhook: {
    nombre: 'Flujo n8n Webhook',
    resumen: 'Dispara flujos automatizados en n8n con firma X-CRUDA-Secret y payload estructurado.',
  },
  http_webhook: {
    nombre: 'Webhook / API Externa',
    resumen: 'Conecta microservicios HTTPS externos, agentes custom, Make o pasarelas.',
  },
  simulacion: {
    nombre: 'Sandbox Simulado',
    resumen: 'Ejecución determinista de prueba para prototipar prompts y flujos sin costo.',
  },
};

export const ETIQUETAS_ZONA_OFICINA: Record<
  ZonaOficinaId,
  { nombre: string; descripcion: string }
> = {
  escritorios: {
    nombre: 'Estaciones de Trabajo',
    descripcion: 'Escritorios isométricos con terminales de operación, código, ventas e investigación.',
  },
  servidores: {
    nombre: 'Nodos & Servidores',
    descripcion: 'Racks de API Vercel, webhooks n8n, pasarela Wompi y modelos de IA.',
  },
  cafeteria: {
    nombre: 'Cafetería CRUDA',
    descripcion: 'Barra de café colombiano y lounge donde descansan los agentes disponibles.',
  },
  sala_reuniones: {
    nombre: 'Sala de Reuniones',
    descripcion: 'Mesa ejecutiva de la Sala de Gerencias para coordinación y planeación.',
  },
};

export const MUEBLES_OFICINA_ISOMETRICA: readonly ElementoMuebleOficina[] = [
  // Sala de Reuniones (gx: 0..3, gy: 0..3)
  {
    id: 'pizarra-gerencias',
    etiqueta: 'Pizarra Sala de Gerencias',
    subtitulo: 'Roadmap trimestral, KPIs de conversión y lotes UHPC',
    tipo: 'pizarra_reuniones',
    zona: 'sala_reuniones',
    gx: 2,
    gy: 0,
    asientoGx: 2,
    asientoGy: 1,
    bloqueaPaso: true,
    colorAcento: '#B6A17E',
  },
  {
    id: 'mesa-reuniones-a',
    etiqueta: 'Mesa de Juntas CRUDA (Oeste)',
    subtitulo: 'Coordinación entre Orquestador y especialistas IA',
    tipo: 'mesa_reuniones',
    zona: 'sala_reuniones',
    gx: 1,
    gy: 2,
    asientoGx: 1,
    asientoGy: 3,
    bloqueaPaso: true,
    colorAcento: '#8C6239',
  },
  {
    id: 'mesa-reuniones-b',
    etiqueta: 'Mesa de Juntas CRUDA (Este)',
    subtitulo: 'Planos arquitectónicos y muestras de acabado mineral',
    tipo: 'mesa_reuniones',
    zona: 'sala_reuniones',
    gx: 2,
    gy: 2,
    asientoGx: 2,
    asientoGy: 3,
    bloqueaPaso: true,
    colorAcento: '#8C6239',
  },
  {
    id: 'matera-reuniones',
    etiqueta: 'Matera Monolito Gris Natural',
    subtitulo: 'Pieza UHPC de exhibición en Sala de Gerencias',
    tipo: 'matera_cruda',
    zona: 'sala_reuniones',
    gx: 0,
    gy: 1,
    bloqueaPaso: true,
    colorAcento: '#9E9B95',
  },

  // Oficina Central del Orquestador (Podio Ejecutivo Central gx: 5..7, gy: 1..3)
  {
    id: 'totem-kpis-central',
    etiqueta: 'Tablero Maestro de Supervisión IA',
    subtitulo: 'Radar ejecutivo en vivo de tareas, SLA y coordinación del equipo',
    tipo: 'totem_orquestador',
    zona: 'escritorios',
    gx: 6,
    gy: 1,
    bloqueaPaso: true,
    colorAcento: '#D2BC9B',
  },
  {
    id: 'desk-orquestador',
    etiqueta: 'Oficina Central · Orquestador',
    subtitulo: 'Puente de mando panorámico con supervisión multi-agente 360°',
    tipo: 'escritorio_pc',
    especialidad: 'orquestador',
    zona: 'escritorios',
    gx: 6,
    gy: 2,
    asientoGx: 6,
    asientoGy: 3,
    bloqueaPaso: true,
    colorAcento: '#D2BC9B',
  },

  // Estudio Creativo de Marketing & Diseño (gx: 2..4, gy: 4..6)
  {
    id: 'caballete-marketing',
    etiqueta: 'Moodboard & Caballete de Campañas',
    subtitulo: 'Guiones de Reels IG/FB, dirección de arte brutalista y métricas ROAS',
    tipo: 'caballete_marketing',
    zona: 'escritorios',
    gx: 2,
    gy: 5,
    bloqueaPaso: true,
    colorAcento: '#EC4899',
  },
  {
    id: 'desk-expansion-1',
    etiqueta: 'Estudio Creativo · Marketing & Diseño',
    subtitulo: 'Mesa de diseño con campañas, tableta gráfica, aro de luz y paletas minerales',
    tipo: 'escritorio_pc',
    especialidad: 'marketing',
    zona: 'escritorios',
    gx: 3,
    gy: 5,
    asientoGx: 3,
    asientoGy: 6,
    bloqueaPaso: true,
    colorAcento: '#EC4899',
  },

  // Hub Comercial CRM & Cotizaciones (gx: 5..6, gy: 6..7)
  {
    id: 'desk-comercial',
    etiqueta: 'Hub Comercial · CRM & Cotizaciones',
    subtitulo: 'Embudo Kanban B2C/B2B, WhatsApp en vivo e impresora de cotizaciones COP',
    tipo: 'escritorio_pc',
    especialidad: 'comercial',
    zona: 'escritorios',
    gx: 5,
    gy: 6,
    asientoGx: 5,
    asientoGy: 7,
    bloqueaPaso: true,
    colorAcento: '#D95D24',
  },

  // Mesa de Auditoría, Seguridad & QA — Revisor (gx: 8, gy: 4..5)
  {
    id: 'desk-revisor',
    etiqueta: 'Consola QA · Auditoría & Márgenes',
    subtitulo: 'Verificación AppSec, control de descuentos, sellos QA y expedientes',
    tipo: 'escritorio_pc',
    especialidad: 'revisor',
    zona: 'escritorios',
    gx: 8,
    gy: 4,
    asientoGx: 8,
    asientoGy: 5,
    bloqueaPaso: true,
    colorAcento: '#A855F7',
  },

  // Rig de Código Multi-Monitor — Programador (gx: 10, gy: 4..5)
  {
    id: 'desk-programador',
    etiqueta: 'Dev Rig · Ingeniería & Código',
    subtitulo: 'Monitor vertical + ultrawide con código vivo, patito de debugging y torre RGB',
    tipo: 'escritorio_pc',
    especialidad: 'programador',
    zona: 'escritorios',
    gx: 10,
    gy: 4,
    asientoGx: 10,
    asientoGy: 5,
    bloqueaPaso: true,
    colorAcento: '#22C55E',
  },

  // Laboratorio I+D — Investigador (gx: 9..10, gy: 7..8)
  {
    id: 'desk-investigador',
    etiqueta: 'Laboratorio I+D · Documentos & Muestras',
    subtitulo: 'Dossiers técnicos, cubos de concreto UHPC en 4 tonos y escáner láser STL',
    tipo: 'escritorio_pc',
    especialidad: 'investigador',
    zona: 'escritorios',
    gx: 9,
    gy: 7,
    asientoGx: 9,
    asientoGy: 8,
    bloqueaPaso: true,
    colorAcento: '#38BDF8',
  },
  {
    id: 'estante-muestras-id',
    etiqueta: 'Archivo de Moldes & Pigmentos UHPC',
    subtitulo: 'Probetas minerales, planos enrollados y prototipos geométricos',
    tipo: 'estante_investigador',
    zona: 'escritorios',
    gx: 10,
    gy: 7,
    bloqueaPaso: true,
    colorAcento: '#38BDF8',
  },

  // Banco Técnico de Taller, Inventario & Logística (gx: 5..6, gy: 9..10)
  {
    id: 'matera-operaciones',
    etiqueta: 'Matera Prisma Carbón',
    subtitulo: 'Concreto pigmentado negro basalto con follaje tropical',
    tipo: 'matera_cruda',
    zona: 'escritorios',
    gx: 5,
    gy: 9,
    bloqueaPaso: true,
    colorAcento: '#3B3A37',
  },
  {
    id: 'desk-expansion-2',
    etiqueta: 'Banco Técnico · Producción & Logística',
    subtitulo: 'Maqueta de huacal protector, lector de stock, báscula y loteado UHPC',
    tipo: 'escritorio_pc',
    especialidad: 'operaciones',
    zona: 'escritorios',
    gx: 6,
    gy: 9,
    asientoGx: 6,
    asientoGy: 10,
    bloqueaPaso: true,
    colorAcento: '#F59E0B',
  },

  // Consola de Finanzas & Conciliación Wompi (gx: 9, gy: 10..11)
  {
    id: 'desk-expansion-3',
    etiqueta: 'Mesa Financiera · Márgenes & Wompi',
    subtitulo: 'Monitor de flujo de caja COP, conciliación de pagos y calculadora contable',
    tipo: 'escritorio_pc',
    especialidad: 'finanzas',
    zona: 'escritorios',
    gx: 9,
    gy: 10,
    asientoGx: 9,
    asientoGy: 11,
    bloqueaPaso: true,
    colorAcento: '#10B981',
  },

  // Cuarto de Servidores (gx: 11..13, gy: 0..5)
  {
    id: 'rack-vercel-api',
    etiqueta: 'Servidor 01 · Vercel & Express API',
    subtitulo: 'Rutas protegidas JWT, catálogo STL, pedidos y seguridad CSP',
    tipo: 'rack_servidor',
    zona: 'servidores',
    gx: 12,
    gy: 0,
    asientoGx: 11,
    asientoGy: 1,
    bloqueaPaso: true,
    colorAcento: '#22C55E',
  },
  {
    id: 'rack-n8n-engine',
    etiqueta: 'Servidor 02 · Bus n8n & Webhooks',
    subtitulo: 'Orquestación de eventos WhatsApp, Meta IG/FB y Drive',
    tipo: 'rack_servidor',
    zona: 'servidores',
    gx: 13,
    gy: 1,
    asientoGx: 12,
    asientoGy: 2,
    bloqueaPaso: true,
    colorAcento: '#F59E0B',
  },
  {
    id: 'rack-ai-cluster',
    etiqueta: 'Servidor 03 · Modelos IA & Datos',
    subtitulo: 'Conectores Gemini, memoria contextual y almacén transaccional',
    tipo: 'rack_servidor',
    zona: 'servidores',
    gx: 13,
    gy: 3,
    asientoGx: 12,
    asientoGy: 3,
    bloqueaPaso: true,
    colorAcento: '#38BDF8',
  },
  {
    id: 'consola-telemetria',
    etiqueta: 'Consola NOC de Telemetría',
    subtitulo: 'Monitoreo de latencia, webhooks y salud de conectores',
    tipo: 'consola_red',
    zona: 'servidores',
    gx: 12,
    gy: 4,
    asientoGx: 11,
    asientoGy: 4,
    bloqueaPaso: true,
    colorAcento: '#38BDF8',
  },
  {
    id: 'pedestal-vitrina',
    etiqueta: 'Pedestal Showroom UHPC',
    subtitulo: 'Prototipo escala 1:1 de colección arquitectónica CRUDA',
    tipo: 'pedestal_cruda',
    zona: 'servidores',
    gx: 12,
    gy: 9,
    bloqueaPaso: true,
    colorAcento: '#D2BC9B',
  },

  // Cafetería & Lounge (gx: 0..3, gy: 7..11)
  {
    id: 'dispensador-cafe',
    etiqueta: 'Estación de Agua & Cold Brew',
    subtitulo: 'Recarga rápida para agentes en turno continuo',
    tipo: 'dispensador_cafe',
    zona: 'cafeteria',
    gx: 0,
    gy: 7,
    asientoGx: 1,
    asientoGy: 7,
    bloqueaPaso: true,
    colorAcento: '#38BDF8',
  },
  {
    id: 'barra-espresso',
    etiqueta: 'Barra de Café Origen Huila',
    subtitulo: 'Máquina espresso 16-bit siempre encendida',
    tipo: 'barra_cafe',
    zona: 'cafeteria',
    gx: 0,
    gy: 9,
    asientoGx: 1,
    asientoGy: 9,
    bloqueaPaso: true,
    colorAcento: '#D95D24',
  },
  {
    id: 'mesa-cafe-central',
    etiqueta: 'Mesa de Café & Ideas',
    subtitulo: 'Punto de encuentro informal para agentes disponibles',
    tipo: 'mesa_cafe',
    zona: 'cafeteria',
    gx: 2,
    gy: 9,
    asientoGx: 2,
    asientoGy: 8,
    bloqueaPaso: true,
    colorAcento: '#C9A66B',
  },
  {
    id: 'sofa-brutalista',
    etiqueta: 'Sofá Lounge Concreto & Cuero',
    subtitulo: 'Zona de pausa activa estilo Habbo VIP',
    tipo: 'sofa_lounge',
    zona: 'cafeteria',
    gx: 2,
    gy: 11,
    asientoGx: 3,
    asientoGy: 11,
    bloqueaPaso: true,
    colorAcento: '#9C522B',
  },
  {
    id: 'matera-cafeteria',
    etiqueta: 'Matera Cilindro Terracota',
    subtitulo: 'Pigmento mineral terracota cálido hecho a mano',
    tipo: 'matera_cruda',
    zona: 'cafeteria',
    gx: 0,
    gy: 11,
    bloqueaPaso: true,
    colorAcento: '#B85D3B',
  },
] as const;

export const ESTACIONES_ESCRITORIO_IDS = [
  'desk-orquestador',
  'desk-comercial',
  'desk-investigador',
  'desk-programador',
  'desk-revisor',
  'desk-expansion-1',
  'desk-expansion-2',
  'desk-expansion-3',
] as const;

export const PALETAS_AVATAR_PRESET: readonly {
  nombre: string;
  apariencia: AparienciaAvatar16Bit;
}[] = [
  {
    nombre: 'Ejecutivo Arena CRUDA',
    apariencia: {
      pielHex: '#E8B896',
      cabelloHex: '#2A211B',
      camisaHex: '#D2BC9B',
      pantalonHex: '#232629',
      acentoHex: '#B6A17E',
      accesorio: 'corbata',
    },
  },
  {
    nombre: 'Comercial Terracota',
    apariencia: {
      pielHex: '#D99B72',
      cabelloHex: '#3B2314',
      camisaHex: '#D95D24',
      pantalonHex: '#1F2428',
      acentoHex: '#F38C5C',
      accesorio: 'headset',
    },
  },
  {
    nombre: 'Investigador Cian Lab',
    apariencia: {
      pielHex: '#F2C9A5',
      cabelloHex: '#593A27',
      camisaHex: '#2563EB',
      pantalonHex: '#1E293B',
      acentoHex: '#38BDF8',
      accesorio: 'gafas',
    },
  },
  {
    nombre: 'Ingeniero Terminal',
    apariencia: {
      pielHex: '#C6865C',
      cabelloHex: '#18181B',
      camisaHex: '#16A34A',
      pantalonHex: '#181B20',
      acentoHex: '#4ADE80',
      accesorio: 'headset',
    },
  },
  {
    nombre: 'Auditor Violeta',
    apariencia: {
      pielHex: '#E6B48E',
      cabelloHex: '#475569',
      camisaHex: '#7C3AED',
      pantalonHex: '#1E1B2E',
      acentoHex: '#C084FC',
      accesorio: 'gafas',
    },
  },
  {
    nombre: 'Maestro Taller UHPC',
    apariencia: {
      pielHex: '#B87A52',
      cabelloHex: '#1C1917',
      camisaHex: '#78716C',
      pantalonHex: '#292524',
      acentoHex: '#F59E0B',
      accesorio: 'casco',
    },
  },
];

export function crearAgentesInicialesSemilla(ahoraIso = '2026-12-15T12:00:00.000Z'): AgenteOficinaIa[] {
  return [
    {
      id: 'agt-orquestador',
      slug: 'orquestador',
      nombre: 'Orquestador',
      cargo: 'Director de Operaciones & Sala de Gerencias',
      area: 'direccion',
      descripcion:
        'Coordina las prioridades operativas de CRUDA, distribuye misiones entre agentes y sintetiza reportes ejecutivos.',
      instruccionesSistema:
        'Eres el Orquestador General de CRUDA (materas arquitectónicas en concreto UHPC en Colombia). Evalúa el estado global del catálogo, inventario, pedidos y prioridades de negocio, asignando pasos accionables con foco en rentabilidad y simplicidad operativa.',
      estado: 'trabajando',
      mensajeEstado: 'Supervisando tablero operativo y flujo comercial CRUDA',
      tareaActualId: null,
      estacionId: 'desk-orquestador',
      zonaBase: 'escritorios',
      apariencia: PALETAS_AVATAR_PRESET[0].apariencia,
      conector: {
        tipo: 'cruda_internal',
        modeloIa: 'gemini-2.5-flash',
        timeoutMs: 12000,
        cabeceraSecreta: true,
      },
      esSemilla: true,
      tareasCompletadas: 14,
      ultimaActividad: ahoraIso,
      creadoEn: ahoraIso,
    },
    {
      id: 'agt-comercial',
      slug: 'asistente-comercial',
      nombre: 'Asistente Comercial',
      cargo: 'Especialista en Ventas IA, Embudo B2C/B2B & Cotizaciones',
      area: 'ventas',
      descripcion:
        'Atiende consultas comerciales, estructura propuestas para arquitectos/hogares y optimiza conversión Web + WhatsApp.',
      instruccionesSistema:
        'Eres el Asistente Comercial de CRUDA. Diseñas respuestas consultivas, propuestas B2C/B2B con referencias reales en COP, estrategias de cierre por WhatsApp y seguimiento de pedidos pendientes.',
      estado: 'trabajando',
      mensajeEstado: 'Calificando oportunidades B2C/B2B y promociones activas',
      tareaActualId: null,
      estacionId: 'desk-comercial',
      zonaBase: 'escritorios',
      apariencia: PALETAS_AVATAR_PRESET[1].apariencia,
      conector: {
        tipo: 'cruda_internal',
        modeloIa: 'gemini-2.5-flash',
        timeoutMs: 12000,
        cabeceraSecreta: true,
      },
      esSemilla: true,
      tareasCompletadas: 23,
      ultimaActividad: ahoraIso,
      creadoEn: ahoraIso,
    },
    {
      id: 'agt-investigador',
      slug: 'investigador',
      nombre: 'Investigador',
      cargo: 'Analista I+D de Moldes, Geometrías STL & Mercado',
      area: 'produccion',
      descripcion:
        'Investiga referencias arquitectónicas, viabilidad de moldes, tendencias de paisajismo e insumos minerales UHPC.',
      instruccionesSistema:
        'Eres el Investigador I+D de CRUDA. Analizas tendencias de diseño arquitectónico en concreto, factibilidad de desmolde para geometrías STL, benchmarking de precios en Colombia y mejoras de mezcla UHPC.',
      estado: 'pensando',
      mensajeEstado: 'Evaluando nuevas geometrías STL y costos de molde',
      tareaActualId: null,
      estacionId: 'desk-investigador',
      zonaBase: 'escritorios',
      apariencia: PALETAS_AVATAR_PRESET[2].apariencia,
      conector: {
        tipo: 'cruda_internal',
        modeloIa: 'gemini-2.5-flash',
        timeoutMs: 12000,
        cabeceraSecreta: true,
      },
      esSemilla: true,
      tareasCompletadas: 9,
      ultimaActividad: ahoraIso,
      creadoEn: ahoraIso,
    },
    {
      id: 'agt-programador',
      slug: 'programador',
      nombre: 'Programador',
      cargo: 'Ingeniero Full-Stack, Visor 3D & Automatización n8n',
      area: 'tecnologia',
      descripcion:
        'Construye integraciones entre tienda React, API Express, webhooks Wompi/Meta y flujos automatizados en n8n.',
      instruccionesSistema:
        'Eres el Programador Senior de CRUDA. Diseñas soluciones limpias y modulares para React, TypeScript, Three.js, Express en Vercel y payloads de integración con n8n y PostgreSQL.',
      estado: 'trabajando',
      mensajeEstado: 'Monitoreando conectores API, webhooks y rendimiento 3D',
      tareaActualId: null,
      estacionId: 'desk-programador',
      zonaBase: 'escritorios',
      apariencia: PALETAS_AVATAR_PRESET[3].apariencia,
      conector: {
        tipo: 'cruda_internal',
        modeloIa: 'gemini-2.5-flash',
        timeoutMs: 12000,
        cabeceraSecreta: true,
      },
      esSemilla: true,
      tareasCompletadas: 19,
      ultimaActividad: ahoraIso,
      creadoEn: ahoraIso,
    },
    {
      id: 'agt-revisor',
      slug: 'revisor',
      nombre: 'Revisor',
      cargo: 'Auditor de Calidad, Seguridad AppSec & Márgenes',
      area: 'tecnologia',
      descripcion:
        'Verifica consistencia de precios/descuentos, stock crítico, seguridad de endpoints y calidad de entregables.',
      instruccionesSistema:
        'Eres el Revisor y Auditor de CRUDA. Inspeccionas riesgos de stock agotado, descuentos fuera de margen, anomalías en pedidos y controles de seguridad AppSec antes de salir a producción.',
      estado: 'disponible',
      mensajeEstado: 'En pausa activa en cafetería · Listo para auditar',
      tareaActualId: null,
      estacionId: 'desk-revisor',
      zonaBase: 'cafeteria',
      apariencia: PALETAS_AVATAR_PRESET[4].apariencia,
      conector: {
        tipo: 'cruda_internal',
        modeloIa: 'gemini-2.5-flash',
        timeoutMs: 12000,
        cabeceraSecreta: true,
      },
      esSemilla: true,
      tareasCompletadas: 16,
      ultimaActividad: ahoraIso,
      creadoEn: ahoraIso,
    },
  ];
}

export function crearVacantesInicialesSemilla(ahoraIso = '2026-12-15T12:00:00.000Z'): VacanteOficinaIa[] {
  return [
    {
      id: 'vac-ventas-b2b',
      cargo: 'Ejecutivo IA de Proyectos B2B & Hotelería',
      area: 'ventas',
      resumen:
        'Prospección y cotización por volumen para estudios de arquitectura, constructoras, restaurantes y hoteles.',
      disparadorNegocio: 'Más de 5 solicitudes B2B semanales o licitaciones de >15 materas.',
      impactoEsperado: 'Reducir tiempo de cotización mayorista de 24 h a menos de 5 minutos.',
      integracionesSugeridas: ['n8n Webhook', 'WhatsApp Business', 'Google Drive PDF'],
      conectorRecomendado: 'n8n_webhook',
      instruccionesBase:
        'Eres el Ejecutivo B2B de CRUDA. Estructuras cotizaciones por volumen respetando pisos de margen, tiempos de curado por lote y fletes en huacal.',
      prioridad: 'alta',
      estado: 'prioritaria',
      esSemilla: true,
      creadaEn: ahoraIso,
    },
    {
      id: 'vac-marketing-contenido',
      cargo: 'Estratega IA de Contenido Brutalista & Meta Ads',
      area: 'marketing',
      resumen:
        'Generación de guiones Reels IG/FB, copys editoriales y análisis de atribución UTM/ref del catálogo.',
      disparadorNegocio: 'Lanzamiento de nuevas colecciones STL o pauta activa en Instagram y Facebook.',
      impactoEsperado: 'Incrementar tráfico calificado al visor 3D y elevar conversión orgánica.',
      integracionesSugeridas: ['Meta Graph Webhook', 'Gemini API', 'n8n Flujo 03'],
      conectorRecomendado: 'gemini_api',
      instruccionesBase:
        'Eres el Estratega de Marca y Adquisición de CRUDA. Redactas guiones visuales minimalistas y analizas qué piezas generan mayor intención de compra.',
      prioridad: 'alta',
      estado: 'prioritaria',
      esSemilla: true,
      creadaEn: ahoraIso,
    },
    {
      id: 'vac-produccion-uhpc',
      cargo: 'Planificador IA de Taller UHPC & Curado',
      area: 'produccion',
      resumen:
        'Programación diaria de vaciado en moldes, tiempos de fraguado, sellado hidrófugo y capacidad de taller.',
      disparadorNegocio: 'Más de 15 pedidos simultáneos en fabricación o múltiples tallas L en cola.',
      impactoEsperado: 'Evitar cuellos de botella en moldes y cumplir promesas de entrega de 5-10 días.',
      integracionesSugeridas: ['Motor Operativo CRUDA', 'PostgreSQL Lotes', 'Alertas Taller'],
      conectorRecomendado: 'cruda_internal',
      instruccionesBase:
        'Eres el Planificador de Producción UHPC de CRUDA. Organizas órdenes por molde, pigmento mineral, curado y control de sellado.',
      prioridad: 'media',
      estado: 'proyectada',
      esSemilla: true,
      creadaEn: ahoraIso,
    },
    {
      id: 'vac-inventario-insumos',
      cargo: 'Controlador IA de Inventario Mineral & Stock',
      area: 'inventario',
      resumen:
        'Monitoreo continuo de unidades por talla/acabado y proyección de cemento blanco, sílice, pigmentos y sellador.',
      disparadorNegocio: 'Rotación semanal alta con riesgo de quiebre de stock en acabados estrella.',
      impactoEsperado: 'Cero ventas perdidas por referencias agotadas sin alerta temprana.',
      integracionesSugeridas: ['Motor Operativo CRUDA', 'API Catálogo JSON/SQL', 'Correo Alertas'],
      conectorRecomendado: 'cruda_internal',
      instruccionesBase:
        'Eres el Controlador de Inventario de CRUDA. Detectas variantes agotadas o con stock <= 2 unidades y calculas reposición prioritaria.',
      prioridad: 'alta',
      estado: 'prioritaria',
      esSemilla: true,
      creadaEn: ahoraIso,
    },
    {
      id: 'vac-logistica-despachos',
      cargo: 'Coordinador IA de Logística, Huacales & Guías',
      area: 'logistica',
      resumen:
        'Optimización de empaque protector según peso en kg, coordinación de rutas Bogotá/Sabana y despachos nacionales.',
      disparadorNegocio: 'Expansión de envíos fuera de Bogotá y seguimiento proactivo post-pago.',
      impactoEsperado: 'Disminuir averías en transporte de concreto y automatizar avisos de rastreo.',
      integracionesSugeridas: ['Webhook Transportadora', 'n8n Notificaciones', 'Pedidos API'],
      conectorRecomendado: 'http_webhook',
      instruccionesBase:
        'Eres el Coordinador Logístico de CRUDA. Calculas peso volumétrico, tipo de embalaje/huacal y priorizas despachos en estado READY.',
      prioridad: 'media',
      estado: 'proyectada',
      esSemilla: true,
      creadaEn: ahoraIso,
    },
    {
      id: 'vac-finanzas-margenes',
      cargo: 'Analista IA de Finanzas, Conciliación Wompi & Márgenes',
      area: 'finanzas',
      resumen:
        'Auditoría de pagos aprobados en Wompi, margen neto por referencia, impacto de descuentos y flujo de caja.',
      disparadorNegocio: 'Facturación recurrente en pasarela Wompi y campañas promocionales multi-talla.',
      impactoEsperado: 'Visibilidad diaria de ingresos reales, comisiones de pasarela y rentabilidad por SKU.',
      integracionesSugeridas: ['Wompi API', 'Motor Operativo CRUDA', 'Reportes Socios SMTP'],
      conectorRecomendado: 'cruda_internal',
      instruccionesBase:
        'Eres el Analista Financiero de CRUDA. Concilias órdenes pagadas vs pendientes, evalúas impacto de descuentos y proteges el margen bruto.',
      prioridad: 'media',
      estado: 'proyectada',
      esSemilla: true,
      creadaEn: ahoraIso,
    },
  ];
}

export const PLANTILLAS_TAREAS_RAPIDAS: readonly {
  titulo: string;
  instrucciones: string;
  agenteSugeridoSlug: string;
  prioridad: PrioridadTareaIa;
}[] = [
  {
    titulo: 'Radiografía ejecutiva de tienda y stock crítico',
    instrucciones:
      'Analiza el catálogo actual de CRUDA, identifica referencias con stock crítico o agotado, revisa pedidos activos y entrega 3 prioridades operativas inmediatas.',
    agenteSugeridoSlug: 'orquestador',
    prioridad: 'alta',
  },
  {
    titulo: 'Estrategia comercial para impulsar referencias en oferta',
    instrucciones:
      'Revisa las materas disponibles y promociones vigentes en COP; redacta un guion corto de cierre por WhatsApp y una propuesta B2B para estudios de arquitectura.',
    agenteSugeridoSlug: 'asistente-comercial',
    prioridad: 'alta',
  },
  {
    titulo: 'Evaluación I+D de nuevas geometrías STL y acabados',
    instrucciones:
      'Evalúa la mezcla actual de colecciones y tamaños S/M/L de CRUDA y recomienda 2 nuevas líneas geométricas de concreto UHPC con estimación de molde y precio objetivo.',
    agenteSugeridoSlug: 'investigador',
    prioridad: 'media',
  },
  {
    titulo: 'Checklist técnico de conectores n8n, API y Wompi',
    instrucciones:
      'Verifica la arquitectura de integración entre Oficina IA, webhooks n8n, endpoints Express y pasarela Wompi, proponiendo el contrato JSON recomendado.',
    agenteSugeridoSlug: 'programador',
    prioridad: 'media',
  },
  {
    titulo: 'Auditoría de descuentos, precios COP y riesgo operativo',
    instrucciones:
      'Inspecciona todas las variantes del catálogo buscando descuentos superiores al 25%, tallas sin stock o pedidos pendientes de pago que requieran seguimiento.',
    agenteSugeridoSlug: 'revisor',
    prioridad: 'critica',
  },
];

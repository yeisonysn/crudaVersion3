import crypto from 'crypto';
import fs from 'fs';
import {
  ESTACIONES_ESCRITORIO_IDS,
  crearAgentesInicialesSemilla,
  crearVacantesInicialesSemilla,
  type AgenteOficinaIa,
  type RegistroActividadOficinaIa,
  type TareaOficinaIa,
  type TipoEventoActividadOficina,
  type VacanteOficinaIa,
} from '../../compartido/oficinaIa.js';
import {
  ARCHIVO_OFICINA_IA,
  ES_VERCEL,
  URL_WEBHOOK_AGENTES_N8N,
} from '../configuracion/entorno.js';

export interface AlmacenPersistenciaOficinaIa {
  version: number;
  agentes: AgenteOficinaIa[];
  tareas: TareaOficinaIa[];
  vacantes: VacanteOficinaIa[];
  actividades: RegistroActividadOficinaIa[];
  actualizadoEn: string;
}

const MAX_TAREAS_GUARDADAS = 100;
const MAX_ACTIVIDADES_GUARDADAS = 140;

let colaBloqueoOficina: Promise<void> = Promise.resolve();

export function conBloqueoOficinaIa<T>(fn: () => Promise<T> | T): Promise<T> {
  const siguiente = colaBloqueoOficina.then(() => fn());
  colaBloqueoOficina = siguiente.then(
    () => undefined,
    () => undefined
  );
  return siguiente;
}

function crearSemillaInicialOficina(): AlmacenPersistenciaOficinaIa {
  const ahora = new Date().toISOString();
  const agentes = crearAgentesInicialesSemilla(ahora);
  const vacantes = crearVacantesInicialesSemilla(ahora);

  const actividades: RegistroActividadOficinaIa[] = [
    {
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      tipo: 'estado_cambiado',
      agenteId: 'agt-orquestador',
      agenteNombre: 'Orquestador',
      mensaje: 'Centro de operaciones Oficina IA CRUDA inicializado y sincronizado con tienda.',
      conector: 'cruda_internal',
      timestamp: ahora,
    },
    {
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      tipo: 'estado_cambiado',
      agenteId: 'agt-comercial',
      agenteNombre: 'Asistente Comercial',
      mensaje: 'Monitoreando catálogo UHPC, ofertas vigentes y embudo de cotizaciones.',
      conector: 'cruda_internal',
      timestamp: ahora,
    },
    {
      id: `act-${crypto.randomUUID().slice(0, 8)}`,
      tipo: 'estado_cambiado',
      agenteId: 'agt-investigador',
      agenteNombre: 'Investigador',
      mensaje: 'Analizando referencias STL y oportunidades de nuevos moldes.',
      conector: 'cruda_internal',
      timestamp: ahora,
    },
  ];

  return {
    version: 1,
    agentes,
    tareas: [],
    vacantes,
    actividades,
    actualizadoEn: ahora,
  };
}

function escribirAtomico( datos: AlmacenPersistenciaOficinaIa): void {
  const contenido = JSON.stringify(datos, null, 2);
  const rutaTemporal = `${ARCHIVO_OFICINA_IA}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(rutaTemporal, contenido, 'utf-8');
    fs.renameSync(rutaTemporal, ARCHIVO_OFICINA_IA);
  } catch {
    if (fs.existsSync(rutaTemporal)) {
      try {
        fs.unlinkSync(rutaTemporal);
      } catch {
        // Ignorar
      }
    }
    try {
      fs.writeFileSync(ARCHIVO_OFICINA_IA, contenido, 'utf-8');
    } catch {
      // Ignorar si el sistema de archivos es efímero o restringido
    }
  }
}

export function leerAlmacenOficinaIa(): AlmacenPersistenciaOficinaIa {
  try {
    if (!fs.existsSync(ARCHIVO_OFICINA_IA)) {
      const semilla = crearSemillaInicialOficina();
      escribirAtomico(semilla);
      return semilla;
    }
    const crudo = fs.readFileSync(ARCHIVO_OFICINA_IA, 'utf-8');
    if (!crudo.trim()) {
      const semilla = crearSemillaInicialOficina();
      escribirAtomico(semilla);
      return semilla;
    }
    const parseado = JSON.parse(crudo) as Partial<AlmacenPersistenciaOficinaIa>;
    if (!Array.isArray(parseado.agentes) || parseado.agentes.length === 0) {
      const semilla = crearSemillaInicialOficina();
      escribirAtomico(semilla);
      return semilla;
    }
    return {
      version: 1,
      agentes: parseado.agentes,
      tareas: Array.isArray(parseado.tareas) ? parseado.tareas : [],
      vacantes:
        Array.isArray(parseado.vacantes) && parseado.vacantes.length > 0
          ? parseado.vacantes
          : crearVacantesInicialesSemilla(),
      actividades: Array.isArray(parseado.actividades) ? parseado.actividades : [],
      actualizadoEn: parseado.actualizadoEn || new Date().toISOString(),
    };
  } catch {
    return crearSemillaInicialOficina();
  }
}

export function guardarAlmacenOficinaIa(datos: AlmacenPersistenciaOficinaIa): AlmacenPersistenciaOficinaIa {
  const normalizado: AlmacenPersistenciaOficinaIa = {
    version: 1,
    agentes: datos.agentes,
    tareas: datos.tareas.slice(0, MAX_TAREAS_GUARDADAS),
    vacantes: datos.vacantes,
    actividades: datos.actividades.slice(0, MAX_ACTIVIDADES_GUARDADAS),
    actualizadoEn: new Date().toISOString(),
  };
  escribirAtomico(normalizado);
  return normalizado;
}

export function crearEntradaActividad(params: {
  tipo: TipoEventoActividadOficina;
  mensaje: string;
  agente?: Pick<AgenteOficinaIa, 'id' | 'nombre'>;
  detalle?: string;
  conector?: AgenteOficinaIa['conector']['tipo'];
  latenciaMs?: number;
}): RegistroActividadOficinaIa {
  return {
    id: `act-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
    tipo: params.tipo,
    agenteId: params.agente?.id,
    agenteNombre: params.agente?.nombre,
    mensaje: params.mensaje,
    detalle: params.detalle,
    conector: params.conector,
    latenciaMs: params.latenciaMs,
    timestamp: new Date().toISOString(),
  };
}

export function elegirEstacionDisponible(agentesActuales: readonly AgenteOficinaIa[]): string {
  const ocupadas = new Set(agentesActuales.map((a) => a.estacionId));
  for (const estId of ESTACIONES_ESCRITORIO_IDS) {
    if (!ocupadas.has(estId)) {
      return estId;
    }
  }
  return ESTACIONES_ESCRITORIO_IDS[agentesActuales.length % ESTACIONES_ESCRITORIO_IDS.length];
}

export function obtenerEstadoConectoresServidor() {
  return {
    crudaInternal: true,
    geminiConfigurado: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    n8nWebhookConfigurado: Boolean((URL_WEBHOOK_AGENTES_N8N || '').trim()),
    entorno: (ES_VERCEL ? 'vercel' : 'local') as 'vercel' | 'local',
  };
}

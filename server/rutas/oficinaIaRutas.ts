import crypto from 'crypto';
import { metric } from '@vercel/functions';
import { Router } from 'express';
import {
  PALETAS_AVATAR_PRESET,
  type AccesorioAvatar,
  type AgenteOficinaIa,
  type AparienciaAvatar16Bit,
  type AreaEmpresaCruda,
  type AreaVacanteIa,
  type ConfiguracionConectorAgente,
  type EstadoAgenteIa,
  type EstadoVacanteIa,
  type PrioridadTareaIa,
  type SnapshotOficinaIa,
  type TareaOficinaIa,
  type TipoConectorAgente,
  type VacanteOficinaIa,
  type ZonaOficinaId,
} from '../../compartido/oficinaIa.js';
import { SECRETO_WEBHOOK_N8N } from '../configuracion/entorno.js';
import {
  conBloqueoOficinaIa,
  crearEntradaActividad,
  elegirEstacionDisponible,
  guardarAlmacenOficinaIa,
  leerAlmacenOficinaIa,
  obtenerEstadoConectoresServidor,
} from '../datos/almacenOficinaIa.js';
import { verificarToken } from '../middlewares/autenticacion.js';
import { crearLimitadorPeticiones } from '../middlewares/limitePeticiones.js';
import {
  ejecutarTareaConAgente,
  validarUrlWebhookSegura,
} from '../servicios/oficinaIaEjecutor.js';

export const oficinaIaRutas = Router();

const limitadorEjecucionIa = crearLimitadorPeticiones({
  ventanaMs: 60 * 1000,
  maximo: 25,
  mensaje: 'Demasiadas ejecuciones de agentes IA por minuto. Espera unos segundos.',
});

const ESTADOS_AGENTE = new Set<EstadoAgenteIa>(['trabajando', 'disponible', 'pensando', 'error']);
const AREAS_EMPRESA = new Set<AreaEmpresaCruda>([
  'direccion',
  'ventas',
  'marketing',
  'tecnologia',
  'produccion',
  'inventario',
  'logistica',
  'finanzas',
]);
const AREAS_VACANTE = new Set<AreaVacanteIa>([
  'ventas',
  'marketing',
  'produccion',
  'inventario',
  'logistica',
  'finanzas',
]);
const CONECTORES = new Set<TipoConectorAgente>([
  'cruda_internal',
  'gemini_api',
  'n8n_webhook',
  'http_webhook',
  'simulacion',
]);
const ZONAS = new Set<ZonaOficinaId>(['escritorios', 'servidores', 'cafeteria', 'sala_reuniones']);
const PRIORIDADES = new Set<PrioridadTareaIa>(['baja', 'media', 'alta', 'critica']);
const ACCESORIOS = new Set<AccesorioAvatar>([
  'ninguno',
  'gafas',
  'headset',
  'casco',
  'corbata',
  'boina',
]);
const ESTADOS_VACANTE = new Set<EstadoVacanteIa>(['proyectada', 'prioritaria', 'cubierta']);

function limpiarTexto(val: unknown, max: number, respaldo = ''): string {
  if (typeof val !== 'string') return respaldo;
  return val.trim().slice(0, max);
}

function limpiarHex(val: unknown, respaldo: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim().toUpperCase();
  }
  return respaldo;
}

function normalizarSlug(texto: string): string {
  return (
    texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || `agente-${Date.now()}`
  );
}

function normalizarApariencia(
  entrada: unknown,
  base: AparienciaAvatar16Bit = PALETAS_AVATAR_PRESET[0].apariencia
): AparienciaAvatar16Bit {
  if (!entrada || typeof entrada !== 'object') return { ...base };
  const raw = entrada as Record<string, unknown>;
  const accRaw = typeof raw.accesorio === 'string' ? (raw.accesorio as AccesorioAvatar) : base.accesorio;
  return {
    pielHex: limpiarHex(raw.pielHex, base.pielHex),
    cabelloHex: limpiarHex(raw.cabelloHex, base.cabelloHex),
    camisaHex: limpiarHex(raw.camisaHex, base.camisaHex),
    pantalonHex: limpiarHex(raw.pantalonHex, base.pantalonHex),
    acentoHex: limpiarHex(raw.acentoHex, base.acentoHex),
    accesorio: ACCESORIOS.has(accRaw) ? accRaw : base.accesorio,
  };
}

function normalizarConector(
  entrada: unknown,
  base?: ConfiguracionConectorAgente
): { ok: true; conector: ConfiguracionConectorAgente } | { ok: false; error: string } {
  const defecto: ConfiguracionConectorAgente = base ?? {
    tipo: 'cruda_internal',
    modeloIa: 'gemini-2.5-flash',
    timeoutMs: 12000,
    cabeceraSecreta: true,
  };
  if (!entrada || typeof entrada !== 'object') {
    return { ok: true, conector: { ...defecto } };
  }
  const raw = entrada as Record<string, unknown>;
  const tipoRaw = typeof raw.tipo === 'string' ? (raw.tipo as TipoConectorAgente) : defecto.tipo;
  const tipo = CONECTORES.has(tipoRaw) ? tipoRaw : defecto.tipo;
  const webhookUrl = limpiarTexto(raw.webhookUrl ?? defecto.webhookUrl, 500, '');

  if (tipo === 'http_webhook' && !webhookUrl) {
    return { ok: false, error: 'El conector Webhook HTTP requiere una URL válida.' };
  }
  if (webhookUrl) {
    const check = validarUrlWebhookSegura(webhookUrl);
    if (!check.valida) {
      return { ok: false, error: check.motivo || 'URL de webhook rechazada por seguridad.' };
    }
  }

  const timeoutNum = Number(raw.timeoutMs ?? defecto.timeoutMs ?? 12000);
  const timeoutMs = Number.isFinite(timeoutNum)
    ? Math.min(25000, Math.max(2000, Math.round(timeoutNum)))
    : 12000;

  return {
    ok: true,
    conector: {
      tipo,
      modeloIa: limpiarTexto(raw.modeloIa ?? defecto.modeloIa, 80, 'gemini-2.5-flash'),
      webhookUrl: webhookUrl || undefined,
      metodoHttp: 'POST',
      timeoutMs,
      cabeceraSecreta:
        typeof raw.cabeceraSecreta === 'boolean'
          ? raw.cabeceraSecreta
          : (defecto.cabeceraSecreta ?? true),
    },
  };
}

function construirSnapshot(almacen = leerAlmacenOficinaIa()): SnapshotOficinaIa {
  return {
    agentes: almacen.agentes,
    tareas: almacen.tareas,
    vacantes: almacen.vacantes,
    actividades: almacen.actividades,
    conectores: obtenerEstadoConectoresServidor(),
    actualizadoEn: almacen.actualizadoEn,
  };
}

function compararSecretoTimingSafe(recibido: string, esperado: string): boolean {
  const hashA = crypto.createHash('sha256').update(recibido, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(esperado, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// 1. Snapshot completo de la Oficina IA (Solo ADMIN)
oficinaIaRutas.get('/admin/oficina-ia/estado', verificarToken, (_req, res) => {
  res.json(construirSnapshot());
});

// 2. Crear nuevo agente IA
oficinaIaRutas.post('/admin/oficina-ia/agentes', verificarToken, async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const nombre = limpiarTexto(body.nombre, 60);
  const cargo = limpiarTexto(body.cargo, 100);
  if (!nombre || !cargo) {
    res.status(400).json({ error: 'Nombre y cargo del agente son obligatorios.' });
    return;
  }

  const areaRaw = typeof body.area === 'string' ? (body.area as AreaEmpresaCruda) : 'ventas';
  const area: AreaEmpresaCruda = AREAS_EMPRESA.has(areaRaw) ? areaRaw : 'ventas';
  const zonaRaw = typeof body.zonaBase === 'string' ? (body.zonaBase as ZonaOficinaId) : 'escritorios';
  const zonaBase: ZonaOficinaId = ZONAS.has(zonaRaw) ? zonaRaw : 'escritorios';
  const estadoRaw = typeof body.estado === 'string' ? (body.estado as EstadoAgenteIa) : 'disponible';
  const estado: EstadoAgenteIa = ESTADOS_AGENTE.has(estadoRaw) ? estadoRaw : 'disponible';

  const resConector = normalizarConector(body.conector);
  if (!resConector.ok) {
    res.status(400).json({ error: resConector.error });
    return;
  }

  const snapshot = await conBloqueoOficinaIa(() => {
    const almacen = leerAlmacenOficinaIa();
    if (almacen.agentes.length >= 24) {
      throw new Error('Límite de 24 agentes activos alcanzado en la oficina virtual.');
    }

    const ahora = new Date().toISOString();
    const estacionSolicitada = limpiarTexto(body.estacionId, 50);
    const estacionId = estacionSolicitada || elegirEstacionDisponible(almacen.agentes);

    const nuevoAgente: AgenteOficinaIa = {
      id: `agt-${crypto.randomUUID().slice(0, 8)}`,
      slug: normalizarSlug(nombre),
      nombre,
      cargo,
      area,
      descripcion:
        limpiarTexto(body.descripcion, 400) ||
        `Agente especializado en ${area} para operaciones de CRUDA.`,
      instruccionesSistema:
        limpiarTexto(body.instruccionesSistema, 2500) ||
        `Eres ${nombre}, ${cargo} en CRUDA. Ejecuta tareas de ${area} con precisión, cuidando márgenes y experiencia de marca.`,
      estado,
      mensajeEstado:
        limpiarTexto(body.mensajeEstado, 140) || 'Recién incorporado · Listo para recibir tareas',
      tareaActualId: null,
      estacionId,
      zonaBase,
      apariencia: normalizarApariencia(
        body.apariencia,
        PALETAS_AVATAR_PRESET[almacen.agentes.length % PALETAS_AVATAR_PRESET.length].apariencia
      ),
      conector: resConector.conector,
      esSemilla: false,
      tareasCompletadas: 0,
      ultimaActividad: ahora,
      creadoEn: ahora,
    };

    almacen.agentes.push(nuevoAgente);
    almacen.actividades.unshift(
      crearEntradaActividad({
        tipo: 'agente_creado',
        agente: nuevoAgente,
        mensaje: `Nuevo agente incorporado: ${nuevoAgente.nombre} (${nuevoAgente.cargo}).`,
        conector: nuevoAgente.conector.tipo,
      })
    );

    const guardado = guardarAlmacenOficinaIa(almacen);
    metric('oficina_ia.agente_creado', 1, { area: nuevoAgente.area, conector: nuevoAgente.conector.tipo });
    return { agente: nuevoAgente, snapshot: construirSnapshot(guardado) };
  }).catch((err: unknown) => {
    res.status(400).json({ error: err instanceof Error ? err.message : 'No se pudo crear el agente.' });
    return null;
  });

  if (!snapshot) return;
  res.status(201).json(snapshot);
});

// 3. Actualizar estado, prompt, apariencia o conector de un agente
oficinaIaRutas.patch('/admin/oficina-ia/agentes/:id', verificarToken, async (req, res) => {
  const idAgente = limpiarTexto(req.params.id, 60);
  const body = (req.body || {}) as Record<string, unknown>;

  const resultado = await conBloqueoOficinaIa(() => {
    const almacen = leerAlmacenOficinaIa();
    const idx = almacen.agentes.findIndex((a) => a.id === idAgente);
    if (idx < 0) {
      return { status: 404 as const, error: 'Agente no encontrado.' };
    }

    const actual = almacen.agentes[idx];
    if (body.conector !== undefined) {
      const checkCon = normalizarConector(body.conector, actual.conector);
      if (!checkCon.ok) {
        return { status: 400 as const, error: checkCon.error };
      }
      actual.conector = checkCon.conector;
    }

    if (typeof body.nombre === 'string' && body.nombre.trim()) {
      actual.nombre = limpiarTexto(body.nombre, 60, actual.nombre);
    }
    if (typeof body.cargo === 'string' && body.cargo.trim()) {
      actual.cargo = limpiarTexto(body.cargo, 100, actual.cargo);
    }
    if (typeof body.area === 'string' && AREAS_EMPRESA.has(body.area as AreaEmpresaCruda)) {
      actual.area = body.area as AreaEmpresaCruda;
    }
    if (typeof body.descripcion === 'string') {
      actual.descripcion = limpiarTexto(body.descripcion, 400, actual.descripcion);
    }
    if (typeof body.instruccionesSistema === 'string' && body.instruccionesSistema.trim()) {
      actual.instruccionesSistema = limpiarTexto(
        body.instruccionesSistema,
        2500,
        actual.instruccionesSistema
      );
    }
    if (typeof body.zonaBase === 'string' && ZONAS.has(body.zonaBase as ZonaOficinaId)) {
      actual.zonaBase = body.zonaBase as ZonaOficinaId;
    }
    if (typeof body.estacionId === 'string' && body.estacionId.trim()) {
      actual.estacionId = limpiarTexto(body.estacionId, 50, actual.estacionId);
    }
    if (body.apariencia && typeof body.apariencia === 'object') {
      actual.apariencia = normalizarApariencia(body.apariencia, actual.apariencia);
    }

    let cambioEstado = false;
    if (typeof body.estado === 'string' && ESTADOS_AGENTE.has(body.estado as EstadoAgenteIa)) {
      cambioEstado = actual.estado !== body.estado;
      actual.estado = body.estado as EstadoAgenteIa;
    }
    if (typeof body.mensajeEstado === 'string') {
      actual.mensajeEstado = limpiarTexto(body.mensajeEstado, 140, actual.mensajeEstado);
    } else if (cambioEstado) {
      const mensajesPorEstado: Record<EstadoAgenteIa, string> = {
        trabajando: 'Operando activamente en su estación',
        disponible: 'Disponible para nueva asignación',
        pensando: 'Analizando contexto y preparando estrategia...',
        error: 'Requiere revisión de conector o parámetros',
      };
      actual.mensajeEstado = mensajesPorEstado[actual.estado];
    }

    actual.ultimaActividad = new Date().toISOString();

    if (cambioEstado) {
      almacen.actividades.unshift(
        crearEntradaActividad({
          tipo: 'estado_cambiado',
          agente: actual,
          mensaje: `${actual.nombre} cambió a estado "${actual.estado}": ${actual.mensajeEstado}`,
          conector: actual.conector.tipo,
        })
      );
    }

    const guardado = guardarAlmacenOficinaIa(almacen);
    return { status: 200 as const, agente: actual, snapshot: construirSnapshot(guardado) };
  });

  if (resultado.status !== 200) {
    res.status(resultado.status).json({ error: resultado.error });
    return;
  }
  res.json({ agente: resultado.agente, snapshot: resultado.snapshot });
});

// 4. Eliminar agente personalizado (protege los 5 agentes iniciales semilla)
oficinaIaRutas.delete('/admin/oficina-ia/agentes/:id', verificarToken, async (req, res) => {
  const idAgente = limpiarTexto(req.params.id, 60);

  const resultado = await conBloqueoOficinaIa(() => {
    const almacen = leerAlmacenOficinaIa();
    const objetivo = almacen.agentes.find((a) => a.id === idAgente);
    if (!objetivo) {
      return { status: 404 as const, error: 'Agente no encontrado.' };
    }
    if (objetivo.esSemilla) {
      return {
        status: 400 as const,
        error: 'Los 5 agentes principales de la plantilla base no pueden eliminarse; puedes editar su estado o conector.',
      };
    }

    almacen.agentes = almacen.agentes.filter((a) => a.id !== idAgente);
    almacen.actividades.unshift(
      crearEntradaActividad({
        tipo: 'estado_cambiado',
        mensaje: `Agente "${objetivo.nombre}" retirado de la oficina activa.`,
      })
    );
    const guardado = guardarAlmacenOficinaIa(almacen);
    return { status: 200 as const, snapshot: construirSnapshot(guardado) };
  });

  if (resultado.status !== 200) {
    res.status(resultado.status).json({ error: resultado.error });
    return;
  }
  res.json({ snapshot: resultado.snapshot });
});

// 5. Crear y opcionalmente ejecutar una tarea en un agente IA
oficinaIaRutas.post(
  '/admin/oficina-ia/tareas',
  verificarToken,
  limitadorEjecucionIa,
  async (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const titulo = limpiarTexto(body.titulo, 140);
    const instrucciones = limpiarTexto(body.instrucciones, 2500) || titulo;
    const agenteId = limpiarTexto(body.agenteId, 60);
    const autoEjecutar = body.autoEjecutar !== false;

    if (!titulo || !agenteId) {
      res.status(400).json({ error: 'Debes indicar el título de la tarea y el agente responsable.' });
      return;
    }

    const prioRaw = typeof body.prioridad === 'string' ? (body.prioridad as PrioridadTareaIa) : 'media';
    const prioridad: PrioridadTareaIa = PRIORIDADES.has(prioRaw) ? prioRaw : 'media';

    // Paso A: registrar tarea y poner agente en trabajando/pensando
    const preparacion = await conBloqueoOficinaIa(() => {
      const almacen = leerAlmacenOficinaIa();
      const agente = almacen.agentes.find((a) => a.id === agenteId);
      if (!agente) {
        return null;
      }

      const ahora = new Date().toISOString();
      const nuevaTarea: TareaOficinaIa = {
        id: `tsk-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        titulo,
        instrucciones,
        agenteId: agente.id,
        prioridad,
        estado: autoEjecutar ? 'en_progreso' : 'pendiente',
        creadaEn: ahora,
        actualizadaEn: ahora,
      };

      almacen.tareas.unshift(nuevaTarea);
      if (autoEjecutar) {
        agente.estado = 'trabajando';
        agente.tareaActualId = nuevaTarea.id;
        agente.zonaBase = 'escritorios';
        agente.mensajeEstado = `Ejecutando: ${nuevaTarea.titulo.slice(0, 64)}`;
        agente.ultimaActividad = ahora;
        almacen.actividades.unshift(
          crearEntradaActividad({
            tipo: 'tarea_iniciada',
            agente,
            mensaje: `${agente.nombre} inició "${nuevaTarea.titulo}"`,
            conector: agente.conector.tipo,
          })
        );
      }

      const guardado = guardarAlmacenOficinaIa(almacen);
      return {
        agenteCopia: { ...agente, conector: { ...agente.conector } },
        tareaCopia: { ...nuevaTarea },
        snapshot: construirSnapshot(guardado),
      };
    });

    if (!preparacion) {
      res.status(404).json({ error: 'El agente seleccionado no existe.' });
      return;
    }

    if (!autoEjecutar) {
      res.status(201).json({
        tarea: preparacion.tareaCopia,
        snapshot: preparacion.snapshot,
      });
      return;
    }

    // Paso B: ejecutar fuera del bloqueo de archivo para no bloquear lecturas concurrentes
    const ejecucion = await ejecutarTareaConAgente(preparacion.agenteCopia, preparacion.tareaCopia);

    metric('oficina_ia.tarea_ejecutada', 1, {
      outcome: ejecucion.ok ? 'success' : 'error',
      conector: ejecucion.conectorUsado,
    });
    metric('oficina_ia.tarea_duracion_ms', ejecucion.latenciaMs, {
      conector: ejecucion.conectorUsado,
    });

    // Paso C: guardar resultado y estado final del agente
    const cierre = await conBloqueoOficinaIa(() => {
      const almacen = leerAlmacenOficinaIa();
      const tarea = almacen.tareas.find((t) => t.id === preparacion.tareaCopia.id);
      const agente = almacen.agentes.find((a) => a.id === preparacion.agenteCopia.id);
      const ahora = new Date().toISOString();

      if (tarea) {
        tarea.estado = ejecucion.ok ? 'completada' : 'error';
        tarea.conectorUsado = ejecucion.conectorUsado;
        tarea.resultado = ejecucion.ok ? ejecucion.salida : undefined;
        tarea.errorDetalle = ejecucion.errorDetalle;
        tarea.latenciaMs = ejecucion.latenciaMs;
        tarea.actualizadaEn = ahora;
      }

      if (agente) {
        agente.tareaActualId = null;
        agente.ultimaActividad = ahora;
        if (ejecucion.ok) {
          agente.estado = 'disponible';
          agente.tareasCompletadas = (agente.tareasCompletadas || 0) + 1;
          agente.mensajeEstado = `Completado: ${preparacion.tareaCopia.titulo.slice(0, 56)}`;
        } else {
          agente.estado = 'error';
          agente.mensajeEstado = `Error: ${(ejecucion.errorDetalle || 'Fallo de conector').slice(0, 70)}`;
        }

        almacen.actividades.unshift(
          crearEntradaActividad({
            tipo: ejecucion.ok ? 'tarea_completada' : 'tarea_error',
            agente,
            mensaje: ejecucion.ok
              ? `${agente.nombre} completó "${preparacion.tareaCopia.titulo}"`
              : `${agente.nombre} reportó error en "${preparacion.tareaCopia.titulo}"`,
            detalle: ejecucion.ok ? ejecucion.salida.slice(0, 280) : ejecucion.errorDetalle,
            conector: ejecucion.conectorUsado,
            latenciaMs: ejecucion.latenciaMs,
          })
        );
      }

      const guardado = guardarAlmacenOficinaIa(almacen);
      return {
        tarea: tarea ?? preparacion.tareaCopia,
        snapshot: construirSnapshot(guardado),
      };
    });

    res.status(201).json(cierre);
  }
);

// 6. Ejecutar o reintentar tarea existente
oficinaIaRutas.post(
  '/admin/oficina-ia/tareas/:id/ejecutar',
  verificarToken,
  limitadorEjecucionIa,
  async (req, res) => {
    const idTarea = limpiarTexto(req.params.id, 60);

    const prep = await conBloqueoOficinaIa(() => {
      const almacen = leerAlmacenOficinaIa();
      const tarea = almacen.tareas.find((t) => t.id === idTarea);
      if (!tarea) return { error: 'Tarea no encontrada.' as const };
      const agente = almacen.agentes.find((a) => a.id === tarea.agenteId);
      if (!agente) return { error: 'Agente asignado no encontrado.' as const };

      const ahora = new Date().toISOString();
      tarea.estado = 'en_progreso';
      tarea.errorDetalle = undefined;
      tarea.actualizadaEn = ahora;
      agente.estado = 'trabajando';
      agente.zonaBase = 'escritorios';
      agente.tareaActualId = tarea.id;
      agente.mensajeEstado = `Ejecutando: ${tarea.titulo.slice(0, 64)}`;
      agente.ultimaActividad = ahora;
      guardarAlmacenOficinaIa(almacen);

      return {
        agenteCopia: { ...agente, conector: { ...agente.conector } },
        tareaCopia: { ...tarea },
      };
    });

    if ('error' in prep) {
      res.status(404).json({ error: prep.error });
      return;
    }

    const ejecucion = await ejecutarTareaConAgente(prep.agenteCopia, prep.tareaCopia);

    metric('oficina_ia.tarea_ejecutada', 1, {
      outcome: ejecucion.ok ? 'success' : 'error',
      conector: ejecucion.conectorUsado,
    });
    metric('oficina_ia.tarea_duracion_ms', ejecucion.latenciaMs, {
      conector: ejecucion.conectorUsado,
    });

    const cierre = await conBloqueoOficinaIa(() => {
      const almacen = leerAlmacenOficinaIa();
      const tarea = almacen.tareas.find((t) => t.id === prep.tareaCopia.id);
      const agente = almacen.agentes.find((a) => a.id === prep.agenteCopia.id);
      const ahora = new Date().toISOString();

      if (tarea) {
        tarea.estado = ejecucion.ok ? 'completada' : 'error';
        tarea.conectorUsado = ejecucion.conectorUsado;
        tarea.resultado = ejecucion.ok ? ejecucion.salida : undefined;
        tarea.errorDetalle = ejecucion.errorDetalle;
        tarea.latenciaMs = ejecucion.latenciaMs;
        tarea.actualizadaEn = ahora;
      }

      if (agente) {
        agente.tareaActualId = null;
        agente.ultimaActividad = ahora;
        if (ejecucion.ok) {
          agente.estado = 'disponible';
          agente.tareasCompletadas = (agente.tareasCompletadas || 0) + 1;
          agente.mensajeEstado = `Completado: ${prep.tareaCopia.titulo.slice(0, 56)}`;
        } else {
          agente.estado = 'error';
          agente.mensajeEstado = `Error: ${(ejecucion.errorDetalle || 'Fallo de conector').slice(0, 70)}`;
        }
        almacen.actividades.unshift(
          crearEntradaActividad({
            tipo: ejecucion.ok ? 'tarea_completada' : 'tarea_error',
            agente,
            mensaje: ejecucion.ok
              ? `${agente.nombre} completó "${prep.tareaCopia.titulo}"`
              : `${agente.nombre} falló en "${prep.tareaCopia.titulo}"`,
            detalle: ejecucion.ok ? ejecucion.salida.slice(0, 280) : ejecucion.errorDetalle,
            conector: ejecucion.conectorUsado,
            latenciaMs: ejecucion.latenciaMs,
          })
        );
      }

      const guardado = guardarAlmacenOficinaIa(almacen);
      return { tarea, snapshot: construirSnapshot(guardado) };
    });

    res.json(cierre);
  }
);

// 7. Crear nueva Vacante IA proyectada
oficinaIaRutas.post('/admin/oficina-ia/vacantes', verificarToken, async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const cargo = limpiarTexto(body.cargo, 100);
  const resumen = limpiarTexto(body.resumen, 400);
  if (!cargo || !resumen) {
    res.status(400).json({ error: 'El cargo y el resumen de la vacante IA son obligatorios.' });
    return;
  }

  const areaRaw = typeof body.area === 'string' ? (body.area as AreaVacanteIa) : 'ventas';
  const area: AreaVacanteIa = AREAS_VACANTE.has(areaRaw) ? areaRaw : 'ventas';
  const prioRaw = typeof body.prioridad === 'string' ? (body.prioridad as PrioridadTareaIa) : 'media';
  const prioridad: PrioridadTareaIa = PRIORIDADES.has(prioRaw) ? prioRaw : 'media';
  const conRaw =
    typeof body.conectorRecomendado === 'string'
      ? (body.conectorRecomendado as TipoConectorAgente)
      : 'cruda_internal';
  const conectorRecomendado: TipoConectorAgente = CONECTORES.has(conRaw) ? conRaw : 'cruda_internal';
  const estadoRaw =
    typeof body.estado === 'string' ? (body.estado as EstadoVacanteIa) : 'proyectada';
  const estado: EstadoVacanteIa = ESTADOS_VACANTE.has(estadoRaw) ? estadoRaw : 'proyectada';

  const integraciones = Array.isArray(body.integracionesSugeridas)
    ? body.integracionesSugeridas
        .filter((x): x is string => typeof x === 'string' && Boolean(x.trim()))
        .map((x) => x.trim().slice(0, 45))
        .slice(0, 6)
    : ['Motor Operativo CRUDA', 'n8n Webhook'];

  const resultado = await conBloqueoOficinaIa(() => {
    const almacen = leerAlmacenOficinaIa();
    const ahora = new Date().toISOString();
    const nueva: VacanteOficinaIa = {
      id: `vac-${crypto.randomUUID().slice(0, 8)}`,
      cargo,
      area,
      resumen,
      disparadorNegocio:
        limpiarTexto(body.disparadorNegocio, 240) ||
        'Incremento sostenido de volumen operativo en el área.',
      impactoEsperado:
        limpiarTexto(body.impactoEsperado, 240) ||
        'Automatización supervisada y reducción de tiempos manuales.',
      integracionesSugeridas: integraciones.length > 0 ? integraciones : ['API CRUDA'],
      conectorRecomendado,
      instruccionesBase:
        limpiarTexto(body.instruccionesBase, 1800) ||
        `Eres ${cargo} en CRUDA (${area}). Automatiza análisis y seguimiento con precisión operativa.`,
      prioridad,
      estado,
      esSemilla: false,
      creadaEn: ahora,
    };

    almacen.vacantes.unshift(nueva);
    almacen.actividades.unshift(
      crearEntradaActividad({
        tipo: 'vacante_creada',
        mensaje: `Nueva vacante IA proyectada en ${area.toUpperCase()}: ${nueva.cargo}`,
      })
    );

    const guardado = guardarAlmacenOficinaIa(almacen);
    return { vacante: nueva, snapshot: construirSnapshot(guardado) };
  });

  res.status(201).json(resultado);
});

// 8. Contratar / Activar una Vacante IA convirtiéndola en Agente en la Oficina
oficinaIaRutas.post('/admin/oficina-ia/vacantes/:id/contratar', verificarToken, async (req, res) => {
  const idVacante = limpiarTexto(req.params.id, 60);

  const resultado = await conBloqueoOficinaIa(() => {
    const almacen = leerAlmacenOficinaIa();
    const vacante = almacen.vacantes.find((v) => v.id === idVacante);
    if (!vacante) {
      return { status: 404 as const, error: 'Vacante IA no encontrada.' };
    }
    if (vacante.estado === 'cubierta') {
      return { status: 400 as const, error: 'Esta vacante IA ya fue activada en la oficina.' };
    }
    if (almacen.agentes.length >= 24) {
      return { status: 400 as const, error: 'Se alcanzó el máximo de 24 agentes activos en sala.' };
    }

    const ahora = new Date().toISOString();
    const paleta =
      PALETAS_AVATAR_PRESET[almacen.agentes.length % PALETAS_AVATAR_PRESET.length].apariencia;
    const conectorTipo: TipoConectorAgente =
      vacante.conectorRecomendado === 'http_webhook'
        ? 'cruda_internal'
        : vacante.conectorRecomendado;

    const nuevoAgente: AgenteOficinaIa = {
      id: `agt-${crypto.randomUUID().slice(0, 8)}`,
      slug: normalizarSlug(vacante.cargo),
      nombre: vacante.cargo.replace(/^Ejecutivo IA de |^Estratega IA de |^Planificador IA de |^Controlador IA de |^Coordinador IA de |^Analista IA de /i, '').slice(0, 34) || vacante.cargo.slice(0, 34),
      cargo: vacante.cargo,
      area: vacante.area,
      descripcion: vacante.resumen,
      instruccionesSistema: vacante.instruccionesBase,
      estado: 'disponible',
      mensajeEstado: `Incorporado desde Vacantes IA (${vacante.area})`,
      tareaActualId: null,
      estacionId: elegirEstacionDisponible(almacen.agentes),
      zonaBase: 'escritorios',
      apariencia: { ...paleta },
      conector: {
        tipo: conectorTipo,
        modeloIa: 'gemini-2.5-flash',
        timeoutMs: 12000,
        cabeceraSecreta: true,
      },
      esSemilla: false,
      tareasCompletadas: 0,
      ultimaActividad: ahora,
      creadoEn: ahora,
    };

    vacante.estado = 'cubierta';
    vacante.agenteContratadoId = nuevoAgente.id;
    almacen.agentes.push(nuevoAgente);
    almacen.actividades.unshift(
      crearEntradaActividad({
        tipo: 'vacante_contratada',
        agente: nuevoAgente,
        mensaje: `Vacante "${vacante.cargo}" activada · ${nuevoAgente.nombre} ya tiene escritorio en la oficina.`,
        conector: nuevoAgente.conector.tipo,
      })
    );

    const guardado = guardarAlmacenOficinaIa(almacen);
    metric('oficina_ia.vacante_contratada', 1, { area: vacante.area });
    return {
      status: 200 as const,
      agente: nuevoAgente,
      vacante,
      snapshot: construirSnapshot(guardado),
    };
  });

  if (resultado.status !== 200) {
    res.status(resultado.status).json({ error: resultado.error });
    return;
  }
  res.json({
    agente: resultado.agente,
    vacante: resultado.vacante,
    snapshot: resultado.snapshot,
  });
});

// 9. Eliminar vacante personalizada
oficinaIaRutas.delete('/admin/oficina-ia/vacantes/:id', verificarToken, async (req, res) => {
  const idVacante = limpiarTexto(req.params.id, 60);

  const resultado = await conBloqueoOficinaIa(() => {
    const almacen = leerAlmacenOficinaIa();
    const vac = almacen.vacantes.find((v) => v.id === idVacante);
    if (!vac) return { status: 404 as const, error: 'Vacante no encontrada.' };
    if (vac.esSemilla) {
      return {
        status: 400 as const,
        error: 'Las 6 vacantes estratégicas base del roadmap CRUDA no se eliminan.',
      };
    }

    almacen.vacantes = almacen.vacantes.filter((v) => v.id !== idVacante);
    const guardado = guardarAlmacenOficinaIa(almacen);
    return { status: 200 as const, snapshot: construirSnapshot(guardado) };
  });

  if (resultado.status !== 200) {
    res.status(resultado.status).json({ error: resultado.error });
    return;
  }
  res.json({ snapshot: resultado.snapshot });
});

// 10. Convocar Sala de Reuniones o volver a estaciones operativas
oficinaIaRutas.post('/admin/oficina-ia/reunion', verificarToken, async (req, res) => {
  const body = (req.body || {}) as { activa?: unknown; tema?: unknown };
  const convocar = body.activa !== false;
  const tema =
    limpiarTexto(body.tema, 120) || 'Sincronización operativa Sala de Gerencias CRUDA';

  const snapshot = await conBloqueoOficinaIa(() => {
    const almacen = leerAlmacenOficinaIa();
    const ahora = new Date().toISOString();

    for (const ag of almacen.agentes) {
      if (convocar) {
        ag.zonaBase = 'sala_reuniones';
        if (ag.estado !== 'error') {
          ag.estado = ag.slug === 'orquestador' ? 'trabajando' : 'pensando';
          ag.mensajeEstado = `En Sala de Reuniones: ${tema.slice(0, 56)}`;
        }
      } else {
        ag.zonaBase = ag.estado === 'disponible' ? 'cafeteria' : 'escritorios';
        if (ag.estado === 'pensando') {
          ag.estado = 'trabajando';
        }
        ag.mensajeEstado = 'De regreso en su estación operativa';
      }
      ag.ultimaActividad = ahora;
    }

    almacen.actividades.unshift(
      crearEntradaActividad({
        tipo: 'reunion_convocada',
        mensaje: convocar
          ? `Junta convocada en Sala de Reuniones: "${tema}"`
          : 'Reunión finalizada · Agentes regresando a estaciones y cafetería.',
      })
    );

    const guardado = guardarAlmacenOficinaIa(almacen);
    return construirSnapshot(guardado);
  });

  res.json({ snapshot });
});

// 11. Callback externo autenticado para que n8n o webhooks reporten eventos en vivo (Fail-Closed)
oficinaIaRutas.post('/oficina-ia/webhook/evento', limitadorEjecucionIa, async (req, res) => {
  if (!SECRETO_WEBHOOK_N8N || SECRETO_WEBHOOK_N8N.length < 12) {
    res.status(503).json({
      error: 'Callback externo deshabilitado: configura N8N_WEBHOOK_SECRET seguro en el servidor.',
    });
    return;
  }

  const secretoRecibido =
    typeof req.headers['x-cruda-secret'] === 'string' ? req.headers['x-cruda-secret'].trim() : '';
  if (!secretoRecibido || !compararSecretoTimingSafe(secretoRecibido, SECRETO_WEBHOOK_N8N)) {
    res.status(401).json({ error: 'Firma X-CRUDA-Secret inválida.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const agenteRef = limpiarTexto(body.agentSlug ?? body.agentId, 60);
  const estadoRaw = typeof body.estado === 'string' ? (body.estado as EstadoAgenteIa) : undefined;
  const mensaje = limpiarTexto(body.mensaje, 180);

  if (!agenteRef || !mensaje) {
    res.status(400).json({ error: 'Se requiere agentSlug/agentId y mensaje.' });
    return;
  }

  const resultado = await conBloqueoOficinaIa(() => {
    const almacen = leerAlmacenOficinaIa();
    const agente = almacen.agentes.find((a) => a.id === agenteRef || a.slug === agenteRef);
    if (!agente) return null;

    if (estadoRaw && ESTADOS_AGENTE.has(estadoRaw)) {
      agente.estado = estadoRaw;
    }
    agente.mensajeEstado = mensaje.slice(0, 140);
    agente.ultimaActividad = new Date().toISOString();

    almacen.actividades.unshift(
      crearEntradaActividad({
        tipo: 'estado_cambiado',
        agente,
        mensaje: `[Webhook Externo] ${agente.nombre}: ${mensaje}`,
        conector: 'n8n_webhook',
      })
    );
    guardarAlmacenOficinaIa(almacen);
    return agente;
  });

  if (!resultado) {
    res.status(404).json({ error: 'Agente no encontrado para el evento webhook.' });
    return;
  }

  res.json({ ok: true, agentId: resultado.id, estado: resultado.estado });
});

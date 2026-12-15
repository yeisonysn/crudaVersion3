import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  crearAgentesInicialesSemilla,
  crearVacantesInicialesSemilla,
  type AgenteOficinaIa,
  type EstadoAgenteIa,
  type SnapshotOficinaIa,
  type ZonaOficinaId,
} from '../../../compartido/oficinaIa';
import {
  actualizarAgenteOficinaIa,
  alternarReunionOficinaIa,
  contratarVacanteOficinaIa,
  crearAgenteOficinaIa,
  crearVacanteOficinaIa,
  crearYEjecutarTareaOficinaIa,
  eliminarAgenteOficinaIa,
  eliminarVacanteOficinaIa,
  obtenerSnapshotOficinaIa,
  reejecutarTareaOficinaIa,
  type PayloadActualizarAgenteIa,
  type PayloadCrearAgenteIa,
  type PayloadCrearTareaIa,
  type PayloadCrearVacanteIa,
} from '../../servicios/oficinaIaServicio';
import { obtenerMensajeError } from '../../utilidades/errores';

function crearSnapshotInicialVacio(): SnapshotOficinaIa {
  const ahora = new Date().toISOString();
  return {
    agentes: crearAgentesInicialesSemilla(ahora),
    tareas: [],
    vacantes: crearVacantesInicialesSemilla(ahora),
    actividades: [],
    conectores: {
      crudaInternal: true,
      geminiConfigurado: false,
      n8nWebhookConfigurado: false,
      entorno: 'local',
    },
    actualizadoEn: ahora,
  };
}

export function usarOficinaIa(
  token: string,
  alSesionInvalida: () => void,
  notificar: (msg: string) => void
) {
  const [snapshot, setSnapshot] = useState<SnapshotOficinaIa>(() => crearSnapshotInicialVacio());
  const [cargandoInicial, setCargandoInicial] = useState<boolean>(false);
  const [sincronizando, setSincronizando] = useState<boolean>(false);
  const [ejecutandoTarea, setEjecutandoTarea] = useState<boolean>(false);
  const [procesandoAccion, setProcesandoAccion] = useState<boolean>(false);
  const [agenteSeleccionadoId, setAgenteSeleccionadoId] = useState<string | null>('agt-orquestador');

  const manejarErrorApi = useCallback(
    (err: unknown, respaldo: string) => {
      const msg = obtenerMensajeError(err, respaldo);
      const lower = msg.toLowerCase();
      if (
        lower.includes('sesión expirada') ||
        lower.includes('token') ||
        lower.includes('permisos insuficientes') ||
        lower.includes('401') ||
        lower.includes('403')
      ) {
        alSesionInvalida();
        return;
      }
      notificar(msg);
    },
    [alSesionInvalida, notificar]
  );

  const recargarEstado = useCallback(
    async (silencioso = false) => {
      if (!token) return;
      if (!silencioso) setCargandoInicial(true);
      setSincronizando(true);
      try {
        const datos = await obtenerSnapshotOficinaIa(token);
        setSnapshot(datos);
        setAgenteSeleccionadoId((prev) => {
          if (prev && datos.agentes.some((a) => a.id === prev)) return prev;
          return datos.agentes[0]?.id ?? null;
        });
      } catch (err: unknown) {
        if (!silencioso) {
          manejarErrorApi(err, 'No fue posible sincronizar la Oficina IA.');
        }
      } finally {
        setCargandoInicial(false);
        setSincronizando(false);
      }
    },
    [token, manejarErrorApi]
  );

  useEffect(() => {
    if (!token) return;
    void recargarEstado(false);
    const intervalo = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void recargarEstado(true);
      }
    }, 15000);
    return () => window.clearInterval(intervalo);
  }, [token, recargarEstado]);

  const agenteSeleccionado = useMemo<AgenteOficinaIa | null>(
    () => snapshot.agentes.find((a) => a.id === agenteSeleccionadoId) ?? snapshot.agentes[0] ?? null,
    [snapshot.agentes, agenteSeleccionadoId]
  );

  const reunionActiva = useMemo(
    () =>
      snapshot.agentes.length > 0 &&
      snapshot.agentes.filter((a) => a.zonaBase === 'sala_reuniones').length >=
        Math.ceil(snapshot.agentes.length * 0.6),
    [snapshot.agentes]
  );

  const cambiarEstadoAgente = useCallback(
    async (agenteId: string, estado: EstadoAgenteIa, zonaBase?: ZonaOficinaId) => {
      if (!token) return;
      // Transición optimista inmediata para animación fluida del avatar
      setSnapshot((prev) => ({
        ...prev,
        agentes: prev.agentes.map((a) =>
          a.id === agenteId
            ? {
                ...a,
                estado,
                ...(zonaBase ? { zonaBase } : {}),
              }
            : a
        ),
      }));

      try {
        const resp = await actualizarAgenteOficinaIa(token, agenteId, {
          estado,
          ...(zonaBase ? { zonaBase } : {}),
        });
        setSnapshot(resp.snapshot);
      } catch (err: unknown) {
        manejarErrorApi(err, 'No se pudo actualizar el estado del agente.');
        void recargarEstado(true);
      }
    },
    [token, manejarErrorApi, recargarEstado]
  );

  const guardarAgente = useCallback(
    async (payload: PayloadCrearAgenteIa, editarId?: string): Promise<boolean> => {
      if (!token) return false;
      setProcesandoAccion(true);
      try {
        if (editarId) {
          const cambios: PayloadActualizarAgenteIa = {
            nombre: payload.nombre,
            cargo: payload.cargo,
            area: payload.area,
            descripcion: payload.descripcion,
            instruccionesSistema: payload.instruccionesSistema,
            zonaBase: payload.zonaBase,
            estacionId: payload.estacionId,
            estado: payload.estado,
            apariencia: payload.apariencia,
            conector: payload.conector,
          };
          const resp = await actualizarAgenteOficinaIa(token, editarId, cambios);
          setSnapshot(resp.snapshot);
          notificar(`Agente "${resp.agente.nombre}" actualizado.`);
        } else {
          const resp = await crearAgenteOficinaIa(token, payload);
          setSnapshot(resp.snapshot);
          setAgenteSeleccionadoId(resp.agente.id);
          notificar(`"${resp.agente.nombre}" se incorporó a la Oficina IA.`);
        }
        return true;
      } catch (err: unknown) {
        manejarErrorApi(err, 'No fue posible guardar el agente.');
        return false;
      } finally {
        setProcesandoAccion(false);
      }
    },
    [token, manejarErrorApi, notificar]
  );

  const retirarAgente = useCallback(
    async (agente: AgenteOficinaIa) => {
      if (!token) return;
      setProcesandoAccion(true);
      try {
        const resp = await eliminarAgenteOficinaIa(token, agente.id);
        setSnapshot(resp.snapshot);
        if (agenteSeleccionadoId === agente.id) {
          setAgenteSeleccionadoId(resp.snapshot.agentes[0]?.id ?? null);
        }
        notificar(`Agente "${agente.nombre}" retirado.`);
      } catch (err: unknown) {
        manejarErrorApi(err, 'No se pudo retirar el agente.');
      } finally {
        setProcesandoAccion(false);
      }
    },
    [token, agenteSeleccionadoId, manejarErrorApi, notificar]
  );

  const asignarYEjecutarTarea = useCallback(
    async (payload: PayloadCrearTareaIa): Promise<string | null> => {
      if (!token) return null;
      setEjecutandoTarea(true);

      // Paso visual 1: el avatar pasa a "pensando" y camina a su escritorio
      setSnapshot((prev) => ({
        ...prev,
        agentes: prev.agentes.map((a) =>
          a.id === payload.agenteId
            ? {
                ...a,
                estado: 'pensando',
                zonaBase: 'escritorios',
                mensajeEstado: `Analizando: ${payload.titulo.slice(0, 52)}...`,
              }
            : a
        ),
      }));

      // Paso visual 2: tras 450ms pasa a "trabajando" frente al computador mientras responde el motor
      const timerTrabajando = window.setTimeout(() => {
        setSnapshot((prev) => ({
          ...prev,
          agentes: prev.agentes.map((a) =>
            a.id === payload.agenteId && a.estado === 'pensando'
              ? {
                  ...a,
                  estado: 'trabajando',
                  mensajeEstado: `Ejecutando: ${payload.titulo.slice(0, 54)}`,
                }
              : a
          ),
        }));
      }, 450);

      try {
        const resp = await crearYEjecutarTareaOficinaIa(token, payload);
        window.clearTimeout(timerTrabajando);
        setSnapshot(resp.snapshot);
        if (resp.tarea.estado === 'error') {
          notificar(`Error en ejecución: ${resp.tarea.errorDetalle || 'Revisa el conector.'}`);
        } else {
          notificar(`Tarea completada por el agente (${resp.tarea.latenciaMs ?? 0} ms).`);
        }
        return resp.tarea.id;
      } catch (err: unknown) {
        window.clearTimeout(timerTrabajando);
        manejarErrorApi(err, 'No se pudo ejecutar la tarea.');
        void recargarEstado(true);
        return null;
      } finally {
        setEjecutandoTarea(false);
      }
    },
    [token, manejarErrorApi, notificar, recargarEstado]
  );

  const reintentarTarea = useCallback(
    async (tareaId: string, agenteId: string) => {
      if (!token) return;
      setEjecutandoTarea(true);
      setSnapshot((prev) => ({
        ...prev,
        agentes: prev.agentes.map((a) =>
          a.id === agenteId
            ? { ...a, estado: 'trabajando', zonaBase: 'escritorios', mensajeEstado: 'Reintentando tarea...' }
            : a
        ),
      }));
      try {
        const resp = await reejecutarTareaOficinaIa(token, tareaId);
        setSnapshot(resp.snapshot);
        notificar(
          resp.tarea.estado === 'completada'
            ? 'Tarea reejecutada correctamente.'
            : `La tarea volvió a fallar: ${resp.tarea.errorDetalle || 'Error de conector'}`
        );
      } catch (err: unknown) {
        manejarErrorApi(err, 'No fue posible reintentar la tarea.');
      } finally {
        setEjecutandoTarea(false);
      }
    },
    [token, manejarErrorApi, notificar]
  );

  const proyectarNuevaVacante = useCallback(
    async (payload: PayloadCrearVacanteIa): Promise<boolean> => {
      if (!token) return false;
      setProcesandoAccion(true);
      try {
        const resp = await crearVacanteOficinaIa(token, payload);
        setSnapshot(resp.snapshot);
        notificar(`Vacante "${resp.vacante.cargo}" agregada al roadmap IA.`);
        return true;
      } catch (err: unknown) {
        manejarErrorApi(err, 'No se pudo crear la vacante IA.');
        return false;
      } finally {
        setProcesandoAccion(false);
      }
    },
    [token, manejarErrorApi, notificar]
  );

  const contratarVacante = useCallback(
    async (vacanteId: string) => {
      if (!token) return;
      setProcesandoAccion(true);
      try {
        const resp = await contratarVacanteOficinaIa(token, vacanteId);
        setSnapshot(resp.snapshot);
        setAgenteSeleccionadoId(resp.agente.id);
        notificar(`¡"${resp.agente.nombre}" contratado y asignado a escritorio en la Oficina IA!`);
      } catch (err: unknown) {
        manejarErrorApi(err, 'No fue posible activar la vacante IA.');
      } finally {
        setProcesandoAccion(false);
      }
    },
    [token, manejarErrorApi, notificar]
  );

  const eliminarVacante = useCallback(
    async (vacanteId: string) => {
      if (!token) return;
      setProcesandoAccion(true);
      try {
        const resp = await eliminarVacanteOficinaIa(token, vacanteId);
        setSnapshot(resp.snapshot);
        notificar('Vacante personalizada eliminada.');
      } catch (err: unknown) {
        manejarErrorApi(err, 'No se pudo eliminar la vacante.');
      } finally {
        setProcesandoAccion(false);
      }
    },
    [token, manejarErrorApi, notificar]
  );

  const alternarReunion = useCallback(async () => {
    if (!token) return;
    setProcesandoAccion(true);
    const activar = !reunionActiva;
    try {
      const resp = await alternarReunionOficinaIa(
        token,
        activar,
        'Sincronización ejecutiva Sala de Gerencias CRUDA'
      );
      setSnapshot(resp.snapshot);
      notificar(
        activar
          ? 'Junta convocada: los agentes se desplazan a la Sala de Reuniones.'
          : 'Junta finalizada: los agentes regresan a sus estaciones.'
      );
    } catch (err: unknown) {
      manejarErrorApi(err, 'No se pudo cambiar el estado de la Sala de Reuniones.');
    } finally {
      setProcesandoAccion(false);
    }
  }, [token, reunionActiva, manejarErrorApi, notificar]);

  return {
    snapshot,
    cargandoInicial,
    sincronizando,
    ejecutandoTarea,
    procesandoAccion,
    agenteSeleccionadoId,
    agenteSeleccionado,
    reunionActiva,
    setAgenteSeleccionadoId,
    recargarEstado,
    cambiarEstadoAgente,
    guardarAgente,
    retirarAgente,
    asignarYEjecutarTarea,
    reintentarTarea,
    proyectarNuevaVacante,
    contratarVacante,
    eliminarVacante,
    alternarReunion,
  };
}

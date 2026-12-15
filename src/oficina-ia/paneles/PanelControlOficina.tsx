import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  ETIQUETAS_AREA_EMPRESA,
  ETIQUETAS_AREA_VACANTE,
  ETIQUETAS_CONECTOR_AGENTE,
  ETIQUETAS_ESTADO_AGENTE,
  ETIQUETAS_ZONA_OFICINA,
  PLANTILLAS_TAREAS_RAPIDAS,
  type AgenteOficinaIa,
  type AreaVacanteIa,
  type EstadoAgenteIa,
  type PrioridadTareaIa,
  type RegistroActividadOficinaIa,
  type TareaOficinaIa,
  type VacanteOficinaIa,
  type ZonaOficinaId,
} from '../../../compartido/oficinaIa';
import type { PayloadCrearTareaIa } from '../../servicios/oficinaIaServicio';
import { RetratoAvatarPixel } from '../motor-isometrico/RetratoAvatarPixel';

export type PestanaOficinaIa = 'empleados' | 'tareas' | 'actividad' | 'vacantes';

interface PropiedadesPanelControlOficina {
  agentes: AgenteOficinaIa[];
  agenteSeleccionado: AgenteOficinaIa | null;
  tareas: TareaOficinaIa[];
  vacantes: VacanteOficinaIa[];
  actividades: RegistroActividadOficinaIa[];
  ejecutandoTarea: boolean;
  procesandoAccion: boolean;
  alSeleccionarAgente: (id: string) => void;
  alCambiarEstadoAgente: (id: string, estado: EstadoAgenteIa, zona?: ZonaOficinaId) => void;
  alAbrirCrearAgente: () => void;
  alAbrirEditarAgente: (agente: AgenteOficinaIa) => void;
  alEliminarAgente: (agente: AgenteOficinaIa) => void;
  alAsignarTarea: (payload: PayloadCrearTareaIa) => Promise<string | null>;
  alReintentarTarea: (tareaId: string, agenteId: string) => void;
  alAbrirCrearVacante: (area?: AreaVacanteIa) => void;
  alContratarVacante: (vacanteId: string) => void;
  alEliminarVacante: (vacanteId: string) => void;
}

function formatearHoraCorta(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

export const PanelControlOficina: React.FC<PropiedadesPanelControlOficina> = ({
  agentes,
  agenteSeleccionado,
  tareas,
  vacantes,
  actividades,
  ejecutandoTarea,
  procesandoAccion,
  alSeleccionarAgente,
  alCambiarEstadoAgente,
  alAbrirCrearAgente,
  alAbrirEditarAgente,
  alEliminarAgente,
  alAsignarTarea,
  alReintentarTarea,
  alAbrirCrearVacante,
  alContratarVacante,
  alEliminarVacante,
}) => {
  const baseTabId = useId();
  const [pestana, setPestana] = useState<PestanaOficinaIa>('empleados');

  // Formulario de tarea
  const [agenteTareaId, setAgenteTareaId] = useState<string>(
    () => agenteSeleccionado?.id || agentes[0]?.id || ''
  );
  const [tituloTarea, setTituloTarea] = useState<string>('');
  const [instruccionesTarea, setInstruccionesTarea] = useState<string>('');
  const [prioridadTarea, setPrioridadTarea] = useState<PrioridadTareaIa>('alta');
  const [tareaExpandidaId, setTareaExpandidaId] = useState<string | null>(null);

  // Filtros de Vacantes y Actividad
  const [filtroAreaVacante, setFiltroAreaVacante] = useState<AreaVacanteIa | 'todas'>('todas');
  const [filtroActividad, setFiltroActividad] = useState<'todas' | 'tareas' | 'equipo'>('todas');

  useEffect(() => {
    if (agenteSeleccionado) {
      setAgenteTareaId(agenteSeleccionado.id);
    }
  }, [agenteSeleccionado]);

  const vacantesFiltradas = useMemo(() => {
    if (filtroAreaVacante === 'todas') return vacantes;
    return vacantes.filter((v) => v.area === filtroAreaVacante);
  }, [vacantes, filtroAreaVacante]);

  const actividadesFiltradas = useMemo(() => {
    if (filtroActividad === 'tareas') {
      return actividades.filter(
        (a) =>
          a.tipo === 'tarea_iniciada' ||
          a.tipo === 'tarea_completada' ||
          a.tipo === 'tarea_error'
      );
    }
    if (filtroActividad === 'equipo') {
      return actividades.filter(
        (a) =>
          a.tipo === 'agente_creado' ||
          a.tipo === 'vacante_creada' ||
          a.tipo === 'vacante_contratada' ||
          a.tipo === 'reunion_convocada'
      );
    }
    return actividades;
  }, [actividades, filtroActividad]);

  const manejarEnviarTarea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tituloTarea.trim() || !agenteTareaId) return;
    const creadaId = await alAsignarTarea({
      titulo: tituloTarea.trim(),
      instrucciones: instruccionesTarea.trim() || tituloTarea.trim(),
      agenteId: agenteTareaId,
      prioridad: prioridadTarea,
      autoEjecutar: true,
    });
    if (creadaId) {
      setTituloTarea('');
      setInstruccionesTarea('');
      setTareaExpandidaId(creadaId);
    }
  };

  const aplicarPlantillaRapida = (idx: number) => {
    const p = PLANTILLAS_TAREAS_RAPIDAS[idx];
    if (!p) return;
    setTituloTarea(p.titulo);
    setInstruccionesTarea(p.instrucciones);
    setPrioridadTarea(p.prioridad);
    const agSugerido = agentes.find((a) => a.slug === p.agenteSugeridoSlug);
    if (agSugerido) {
      setAgenteTareaId(agSugerido.id);
      alSeleccionarAgente(agSugerido.id);
    }
  };

  const definicionPestanas: readonly {
    id: PestanaOficinaIa;
    etiqueta: string;
    contador: number;
    icono: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'empleados', etiqueta: 'Empleados', contador: agentes.length, icono: Users },
    { id: 'tareas', etiqueta: 'Tareas', contador: tareas.length, icono: ClipboardList },
    { id: 'actividad', etiqueta: 'Actividad', contador: actividades.length, icono: Activity },
    {
      id: 'vacantes',
      etiqueta: 'Vacantes IA',
      contador: vacantes.filter((v) => v.estado !== 'cubierta').length,
      icono: Briefcase,
    },
  ];

  const manejarTeclasTablist = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const idxActual = definicionPestanas.findIndex((t) => t.id === pestana);
    const siguienteIdx =
      e.key === 'ArrowRight'
        ? (idxActual + 1) % definicionPestanas.length
        : (idxActual - 1 + definicionPestanas.length) % definicionPestanas.length;
    const siguienteId = definicionPestanas[siguienteIdx].id;
    setPestana(siguienteId);
    document.getElementById(`${baseTabId}-tab-${siguienteId}`)?.focus();
  };

  return (
    <aside
      aria-label="Panel de operaciones de Oficina IA"
      className="w-full lg:w-[450px] xl:w-[490px] shrink-0 bg-[#141312] border border-[#2A2825] flex flex-col min-h-[480px] lg:min-h-0 overflow-hidden"
    >
      {/* Tablist accesible de una sola fila con indicador subrayado (WCAG 1.4.1) */}
      <div
        role="tablist"
        aria-label="Secciones del centro de operaciones IA"
        onKeyDown={manejarTeclasTablist}
        className="flex overflow-x-auto no-scrollbar border-b-2 border-[#2A2825] bg-[#1A1816] shrink-0"
      >
        {definicionPestanas.map((t) => {
          const Icono = t.icono;
          const seleccionada = pestana === t.id;
          return (
            <button
              key={t.id}
              id={`${baseTabId}-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={seleccionada}
              tabIndex={seleccionada ? 0 : -1}
              onClick={() => setPestana(t.id)}
              className={`relative flex-none px-3.5 py-3 font-mono text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors ${
                seleccionada
                  ? 'text-[#D2BC9B] after:content-[""] after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:border-[#D2BC9B]'
                  : 'text-[#9E988E] hover:text-[#F3F0EA]'
              }`}
            >
              <Icono className="w-3.5 h-3.5 shrink-0" />
              <span>{t.etiqueta}</span>
              <span className="px-1.5 py-0.5 text-[9px] bg-[#111110] border border-[#2F2C27] text-[#CFCAC0]">
                {t.contador}
              </span>
            </button>
          );
        })}
      </div>

      {/* PANEL 1: EMPLEADOS IA */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseTabId}-tab-empleados`}
        hidden={pestana !== 'empleados'}
        className="flex-1 overflow-y-auto"
      >
        <div className="p-3.5 space-y-3.5">
          {/* Inspector del agente activo seleccionado en sala */}
          {agenteSeleccionado && (
            <div className="p-3.5 bg-[#1B1A18] border-2 border-[#B6A17E]/70 shadow-[3px_3px_0_#000] space-y-3">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-3 min-w-0">
                  <RetratoAvatarPixel
                    apariencia={agenteSeleccionado.apariencia}
                    estado={agenteSeleccionado.estado}
                    tamano="md"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="font-serif text-base text-[#F3F0EA] truncate">
                        {agenteSeleccionado.nombre}
                      </h2>
                      <span
                        className={`px-1.5 py-0.5 font-mono text-[9px] uppercase border ${
                          ETIQUETAS_ESTADO_AGENTE[agenteSeleccionado.estado].badgeBg
                        } ${ETIQUETAS_ESTADO_AGENTE[agenteSeleccionado.estado].badgeText}`}
                      >
                        {ETIQUETAS_ESTADO_AGENTE[agenteSeleccionado.estado].etiqueta}
                      </span>
                    </div>
                    <p className="font-mono text-[10px] text-[#D2BC9B] truncate">
                      {agenteSeleccionado.cargo}
                    </p>
                    <p className="font-mono text-[10px] text-[#9A948A] mt-0.5">
                      {ETIQUETAS_AREA_EMPRESA[agenteSeleccionado.area]} ·{' '}
                      {ETIQUETAS_CONECTOR_AGENTE[agenteSeleccionado.conector.tipo].nombre}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => alAbrirEditarAgente(agenteSeleccionado)}
                  className="p-1.5 border border-[#33302B] hover:border-[#D2BC9B] text-[#C8C3B8] hover:text-[#F3F0EA] shrink-0"
                  title="Configurar conector, avatar y prompt"
                  aria-label={`Configurar agente ${agenteSeleccionado.nombre}`}
                >
                  <Settings2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="font-mono text-[11px] text-[#DBD6CC] bg-[#121110] border border-[#2A2825] px-2.5 py-1.5">
                “{agenteSeleccionado.mensajeEstado}”
              </p>

              {/* Controles rápidos de estado dinámico y ubicación en oficina */}
              <div className="space-y-1.5">
                <span className="block font-mono text-[9px] uppercase text-[#8E887E]">
                  Cambiar Estado Dinámico / Ubicación:
                </span>
                <div className="grid grid-cols-4 gap-1.5 font-mono text-[10px]">
                  {(['trabajando', 'disponible', 'pensando', 'error'] as EstadoAgenteIa[]).map(
                    (est) => {
                      const activo = agenteSeleccionado.estado === est;
                      const meta = ETIQUETAS_ESTADO_AGENTE[est];
                      const zonaSugerida: ZonaOficinaId | undefined =
                        est === 'disponible'
                          ? 'cafeteria'
                          : est === 'trabajando'
                            ? 'escritorios'
                            : undefined;
                      return (
                        <button
                          key={est}
                          type="button"
                          onClick={() =>
                            alCambiarEstadoAgente(agenteSeleccionado.id, est, zonaSugerida)
                          }
                          className={`py-1 px-1.5 border text-center uppercase transition-colors ${
                            activo
                              ? 'bg-[#D2BC9B] text-[#111313] border-[#111313] font-bold'
                              : 'bg-[#141312] text-[#C8C3B8] border-[#2E2B26] hover:border-[#B6A17E]'
                          }`}
                        >
                          <span
                            className="inline-block w-1.5 h-1.5 mr-1 align-middle"
                            style={{ backgroundColor: meta.colorHex }}
                          />
                          {meta.etiqueta}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#2A2825]">
                <div className="flex items-center gap-1.5 font-mono text-[10px]">
                  <span className="text-[#8E887E]">Mover a:</span>
                  {(['escritorios', 'cafeteria', 'sala_reuniones', 'servidores'] as ZonaOficinaId[]).map(
                    (z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() =>
                          alCambiarEstadoAgente(agenteSeleccionado.id, agenteSeleccionado.estado, z)
                        }
                        className={`px-1.5 py-0.5 border text-[9px] uppercase ${
                          agenteSeleccionado.zonaBase === z
                            ? 'border-[#D2BC9B] text-[#D2BC9B]'
                            : 'border-[#2E2B26] text-[#9A948A] hover:text-[#F3F0EA]'
                        }`}
                      >
                        {z === 'sala_reuniones'
                          ? 'Juntas'
                          : z === 'escritorios'
                            ? 'Desk'
                            : z === 'cafeteria'
                              ? 'Café'
                              : 'Racks'}
                      </button>
                    )
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {!agenteSeleccionado.esSemilla && (
                    <button
                      type="button"
                      disabled={procesandoAccion}
                      onClick={() => alEliminarAgente(agenteSeleccionado)}
                      className="p-1.5 border border-red-500/40 text-red-300 hover:bg-red-500/15"
                      title="Retirar agente personalizado"
                      aria-label={`Eliminar agente ${agenteSeleccionado.nombre}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAgenteTareaId(agenteSeleccionado.id);
                      setPestana('tareas');
                    }}
                    className="px-2.5 py-1 bg-[#D2BC9B] hover:bg-[#E2CEAC] text-[#111313] font-mono text-[10px] uppercase font-bold inline-flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    <span>Asignar Tarea</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Encabezado de plantilla + Botón Crear Agente */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#9A948A]">
              Plantilla Activa ({agentes.length} agentes)
            </span>
            <button
              type="button"
              onClick={alAbrirCrearAgente}
              className="px-3 py-1.5 bg-[#D95D24] hover:bg-[#EA6B30] text-[#FDFCFA] border-2 border-[#111110] shadow-[2px_2px_0_#000] font-mono text-[10px] uppercase font-bold inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nuevo Agente</span>
            </button>
          </div>

          {/* Lista de todos los agentes */}
          <div className="space-y-2">
            {agentes.map((ag) => {
              const seleccionado = ag.id === agenteSeleccionado?.id;
              const meta = ETIQUETAS_ESTADO_AGENTE[ag.estado];
              return (
                <div
                  key={ag.id}
                  onClick={() => alSeleccionarAgente(ag.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      alSeleccionarAgente(ag.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  className={`p-2.5 border transition-colors cursor-pointer flex items-center justify-between gap-2.5 ${
                    seleccionado
                      ? 'bg-[#201E1B] border-[#D2BC9B]'
                      : 'bg-[#181715] border-[#2A2825] hover:border-[#5C5449]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <RetratoAvatarPixel
                      apariencia={ag.apariencia}
                      estado={ag.estado}
                      tamano="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-[#F3F0EA] truncate">
                          {ag.nombre}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 font-mono text-[9px] uppercase border ${meta.badgeBg} ${meta.badgeText}`}
                        >
                          {meta.etiqueta}
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-[#9A948A] truncate">
                        {ag.cargo}
                      </p>
                      <p className="font-mono text-[9px] text-[#787268] truncate">
                        {ETIQUETAS_ZONA_OFICINA[ag.zonaBase].nombre} · {ag.tareasCompletadas}{' '}
                        misiones
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      alAbrirEditarAgente(ag);
                    }}
                    className="p-1.5 text-[#9A948A] hover:text-[#D2BC9B] shrink-0"
                    aria-label={`Editar ${ag.nombre}`}
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* PANEL 2: ASIGNAR Y SUPERVISAR TAREAS */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseTabId}-tab-tareas`}
        hidden={pestana !== 'tareas'}
        className="flex-1 overflow-y-auto"
      >
        <div className="p-3.5 space-y-4">
          <form
            onSubmit={manejarEnviarTarea}
            className="p-3.5 bg-[#1B1A18] border-2 border-[#2F2C27] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#D2BC9B] font-bold">
                Despachar Misión a Agente
              </span>
              <span className="font-mono text-[9px] text-[#8E887E]">
                Ejecución real desacoplada
              </span>
            </div>

            {/* Plantillas rápidas de negocio CRUDA */}
            <div className="space-y-1">
              <span className="block font-mono text-[9px] uppercase text-[#8E887E]">
                Misiones rápidas CRUDA:
              </span>
              <div className="flex flex-wrap gap-1">
                {PLANTILLAS_TAREAS_RAPIDAS.map((pt, idx) => (
                  <button
                    key={pt.titulo}
                    type="button"
                    onClick={() => aplicarPlantillaRapida(idx)}
                    className="px-2 py-1 bg-[#121110] border border-[#302D28] hover:border-[#D2BC9B] font-mono text-[9px] text-[#D5D0C5] inline-flex items-center gap-1 text-left"
                  >
                    <Sparkles className="w-2.5 h-2.5 text-[#D95D24] shrink-0" />
                    <span className="truncate max-w-[180px]">{pt.titulo}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2">
                <label className="block font-mono text-[9px] uppercase text-[#9A948A] mb-1">
                  Agente Responsable
                </label>
                <select
                  value={agenteTareaId}
                  onChange={(e) => {
                    setAgenteTareaId(e.target.value);
                    alSeleccionarAgente(e.target.value);
                  }}
                  className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono text-[#F3F0EA]"
                >
                  {agentes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre} ({ETIQUETAS_CONECTOR_AGENTE[a.conector.tipo].nombre})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[9px] uppercase text-[#9A948A] mb-1">
                  Prioridad
                </label>
                <select
                  value={prioridadTarea}
                  onChange={(e) => setPrioridadTarea(e.target.value as PrioridadTareaIa)}
                  className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono text-[#F3F0EA]"
                >
                  <option value="baja">Baja</option>
                  <option value="media">Media</option>
                  <option value="alta">Alta</option>
                  <option value="critica">Crítica</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-mono text-[9px] uppercase text-[#9A948A] mb-1">
                Objetivo de la Tarea *
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={tituloTarea}
                onChange={(e) => setTituloTarea(e.target.value)}
                placeholder="Ej: Analizar stock agotado y proponer lote de taller"
                className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2 text-xs font-mono outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[9px] uppercase text-[#9A948A] mb-1">
                Contexto / Instrucciones Detalladas
              </label>
              <textarea
                rows={2}
                maxLength={2000}
                value={instruccionesTarea}
                onChange={(e) => setInstruccionesTarea(e.target.value)}
                placeholder="Indica parámetros específicos, referencias o formato de salida..."
                className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2 text-xs font-mono outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={ejecutandoTarea || !tituloTarea.trim()}
              className="w-full py-2 bg-[#D2BC9B] hover:bg-[#E2CEAC] disabled:opacity-50 text-[#111313] border-2 border-[#111313] shadow-[2px_2px_0_#000] font-mono text-xs uppercase font-bold inline-flex items-center justify-center gap-1.5"
            >
              {ejecutandoTarea ? (
                <>
                  <Clock3 className="w-3.5 h-3.5 animate-spin" />
                  <span>Agente Procesando en Terminal...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Asignar y Ejecutar Misión</span>
                </>
              )}
            </button>
          </form>

          {/* Historial de tareas y entregables */}
          <div className="space-y-2">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[#9A948A]">
              Cola de Ejecución & Entregables ({tareas.length})
            </span>

            {tareas.length === 0 ? (
              <div className="p-6 border border-dashed border-[#302D28] text-center font-mono text-xs text-[#8E887E]">
                Aún no has despachado tareas en esta sesión. Elige una misión rápida arriba para ver a tu agente trabajar en vivo.
              </div>
            ) : (
              tareas.map((t) => {
                const ag = agentes.find((a) => a.id === t.agenteId);
                const abierta = tareaExpandidaId === t.id;
                return (
                  <div
                    key={t.id}
                    className="bg-[#181715] border border-[#2D2A26] p-3 space-y-2 font-mono"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {t.estado === 'completada' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : t.estado === 'error' ? (
                            <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          ) : (
                            <Clock3 className="w-3.5 h-3.5 text-amber-400 animate-pulse shrink-0" />
                          )}
                          <span className="text-xs font-semibold text-[#F3F0EA]">{t.titulo}</span>
                        </div>
                        <p className="text-[10px] text-[#9A948A] mt-0.5">
                          {ag?.nombre || 'Agente'} · Prioridad {t.prioridad.toUpperCase()} ·{' '}
                          {t.conectorUsado
                            ? ETIQUETAS_CONECTOR_AGENTE[t.conectorUsado].nombre
                            : 'En cola'}
                          {typeof t.latenciaMs === 'number' ? ` · ${t.latenciaMs} ms` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={ejecutandoTarea}
                          onClick={() => alReintentarTarea(t.id, t.agenteId)}
                          className="p-1 border border-[#33302B] hover:border-[#D2BC9B] text-[#B5AFA4]"
                          title="Reejecutar tarea"
                          aria-label={`Reejecutar tarea ${t.titulo}`}
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setTareaExpandidaId(abierta ? null : t.id)}
                          className="px-2 py-0.5 border border-[#33302B] hover:border-[#D2BC9B] text-[10px] text-[#D2BC9B]"
                        >
                          {abierta ? 'Ocultar' : 'Ver salida'}
                        </button>
                      </div>
                    </div>

                    {t.errorDetalle && (
                      <p className="text-[11px] text-red-300 bg-red-950/40 border border-red-500/40 p-2">
                        {t.errorDetalle}
                      </p>
                    )}

                    {abierta && t.resultado && (
                      <pre className="whitespace-pre-wrap text-[11px] leading-relaxed text-[#E3DFD7] bg-[#111110] border border-[#2A2825] p-2.5 max-h-60 overflow-y-auto">
                        {t.resultado}
                      </pre>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* PANEL 3: SUPERVISIÓN DE ACTIVIDADES EN VIVO */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseTabId}-tab-actividad`}
        hidden={pestana !== 'actividad'}
        className="flex-1 overflow-y-auto"
      >
        <div className="p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#9A948A]">
              Bitácora Operativa en Vivo
            </span>
            <div className="flex items-center gap-1 font-mono text-[9px] uppercase">
              {(
                [
                  { id: 'todas', label: 'Todo' },
                  { id: 'tareas', label: 'Ejecuciones' },
                  { id: 'equipo', label: 'Equipo' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFiltroActividad(f.id)}
                  className={`px-2 py-0.5 border ${
                    filtroActividad === f.id
                      ? 'bg-[#D2BC9B] text-[#111313] border-[#111313] font-bold'
                      : 'bg-[#191816] text-[#A7A299] border-[#302D28]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {actividadesFiltradas.map((act) => (
              <div
                key={act.id}
                className="p-2.5 bg-[#181715] border-l-2 border border-[#2A2825] border-l-[#D2BC9B] font-mono space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] text-[#9A948A]">
                  <span className="text-[#D2BC9B] font-semibold">
                    {act.agenteNombre || 'Sistema Oficina IA'}
                  </span>
                  <span>{formatearHoraCorta(act.timestamp)}</span>
                </div>
                <p className="text-[11px] text-[#F3F0EA]">{act.mensaje}</p>
                {act.detalle && (
                  <p className="text-[10px] text-[#A7A299] line-clamp-3 bg-[#121110] p-1.5 border border-[#252320]">
                    {act.detalle}
                  </p>
                )}
                {(act.conector || typeof act.latenciaMs === 'number') && (
                  <div className="text-[9px] text-[#7D776D] flex items-center gap-2">
                    {act.conector && <span>Conector: {ETIQUETAS_CONECTOR_AGENTE[act.conector].nombre}</span>}
                    {typeof act.latenciaMs === 'number' && <span>· {act.latenciaMs} ms</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* PANEL 4: VACANTES IA (VENTAS, MARKETING, PRODUCCIÓN, INVENTARIO, LOGÍSTICA, FINANZAS) */}
      <div
        role="tabpanel"
        aria-labelledby={`${baseTabId}-tab-vacantes`}
        hidden={pestana !== 'vacantes'}
        className="flex-1 overflow-y-auto"
      >
        <div className="p-3.5 space-y-3.5">
          <div className="p-3 bg-[#1B1A18] border border-[#33302B] flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-sm text-[#F3F0EA]">Roadmap de Vacantes IA CRUDA</h2>
              <p className="font-mono text-[10px] text-[#9A948A]">
                Proyecta nuevos cargos y actívalos con un clic cuando el volumen lo exija.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                alAbrirCrearVacante(filtroAreaVacante === 'todas' ? 'ventas' : filtroAreaVacante)
              }
              className="px-2.5 py-1.5 bg-[#D2BC9B] hover:bg-[#E2CEAC] text-[#111313] border-2 border-[#111313] shadow-[2px_2px_0_#000] font-mono text-[10px] uppercase font-bold inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Proyectar</span>
            </button>
          </div>

          {/* Filtro por las 6 áreas clave requeridas */}
          <div className="flex flex-wrap gap-1 font-mono text-[10px] uppercase">
            <button
              type="button"
              onClick={() => setFiltroAreaVacante('todas')}
              className={`px-2 py-1 border ${
                filtroAreaVacante === 'todas'
                  ? 'bg-[#D2BC9B] text-[#111313] border-[#111313] font-bold'
                  : 'bg-[#181715] text-[#B5AFA4] border-[#2E2B26]'
              }`}
            >
              Todas ({vacantes.length})
            </button>
            {(Object.keys(ETIQUETAS_AREA_VACANTE) as AreaVacanteIa[]).map((areaKey) => {
              const info = ETIQUETAS_AREA_VACANTE[areaKey];
              const activo = filtroAreaVacante === areaKey;
              return (
                <button
                  key={areaKey}
                  type="button"
                  onClick={() => setFiltroAreaVacante(areaKey)}
                  className={`px-2 py-1 border inline-flex items-center gap-1 ${
                    activo
                      ? 'bg-[#D2BC9B] text-[#111313] border-[#111313] font-bold'
                      : 'bg-[#181715] text-[#C8C3B8] border-[#2E2B26] hover:border-[#B6A17E]'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 inline-block"
                    style={{ backgroundColor: info.colorHex }}
                  />
                  <span>{info.etiqueta}</span>
                </button>
              );
            })}
          </div>

          {/* Tarjetas de Vacantes IA */}
          <div className="space-y-2.5">
            {vacantesFiltradas.map((vac) => {
              const metaArea = ETIQUETAS_AREA_VACANTE[vac.area];
              const cubierta = vac.estado === 'cubierta';
              return (
                <div
                  key={vac.id}
                  className={`p-3 border space-y-2 font-mono ${
                    cubierta
                      ? 'bg-[#151816] border-emerald-500/35'
                      : 'bg-[#181715] border-[#2E2B26]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="px-1.5 py-0.5 text-[9px] uppercase font-bold text-[#111313]"
                          style={{ backgroundColor: metaArea.colorHex }}
                        >
                          {metaArea.etiqueta}
                        </span>
                        <span className="px-1.5 py-0.5 text-[9px] uppercase border border-[#35322C] text-[#BDB7AC]">
                          Prioridad {vac.prioridad}
                        </span>
                        {cubierta && (
                          <span className="px-1.5 py-0.5 text-[9px] uppercase bg-emerald-500/20 border border-emerald-400/50 text-emerald-300">
                            Activa en Sala
                          </span>
                        )}
                      </div>
                      <h3 className="font-serif text-sm text-[#F3F0EA] mt-1">{vac.cargo}</h3>
                    </div>

                    {!vac.esSemilla && (
                      <button
                        type="button"
                        disabled={procesandoAccion}
                        onClick={() => alEliminarVacante(vac.id)}
                        className="p-1 text-[#8E887E] hover:text-red-400"
                        aria-label={`Eliminar vacante ${vac.cargo}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] text-[#D1CCC2]">{vac.resumen}</p>

                  <div className="text-[10px] text-[#9A948A] space-y-1 bg-[#121110] p-2 border border-[#252320]">
                    <p>
                      <strong className="text-[#D2BC9B]">Disparador:</strong>{' '}
                      {vac.disparadorNegocio}
                    </p>
                    <p>
                      <strong className="text-[#D2BC9B]">Impacto:</strong> {vac.impactoEsperado}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1">
                      {vac.integracionesSugeridas.map((integ) => (
                        <span
                          key={integ}
                          className="px-1.5 py-0.5 text-[9px] bg-[#111110] border border-[#2C2925] text-[#A7A299]"
                        >
                          {integ}
                        </span>
                      ))}
                    </div>

                    {cubierta ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (vac.agenteContratadoId) {
                            alSeleccionarAgente(vac.agenteContratadoId);
                            setPestana('empleados');
                          }
                        }}
                        className="px-2.5 py-1 border border-emerald-400/60 text-emerald-300 text-[10px] uppercase hover:bg-emerald-500/15"
                      >
                        Ver Agente en Sala
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={procesandoAccion}
                        onClick={() => alContratarVacante(vac.id)}
                        className="px-3 py-1 bg-[#D95D24] hover:bg-[#EA6B30] disabled:opacity-50 text-[#FDFCFA] border border-[#111110] shadow-[2px_2px_0_#000] text-[10px] uppercase font-bold inline-flex items-center gap-1"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>Contratar Agente</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};

import React from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Layers,
  LogOut,
  Pin,
  RefreshCw,
  Route,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  EstadoNodoVivo,
  EstadoTestigo,
  IdNodoSistema,
  ResumenEstadoSistema,
} from '../../compartido/sistemaArquitectura';
import {
  CONFIG_TESTIGOS,
  MAPAS_PROCESOS,
  NODOS_ARQUITECTURA,
  formatearRutaFlujo,
  type MapaProceso,
  type ModoResaltado,
  type ResultadoResaltado,
} from './datosMapa';
import { IconoNodo } from './IconoNodo';

interface PropiedadesBarraProcesos {
  resumen: ResumenEstadoSistema;
  estadosNodos: Record<IdNodoSistema, EstadoNodoVivo>;
  mapaActivo: MapaProceso;
  alCambiarMapa: (idMapa: string) => void;
  pasoActivoIdx: number;
  alSeleccionarPaso: (idx: number) => void;
  modoResaltado: ModoResaltado;
  alCambiarModoResaltado: (modo: ModoResaltado) => void;
  resaltadoActivo: ResultadoResaltado;
  alSoltarFijado: () => void;
  filtroEstado: EstadoTestigo | 'todos';
  alCambiarFiltroEstado: (estado: EstadoTestigo | 'todos') => void;
  modoSimulacion: boolean;
  alAlternarModoSimulacion: () => void;
  cargandoSondeo: boolean;
  alRefrescarSondeo: () => void;
  ultimaActualizacion: string;
  alVolverTienda: () => void;
  alCerrarSesionMapa: () => void;
}

const ORDEN_TESTIGOS: EstadoTestigo[] = ['operativo', 'parcial', 'inactivo', 'activo_estudio'];

const OPCIONES_MODO_RESALTADO: Array<{ id: ModoResaltado; etiqueta: string; descripcion: string }> = [
  { id: 'apagado', etiqueta: 'Apagado', descripcion: 'Sin resaltado al pasar el cursor' },
  {
    id: 'directas',
    etiqueta: 'Conexiones directas',
    descripcion: 'Resalta entradas, salidas y vecinos inmediatos',
  },
  {
    id: 'ruta_completa',
    etiqueta: 'Ruta completa',
    descripcion: 'Resalta de inicio a fin todos los flujos que pasan por el nodo',
  },
];

const NODOS_POR_ID = new Map(NODOS_ARQUITECTURA.map((n) => [n.id, n]));

export const BarraProcesosSuperior: React.FC<PropiedadesBarraProcesos> = ({
  resumen,
  estadosNodos,
  mapaActivo,
  alCambiarMapa,
  pasoActivoIdx,
  alSeleccionarPaso,
  modoResaltado,
  alCambiarModoResaltado,
  resaltadoActivo,
  alSoltarFijado,
  filtroEstado,
  alCambiarFiltroEstado,
  modoSimulacion,
  alAlternarModoSimulacion,
  cargandoSondeo,
  alRefrescarSondeo,
  ultimaActualizacion,
  alVolverTienda,
  alCerrarSesionMapa,
}) => {
  const tienePasos = mapaActivo.pasos.length > 0;
  const pasoActual = tienePasos ? mapaActivo.pasos[pasoActivoIdx] ?? mapaActivo.pasos[0] : null;

  const conteos: Record<EstadoTestigo, number> = {
    operativo: resumen.operativos,
    parcial: resumen.parciales,
    inactivo: resumen.inactivos,
    activo_estudio: resumen.estudio,
  };

  const horaFormateada = (() => {
    try {
      return new Date(ultimaActualizacion).toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return 'ahora';
    }
  })();

  return (
    <header className="sticky top-0 z-30 bg-[#111313]/95 backdrop-blur-md border-b border-[#292B2B]">
      {/* Fila 1: Identidad + Testigos en colores + Controles */}
      <div className="px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#222526]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={alVolverTienda}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#292B2B] hover:border-[#B6A17E] bg-[#16191A] text-[#C8C7C2] hover:text-[#F1F0EB] font-mono text-[11px] uppercase tracking-[0.08em] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#B6A17E]" />
            <span>Tienda</span>
          </button>

          <div className="flex items-center gap-2.5">
            <span className="font-sans text-sm sm:text-base tracking-[0.28em] font-semibold uppercase text-[#F1F0EB]">
              CRUDA
            </span>
            <span className="hidden md:inline-block font-mono text-[10px] uppercase tracking-[0.16em] text-[#B6A17E] pl-2.5 border-l border-[#292B2B]">
              Mapa Vivo del Ecosistema
            </span>
          </div>
        </div>

        {/* Pastillas de testigos filtrables */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => alCambiarFiltroEstado('todos')}
            className={`px-2.5 py-1 border font-mono text-[10px] uppercase tracking-wider transition-colors ${
              filtroEstado === 'todos'
                ? 'border-[#B6A17E] bg-[#B6A17E]/15 text-[#F1F0EB]'
                : 'border-[#292B2B] bg-[#16191A] text-[#A7A7A2] hover:text-[#F1F0EB]'
            }`}
          >
            Todos ({resumen.total})
          </button>

          {ORDEN_TESTIGOS.map((estado) => {
            const cfg = CONFIG_TESTIGOS[estado];
            const activo = filtroEstado === estado;
            return (
              <button
                key={estado}
                type="button"
                onClick={() => alCambiarFiltroEstado(activo ? 'todos' : estado)}
                title={`Filtrar módulos: ${cfg.etiqueta}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 border font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  activo
                    ? `${cfg.borde} ${cfg.bgSuave} text-[#F1F0EB]`
                    : 'border-[#292B2B] bg-[#16191A] text-[#C8C7C2] hover:border-[#3A3D3D]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${cfg.clasePulso}`}
                  style={{ backgroundColor: cfg.color }}
                />
                <span>{cfg.etiqueta}</span>
                <span className="text-[#F1F0EB] font-semibold">{conteos[estado]}</span>
              </button>
            );
          })}
        </div>

        {/* Acciones de demo y sondeo */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={alAlternarModoSimulacion}
            title="Alternar entre estado real en este momento y simulación ideal para explicar al socio"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border font-mono text-[10px] uppercase tracking-wider transition-colors ${
              modoSimulacion
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                : 'border-[#292B2B] bg-[#16191A] text-[#A7A7A2] hover:text-[#F1F0EB] hover:border-[#B6A17E]/50'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{modoSimulacion ? 'Simulando 100% Activo' : 'Vista En Vivo'}</span>
          </button>

          <button
            type="button"
            onClick={alRefrescarSondeo}
            disabled={cargandoSondeo}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#292B2B] hover:border-[#B6A17E] bg-[#16191A] text-[#F1F0EB] font-mono text-[10px] uppercase tracking-wider transition-colors disabled:opacity-60"
            title="Volver a verificar puertos, archivos y servicios"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#B6A17E] ${cargandoSondeo ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{horaFormateada}</span>
          </button>

          <button
            type="button"
            onClick={alCerrarSesionMapa}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#292B2B] hover:border-red-500/60 bg-[#16191A] text-[#A7A7A2] hover:text-red-300 font-mono text-[10px] uppercase tracking-wider transition-colors"
            title="Cerrar sesión del Mapa del Sistema"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </div>

      {/* Fila 2: Selector de Mapas + Selector de Modo de Resaltado */}
      <div className="px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#222526] bg-[#141718]/90">
        <div
          role="tablist"
          aria-label="Mapas de proceso"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar min-w-0 flex-1"
        >
          <div className="flex items-center gap-1.5 text-[#A7A7A2] font-mono text-[10px] uppercase tracking-[0.14em] shrink-0 pr-2 border-r border-[#292B2B]">
            <Layers className="w-3.5 h-3.5 text-[#B6A17E]" />
            <span className="hidden sm:inline">Mapas de Proceso</span>
          </div>

          {MAPAS_PROCESOS.map((mapa) => {
            const seleccionado = mapa.id === mapaActivo.id;
            return (
              <button
                key={mapa.id}
                type="button"
                role="tab"
                aria-selected={seleccionado}
                onClick={() => alCambiarMapa(mapa.id)}
                className={`shrink-0 inline-flex items-center gap-2 px-3 py-1.5 border font-sans text-xs transition-all ${
                  seleccionado
                    ? 'bg-[#1D2122] text-[#F1F0EB] border-[#B6A17E] shadow-[0_0_18px_-6px_rgba(182,161,126,0.45)]'
                    : 'bg-[#111313]/80 text-[#A7A7A2] border-[#26292A] hover:text-[#F1F0EB] hover:border-[#3A3D3D]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: mapa.colorAcento }}
                />
                <span className="font-medium whitespace-nowrap">{mapa.nombre}</span>
              </button>
            );
          })}
        </div>

        {/* Selector de modo de resaltado al pasar el cursor */}
        <div
          role="group"
          aria-label="Modo de resaltado al pasar el cursor"
          className={`flex items-center gap-1 shrink-0 p-0.5 bg-[#111313] border border-[#26292A] ${
            tienePasos ? 'opacity-55' : 'opacity-100'
          }`}
          title={
            tienePasos
              ? 'En pestañas de Flujo el resaltado por cursor queda desactivado'
              : 'Elige cómo se resaltan las rutas en Ecosistema Completo'
          }
        >
          <span className="hidden xl:inline-flex items-center gap-1 px-2 font-mono text-[9.5px] uppercase tracking-wider text-[#8E908B]">
            <Route className="w-3 h-3 text-[#B6A17E]" />
            <span>Resaltar:</span>
          </span>
          {OPCIONES_MODO_RESALTADO.map((opcion) => {
            const activo = modoResaltado === opcion.id;
            return (
              <button
                key={opcion.id}
                type="button"
                aria-pressed={activo}
                title={opcion.descripcion}
                onClick={() => alCambiarModoResaltado(opcion.id)}
                className={`px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors ${
                  activo
                    ? 'bg-[#B6A17E] text-[#111313] font-semibold'
                    : 'text-[#A7A7A2] hover:text-[#F1F0EB] hover:bg-[#1B1F20]'
                }`}
              >
                {opcion.etiqueta}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fila 3: Flujograma Visual de Pasos cuando hay un proceso seleccionado */}
      {tienePasos && pasoActual ? (
        <div className="px-4 sm:px-6 py-2.5 bg-[#16191A]/95 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 flex-1">
              {mapaActivo.pasos.map((paso, idx) => {
                const esActual = idx === pasoActivoIdx;
                const nodo = NODOS_POR_ID.get(paso.nodoId);
                const estadoReal = estadosNodos[paso.nodoId]?.estado ?? 'operativo';
                const estadoVisual: EstadoTestigo = modoSimulacion ? 'operativo' : estadoReal;
                const cfgTestigo = CONFIG_TESTIGOS[estadoVisual];

                return (
                  <React.Fragment key={`${mapaActivo.id}-paso-${paso.numero}`}>
                    <button
                      type="button"
                      onClick={() => alSeleccionarPaso(idx)}
                      className={`shrink-0 flex items-center gap-2.5 px-3 py-1.5 border text-left transition-all ${
                        esActual
                          ? 'bg-[#212527] border-[#B6A17E] text-[#F1F0EB] shadow-[0_0_20px_-6px_rgba(182,161,126,0.55)]'
                          : 'bg-[#111313] border-[#26292A] text-[#A7A7A2] hover:border-[#3E4244] hover:text-[#F1F0EB]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 flex items-center justify-center font-mono text-[10px] font-semibold shrink-0"
                        style={{
                          backgroundColor: esActual ? mapaActivo.colorAcento : '#222526',
                          color: esActual ? '#111313' : '#C8C7C2',
                        }}
                      >
                        {paso.numero}
                      </span>

                      <div className="flex items-center gap-1.5 min-w-0">
                        {nodo && <IconoNodo clave={nodo.icono} className="w-3.5 h-3.5 text-[#B6A17E] shrink-0" />}
                        <div className="leading-tight">
                          <div className="text-[11px] font-semibold whitespace-nowrap">{paso.titulo}</div>
                          <div className="font-mono text-[9px] text-[#8E908B] whitespace-nowrap">
                            {paso.subtitulo}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${cfgTestigo.clasePulso}`}
                        style={{ backgroundColor: cfgTestigo.color }}
                        title={cfgTestigo.etiqueta}
                      />
                    </button>

                    {idx < mapaActivo.pasos.length - 1 && (
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          idx < pasoActivoIdx ? 'text-[#B6A17E]' : 'text-[#4B4F50]'
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Controles manuales de pasos */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  alSeleccionarPaso(
                    (pasoActivoIdx - 1 + mapaActivo.pasos.length) % mapaActivo.pasos.length
                  )
                }
                className="p-1.5 border border-[#292B2B] hover:border-[#B6A17E] bg-[#111313] text-[#C8C7C2] hover:text-[#F1F0EB]"
                aria-label="Paso anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => alSeleccionarPaso((pasoActivoIdx + 1) % mapaActivo.pasos.length)}
                className="p-1.5 border border-[#292B2B] hover:border-[#B6A17E] bg-[#111313] text-[#C8C7C2] hover:text-[#F1F0EB]"
                aria-label="Siguiente paso"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Explicación en lenguaje claro para el socio */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[#111313]/90 border border-[#252829] text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <GitBranch className="w-3.5 h-3.5 text-[#B6A17E] shrink-0" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#B6A17E] shrink-0">
                Paso {pasoActual.numero}/{mapaActivo.pasos.length}:
              </span>
              <span className="text-[#E2E0DA] truncate sm:whitespace-normal">
                {pasoActual.explicacionSocio}
              </span>
            </div>
            <span className="hidden lg:inline font-mono text-[10px] text-[#8E908B] shrink-0">
              Arrastra cualquier módulo o haz clic en las tarjetas para ver detalles
            </span>
          </div>
        </div>
      ) : (
        <div
          aria-live="polite"
          className="px-4 sm:px-6 py-2 bg-[#16191A]/95 flex flex-wrap items-center justify-between gap-2 text-xs min-h-[38px]"
        >
          {resaltadoActivo.activo ? (
            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
              {resaltadoActivo.esFijado ? (
                <button
                  type="button"
                  onClick={alSoltarFijado}
                  className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#B6A17E]/20 border border-[#B6A17E]/60 text-[#F1F0EB] font-mono text-[10px] uppercase tracking-wider hover:bg-[#B6A17E]/30 transition-colors shrink-0"
                  title="Soltar ruta fijada"
                >
                  <Pin className="w-3 h-3 text-[#B6A17E]" />
                  <span>Fijado</span>
                  <X className="w-3 h-3 text-[#C8C7C2]" />
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#111313] border border-[#2F3335] text-[#B6A17E] font-mono text-[10px] uppercase tracking-wider shrink-0">
                  Vista previa
                </span>
              )}

              {resaltadoActivo.flujosActivos.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
                  {resaltadoActivo.flujosActivos.map((flujo) => (
                    <span
                      key={flujo.id}
                      className="inline-flex items-center gap-1.5 text-[#F1F0EB] text-xs"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: flujo.colorAcento }}
                      />
                      <span>{formatearRutaFlujo(flujo)}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-[#E5E3DD]">{resaltadoActivo.resumenEstado}</span>
              )}
            </div>
          ) : (
            <p className="text-[#C8C7C2]">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#B6A17E] mr-2">
                Ruta activa:
              </span>
              {mapaActivo.resumenSocio}
            </p>
          )}

          <span className="hidden xl:inline font-mono text-[10px] text-[#8E908B] shrink-0">
            {resaltadoActivo.esFijado
              ? 'Clic de nuevo en el módulo o en el fondo para soltar'
              : 'Pasa el cursor por un módulo para resaltar su ruta · Clic para fijar'}
          </span>
        </div>
      )}
    </header>
  );
};

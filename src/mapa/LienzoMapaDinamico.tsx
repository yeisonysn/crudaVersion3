import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Info,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Tag,
} from 'lucide-react';
import type {
  EstadoNodoVivo,
  EstadoTestigo,
  IdNodoSistema,
} from '../../compartido/sistemaArquitectura';
import {
  ALTO_LIENZO_VIRTUAL,
  ANCHO_LIENZO_VIRTUAL,
  CAPAS_ARQUITECTURA,
  CONEXIONES_ARQUITECTURA,
  CONFIG_TESTIGOS,
  CONFIG_TIPOS_CUERDA,
  FLUJOS_CRUDA,
  NODOS_ARQUITECTURA,
  type DefinicionConexion,
  type MapaProceso,
  type ResultadoResaltado,
  type TipoDatoCuerda,
} from './datosMapa';
import { IconoNodo } from './IconoNodo';

interface PropiedadesLienzoMapa {
  posiciones: Record<IdNodoSistema, { x: number; y: number }>;
  alMoverNodo: (id: IdNodoSistema, x: number, y: number) => void;
  alRestablecerPosiciones: () => void;
  estadosNodos: Record<IdNodoSistema, EstadoNodoVivo>;
  mapaActivo: MapaProceso;
  pasoActivoIdx: number;
  nodoSeleccionado: IdNodoSistema | null;
  alSeleccionarNodo: (id: IdNodoSistema | null) => void;
  alCambiarNodoHover: (id: IdNodoSistema | null) => void;
  resaltadoEcosistema: ResultadoResaltado;
  filtroEstado: EstadoTestigo | 'todos';
  modoSimulacion: boolean;
}

interface GeometriaCuerda {
  pathD: string;
  puntoMedioX: number;
  puntoMedioY: number;
}

const CAPAS_POR_ID = new Map(CAPAS_ARQUITECTURA.map((c) => [c.id, c]));

const TIPOS_CUERDA_ORDEN: TipoDatoCuerda[] = [
  'comercial',
  'conversacion',
  'datos',
  'archivos',
  'estrategia',
];

function calcularGeometriaCuerda(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  curvatura: number
): GeometriaCuerda {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distancia = Math.hypot(dx, dy) || 1;
  const nx = -dy / distancia;
  const ny = dx / distancia;

  // Recortar levemente los extremos para que la flecha toque el borde visual del nodo
  const recorteInicio = Math.min(82, distancia * 0.22);
  const recorteFin = Math.min(92, distancia * 0.24);
  const ux = dx / distancia;
  const uy = dy / distancia;

  const sx = x1 + ux * recorteInicio;
  const sy = y1 + uy * recorteInicio;
  const ex = x2 - ux * recorteFin;
  const ey = y2 - uy * recorteFin;

  const factor = Math.min(1.25, Math.max(0.55, distancia / 340));
  const offset = curvatura * factor;

  const c1x = sx + (ex - sx) * 0.33 + nx * offset;
  const c1y = sy + (ey - sy) * 0.33 + ny * offset;
  const c2x = sx + (ex - sx) * 0.67 + nx * offset;
  const c2y = sy + (ey - sy) * 0.67 + ny * offset;

  // Punto medio aproximado de la curva cúbica en t = 0.5
  const puntoMedioX = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * ex;
  const puntoMedioY = 0.125 * sy + 0.375 * c1y + 0.375 * c2y + 0.125 * ey;

  return {
    pathD: `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    puntoMedioX,
    puntoMedioY,
  };
}

export const LienzoMapaDinamico: React.FC<PropiedadesLienzoMapa> = ({
  posiciones,
  alMoverNodo,
  alRestablecerPosiciones,
  estadosNodos,
  mapaActivo,
  pasoActivoIdx,
  nodoSeleccionado,
  alSeleccionarNodo,
  alCambiarNodoHover,
  resaltadoEcosistema,
  filtroEstado,
  modoSimulacion,
}) => {
  const contenedorRef = useRef<HTMLDivElement | null>(null);
  const [vista, setVista] = useState<{ x: number; y: number; scale: number }>({
    x: 20,
    y: 12,
    scale: 0.72,
  });
  const [ajusteInicialHecho, setAjusteInicialHecho] = useState<boolean>(false);
  const [cuerdaHover, setCuerdaHover] = useState<string | null>(null);
  const [mostrarEtiquetasCuerdas, setMostrarEtiquetasCuerdas] = useState<boolean>(false);
  const [leyendaAbierta, setLeyendaAbierta] = useState<boolean>(true);

  const arrastrePaneoRef = useRef<{
    activo: boolean;
    inicioClienteX: number;
    inicioClienteY: number;
    vistaInicioX: number;
    vistaInicioY: number;
    movio: boolean;
  } | null>(null);

  const arrastreNodoRef = useRef<{
    id: IdNodoSistema;
    inicioClienteX: number;
    inicioClienteY: number;
    nodoInicioX: number;
    nodoInicioY: number;
    movio: boolean;
  } | null>(null);

  const ajustarVista = useCallback(() => {
    const el = contenedorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const padding = 28;
    const escalaX = (rect.width - padding * 2) / ANCHO_LIENZO_VIRTUAL;
    const escalaY = (rect.height - padding * 2) / ALTO_LIENZO_VIRTUAL;
    const scale = Math.max(0.36, Math.min(1.15, Math.min(escalaX, escalaY)));
    const x = (rect.width - ANCHO_LIENZO_VIRTUAL * scale) / 2;
    const y = (rect.height - ALTO_LIENZO_VIRTUAL * scale) / 2;

    setVista({ x, y, scale });
  }, []);

  useEffect(() => {
    const el = contenedorRef.current;
    if (!el) return;

    const ro = new ResizeObserver(() => {
      if (!ajusteInicialHecho) {
        ajustarVista();
        setAjusteInicialHecho(true);
      }
    });
    ro.observe(el);

    if (!ajusteInicialHecho) {
      ajustarVista();
      setAjusteInicialHecho(true);
    }

    return () => ro.disconnect();
  }, [ajusteInicialHecho, ajustarVista]);

  const hacerZoom = useCallback((factor: number, puntoClienteX?: number, puntoClienteY?: number) => {
    const el = contenedorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = puntoClienteX !== undefined ? puntoClienteX - rect.left : rect.width / 2;
    const cy = puntoClienteY !== undefined ? puntoClienteY - rect.top : rect.height / 2;

    setVista((prev) => {
      const nuevaEscala = Math.max(0.34, Math.min(1.75, prev.scale * factor));
      const ratio = nuevaEscala / prev.scale;
      return {
        scale: nuevaEscala,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  }, []);

  const manejarRueda = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.09 : 0.91;
      hacerZoom(factor, e.clientX, e.clientY);
    },
    [hacerZoom]
  );

  const manejarPointerDownFondo = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      arrastrePaneoRef.current = {
        activo: true,
        inicioClienteX: e.clientX,
        inicioClienteY: e.clientY,
        vistaInicioX: vista.x,
        vistaInicioY: vista.y,
        movio: false,
      };
    },
    [vista.x, vista.y]
  );

  const manejarPointerDownNodo = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, id: IdNodoSistema) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const pos = posiciones[id];
      if (!pos) return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      arrastreNodoRef.current = {
        id,
        inicioClienteX: e.clientX,
        inicioClienteY: e.clientY,
        nodoInicioX: pos.x,
        nodoInicioY: pos.y,
        movio: false,
      };
    },
    [posiciones]
  );

  const manejarPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (arrastreNodoRef.current) {
        const ref = arrastreNodoRef.current;
        const dx = e.clientX - ref.inicioClienteX;
        const dy = e.clientY - ref.inicioClienteY;
        if (Math.hypot(dx, dy) > 5) {
          ref.movio = true;
        }
        if (ref.movio) {
          const nuevoX = Math.max(95, Math.min(ANCHO_LIENZO_VIRTUAL - 95, ref.nodoInicioX + dx / vista.scale));
          const nuevoY = Math.max(55, Math.min(ALTO_LIENZO_VIRTUAL - 55, ref.nodoInicioY + dy / vista.scale));
          alMoverNodo(ref.id, nuevoX, nuevoY);
        }
        return;
      }

      if (arrastrePaneoRef.current?.activo) {
        const ref = arrastrePaneoRef.current;
        const dx = e.clientX - ref.inicioClienteX;
        const dy = e.clientY - ref.inicioClienteY;
        if (Math.hypot(dx, dy) > 4) {
          ref.movio = true;
        }
        setVista((prev) => ({
          ...prev,
          x: ref.vistaInicioX + dx,
          y: ref.vistaInicioY + dy,
        }));
      }
    },
    [alMoverNodo, vista.scale]
  );

  const manejarPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (arrastreNodoRef.current) {
        const ref = arrastreNodoRef.current;
        arrastreNodoRef.current = null;
        if (!ref.movio) {
          alSeleccionarNodo(nodoSeleccionado === ref.id ? null : ref.id);
        }
        return;
      }

      if (arrastrePaneoRef.current) {
        const movio = arrastrePaneoRef.current.movio;
        arrastrePaneoRef.current = null;
        if (!movio && e.target === e.currentTarget) {
          alSeleccionarNodo(null);
        }
      }
    },
    [alSeleccionarNodo, nodoSeleccionado]
  );

  const esModoProceso = mapaActivo.id !== 'ecosistema';
  const pasoActual = esModoProceso ? mapaActivo.pasos[pasoActivoIdx] ?? null : null;
  const setNodosProceso = useMemo(() => new Set(mapaActivo.nodosActivos), [mapaActivo]);
  const setConexionesProceso = useMemo(() => new Set(mapaActivo.conexionesActivas), [mapaActivo]);

  const mapaPasoPorNodo = useMemo(() => {
    const mapa = new Map<IdNodoSistema, number>();
    for (const paso of mapaActivo.pasos) {
      if (!mapa.has(paso.nodoId)) {
        mapa.set(paso.nodoId, paso.numero);
      }
    }
    return mapa;
  }, [mapaActivo]);

  const flujoPorColor = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const flujo of FLUJOS_CRUDA) {
      mapa.set(flujo.colorAcento, flujo.id);
    }
    return mapa;
  }, []);

  const obtenerEstadoEfectivo = useCallback(
    (id: IdNodoSistema): EstadoTestigo => {
      if (modoSimulacion) return 'operativo';
      return estadosNodos[id]?.estado ?? 'operativo';
    },
    [estadosNodos, modoSimulacion]
  );

  const esCuerdaConFallo = useCallback(
    (con: DefinicionConexion): boolean => {
      if (modoSimulacion) return false;
      const eDesde = obtenerEstadoEfectivo(con.desde);
      const eHacia = obtenerEstadoEfectivo(con.hacia);
      return eDesde === 'inactivo' || eHacia === 'inactivo';
    },
    [modoSimulacion, obtenerEstadoEfectivo]
  );

  return (
    <div
      ref={contenedorRef}
      onWheel={manejarRueda}
      onPointerDown={manejarPointerDownFondo}
      onPointerMove={manejarPointerMove}
      onPointerUp={manejarPointerUp}
      onPointerCancel={manejarPointerUp}
      className="flex-1 relative overflow-hidden bg-[#0E1010] mapa-grilla-puntos select-none touch-none cursor-grab active:cursor-grabbing"
    >
      {/* Viñeta sutil atmosférica */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(182,161,126,0.06),transparent_68%)]" />

      {/* Escenario transformable (pan + zoom) */}
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: `${ANCHO_LIENZO_VIRTUAL}px`,
          height: `${ALTO_LIENZO_VIRTUAL}px`,
          transform: `translate3d(${vista.x}px, ${vista.y}px, 0) scale(${vista.scale})`,
        }}
      >
        {/* Capa 1: Halos orgánicos territoriales + Cuerditas SVG */}
        <svg
          width={ANCHO_LIENZO_VIRTUAL}
          height={ALTO_LIENZO_VIRTUAL}
          viewBox={`0 0 ${ANCHO_LIENZO_VIRTUAL} ${ALTO_LIENZO_VIRTUAL}`}
          className="absolute inset-0 overflow-visible"
        >
          <defs>
            {TIPOS_CUERDA_ORDEN.map((tipo) => {
              const cfg = CONFIG_TIPOS_CUERDA[tipo];
              return (
                <marker
                  key={`flecha-${tipo}`}
                  id={`flecha-${tipo}`}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={cfg.color} />
                </marker>
              );
            })}
            {FLUJOS_CRUDA.map((flujo) => (
              <marker
                key={`flecha-flujo-${flujo.id}`}
                id={`flecha-flujo-${flujo.id}`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={flujo.colorAcento} />
              </marker>
            ))}
            <marker
              id="flecha-apagada"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#EF4444" fillOpacity="0.65" />
            </marker>
          </defs>

          {/* Zonas orgánicas por capa arquitectónica */}
          <g className="pointer-events-none">
            {CAPAS_ARQUITECTURA.map((capa) => (
              <g key={capa.id}>
                <ellipse
                  cx={capa.haloX}
                  cy={capa.haloY}
                  rx={capa.haloRx}
                  ry={capa.haloRy}
                  fill={capa.color}
                  fillOpacity={0.035}
                  stroke={capa.color}
                  strokeOpacity={0.22}
                  strokeWidth={1.25}
                  strokeDasharray="6 7"
                />
                <text
                  x={capa.etiquetaX}
                  y={capa.etiquetaY}
                  fill={capa.color}
                  fillOpacity={0.82}
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                  letterSpacing="1.6"
                >
                  {capa.nombre.toUpperCase()}
                </text>
              </g>
            ))}
          </g>

          {/* Cuerditas conectando cada componente */}
          <g>
            {CONEXIONES_ARQUITECTURA.map((con, idx) => {
              const pDesde = posiciones[con.desde];
              const pHacia = posiciones[con.hacia];
              if (!pDesde || !pHacia) return null;

              const geom = calcularGeometriaCuerda(
                pDesde.x,
                pDesde.y,
                pHacia.x,
                pHacia.y,
                con.curvatura
              );

              const tipoCfg = CONFIG_TIPOS_CUERDA[con.tipoDato];
              const enProceso = !esModoProceso || setConexionesProceso.has(con.id);
              const esSalidaPasoActual =
                Boolean(pasoActual?.conexionSalidaId) && pasoActual?.conexionSalidaId === con.id;
              const enResaltadoEcosistema =
                !esModoProceso &&
                resaltadoEcosistema.activo &&
                resaltadoEcosistema.conexionesResaltadas.has(con.id);
              const hovered = !esModoProceso && cuerdaHover === con.id;
              const rota = esCuerdaConFallo(con);

              const resaltada = esSalidaPasoActual || enResaltadoEcosistema || hovered;
              const atenuada =
                (esModoProceso && !enProceso) ||
                (!esModoProceso && resaltadoEcosistema.activo && !enResaltadoEcosistema && !hovered);

              const colorFlujoResaltado = enResaltadoEcosistema
                ? resaltadoEcosistema.colorPorConexion.get(con.id)
                : esModoProceso && enProceso
                  ? mapaActivo.colorAcento
                  : undefined;

              const trazoColor = rota ? '#EF4444' : colorFlujoResaltado || tipoCfg.color;
              const idFlujoMarcador = colorFlujoResaltado
                ? flujoPorColor.get(colorFlujoResaltado)
                : undefined;
              const markerEndId = rota
                ? 'url(#flecha-apagada)'
                : idFlujoMarcador
                  ? `url(#flecha-flujo-${idFlujoMarcador})`
                  : `url(#flecha-${con.tipoDato})`;

              const opacidad = atenuada ? 0.12 : resaltada ? 0.96 : 0.58;
              const grosor = esSalidaPasoActual ? 3.2 : resaltada ? 2.7 : 1.7;
              const animarFlujo =
                !rota && !atenuada && (esSalidaPasoActual || enProceso || enResaltadoEcosistema);
              const duracion = esSalidaPasoActual ? '1.6s' : `${2.4 + (idx % 4) * 0.45}s`;
              const mostrarEtiqueta =
                hovered ||
                esSalidaPasoActual ||
                enResaltadoEcosistema ||
                (mostrarEtiquetasCuerdas && !atenuada);

              return (
                <g
                  key={con.id}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== 'mouse' || esModoProceso) return;
                    setCuerdaHover(con.id);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== 'mouse') return;
                    setCuerdaHover((prev) => (prev === con.id ? null : prev));
                  }}
                  className="cursor-pointer"
                >
                  {/* Área invisible más ancha para facilitar hover */}
                  <path d={geom.pathD} fill="none" stroke="transparent" strokeWidth={16} />

                  {/* Halo luminoso bajo la cuerdita activa */}
                  {(resaltada || esSalidaPasoActual) && (
                    <path
                      d={geom.pathD}
                      fill="none"
                      stroke={trazoColor}
                      strokeOpacity={0.22}
                      strokeWidth={8}
                      style={{ transition: 'stroke-opacity 200ms ease, stroke 200ms ease' }}
                    />
                  )}

                  {/* Cuerdita principal */}
                  <path
                    id={`cuerda-${con.id}`}
                    d={geom.pathD}
                    fill="none"
                    stroke={trazoColor}
                    strokeOpacity={opacidad}
                    strokeWidth={grosor}
                    strokeDasharray={rota ? '6 6' : esSalidaPasoActual ? undefined : 'none'}
                    markerEnd={markerEndId}
                    style={{
                      transition:
                        'stroke-opacity 200ms ease, stroke 200ms ease, stroke-width 200ms ease',
                    }}
                  />

                  {/* Pulso viajero representando datos en movimiento */}
                  {animarFlujo && (
                    <circle
                      r={esSalidaPasoActual ? 4.8 : 3.4}
                      fill={trazoColor}
                      fillOpacity={0.95}
                      style={{
                        filter: `drop-shadow(0 0 6px ${trazoColor})`,
                      }}
                    >
                      <animateMotion
                        dur={duracion}
                        repeatCount="indefinite"
                        begin={`${(idx % 5) * 0.28}s`}
                      >
                        <mpath href={`#cuerda-${con.id}`} />
                      </animateMotion>
                    </circle>
                  )}

                  {/* Etiqueta flotante de qué dato viaja */}
                  {mostrarEtiqueta && (
                    <g
                      transform={`translate(${geom.puntoMedioX}, ${geom.puntoMedioY})`}
                      className="pointer-events-none"
                    >
                      <rect
                        x={-Math.max(46, con.etiqueta.length * 3.3 + 12)}
                        y={-11}
                        width={Math.max(92, con.etiqueta.length * 6.6 + 24)}
                        height={22}
                        rx={3}
                        fill="#111313"
                        fillOpacity={0.94}
                        stroke={trazoColor}
                        strokeOpacity={0.75}
                        strokeWidth={1}
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fill="#F1F0EB"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {con.etiqueta}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {/* Capa 2: Tarjetas de Módulos arrastrables */}
        {NODOS_ARQUITECTURA.map((nodo) => {
          const pos = posiciones[nodo.id] ?? { x: nodo.x, y: nodo.y };
          const capa = CAPAS_POR_ID.get(nodo.capa);
          const estadoVivo = estadosNodos[nodo.id];
          const estadoEfectivo = obtenerEstadoEfectivo(nodo.id);
          const cfgTestigo = CONFIG_TESTIGOS[estadoEfectivo];

          const enProceso = !esModoProceso || setNodosProceso.has(nodo.id);
          const pasoNumero = mapaPasoPorNodo.get(nodo.id);
          const esPasoActual = pasoActual?.nodoId === nodo.id;
          const seleccionado = nodoSeleccionado === nodo.id;
          const coincideFiltro = filtroEstado === 'todos' || estadoEfectivo === filtroEstado;

          const enResaltadoEcosistema =
            !esModoProceso &&
            resaltadoEcosistema.activo &&
            resaltadoEcosistema.nodosResaltados.has(nodo.id);
          const esNodoOrigenResaltado =
            !esModoProceso && resaltadoEcosistema.nodoOrigen === nodo.id;

          const atenuado =
            !coincideFiltro ||
            (esModoProceso && !enProceso) ||
            (!esModoProceso && resaltadoEcosistema.activo && !enResaltadoEcosistema);

          return (
            <div
              key={nodo.id}
              role="button"
              tabIndex={0}
              aria-pressed={seleccionado}
              aria-label={`${nodo.nombre} — ${nodo.subtitulo}`}
              onPointerDown={(e) => manejarPointerDownNodo(e, nodo.id)}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'mouse' || esModoProceso) return;
                alCambiarNodoHover(nodo.id);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== 'mouse' || esModoProceso) return;
                alCambiarNodoHover(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  alSeleccionarNodo(seleccionado ? null : nodo.id);
                }
              }}
              style={{
                width: '216px',
                transform: `translate3d(${pos.x - 108}px, ${pos.y - 45}px, 0)`,
                borderColor:
                  seleccionado || esPasoActual || esNodoOrigenResaltado
                    ? '#B6A17E'
                    : estadoEfectivo === 'inactivo'
                      ? 'rgba(239,68,68,0.55)'
                      : '#2B2F31',
              }}
              className={`absolute top-0 left-0 bg-[#16191A]/95 backdrop-blur-md border p-3 transition-opacity duration-200 cursor-grab active:cursor-grabbing ${
                atenuado ? 'opacity-20' : 'opacity-100'
              } ${
                esPasoActual
                  ? 'ring-2 ring-[#B6A17E]/70 shadow-[0_0_30px_-4px_rgba(182,161,126,0.55)] z-20'
                  : seleccionado || esNodoOrigenResaltado
                    ? 'ring-1 ring-[#B6A17E] shadow-[0_14px_34px_rgba(0,0,0,0.65)] z-20'
                    : 'hover:border-[#555A5D] shadow-[0_10px_24px_rgba(0,0,0,0.45)] z-10'
              }`}
            >
              {/* Barra de color de la capa */}
              <div
                className="absolute top-0 left-0 right-0 h-[2.5px]"
                style={{ backgroundColor: capa?.color || '#B6A17E' }}
              />

              {/* Badge de paso cuando hay flujograma activo */}
              {esModoProceso && pasoNumero !== undefined && (
                <div
                  className="absolute -top-2.5 -right-2.5 w-6 h-6 flex items-center justify-center font-mono text-[11px] font-bold shadow-md border border-[#111313]"
                  style={{
                    backgroundColor: esPasoActual ? '#B6A17E' : '#25292B',
                    color: esPasoActual ? '#111313' : '#F1F0EB',
                  }}
                >
                  {pasoNumero}
                </div>
              )}

              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-7 h-7 flex items-center justify-center bg-[#111313] border border-[#292B2B] shrink-0"
                    style={{ color: capa?.color || '#B6A17E' }}
                  >
                    <IconoNodo clave={nodo.icono} className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[12.5px] font-semibold text-[#F1F0EB] leading-tight truncate">
                      {nodo.nombre}
                    </h3>
                    <p className="font-mono text-[9.5px] text-[#9A9C97] truncate">{nodo.subtitulo}</p>
                  </div>
                </div>

                {/* Testigo luminoso en color */}
                <span
                  className={`w-3 h-3 rounded-full shrink-0 mt-0.5 ${cfgTestigo.clasePulso}`}
                  style={{ backgroundColor: cfgTestigo.color }}
                  title={modoSimulacion ? 'Simulado activo' : estadoVivo?.etiquetaEstado}
                />
              </div>

              {/* Pie de tarjeta con estado real */}
              <div className="mt-2 pt-1.5 border-t border-[#242728] flex items-center justify-between gap-1.5">
                <span className={`font-mono text-[9.5px] uppercase tracking-wider ${cfgTestigo.texto}`}>
                  {modoSimulacion
                    ? 'En vivo (demo)'
                    : estadoVivo?.etiquetaEstado || cfgTestigo.etiqueta}
                </span>
                <span className="font-mono text-[9px] text-[#7D807B] truncate">
                  {typeof estadoVivo?.latenciaMs === 'number' && !modoSimulacion
                    ? `${estadoVivo.latenciaMs}ms`
                    : capa?.nombreCorto}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Leyenda flotante inferior izquierda */}
      <div className="absolute left-3 bottom-3 z-30 max-w-[330px]">
        {leyendaAbierta ? (
          <div className="bg-[#141718]/94 backdrop-blur-md border border-[#292B2B] p-3 shadow-xl space-y-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B6A17E]">
                Testigos y Cuerditas
              </span>
              <button
                type="button"
                onClick={() => setLeyendaAbierta(false)}
                className="font-mono text-[10px] text-[#8E908B] hover:text-[#F1F0EB]"
              >
                Ocultar
              </button>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1">
              {(['operativo', 'parcial', 'inactivo', 'activo_estudio'] as EstadoTestigo[]).map(
                (est) => {
                  const cfg = CONFIG_TESTIGOS[est];
                  return (
                    <div key={est} className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: cfg.color }}
                      />
                      <span className="font-mono text-[10px] text-[#D7D5CE] truncate">
                        {cfg.etiqueta}
                      </span>
                    </div>
                  );
                }
              )}
            </div>

            <div className="pt-2 border-t border-[#242728] flex flex-wrap gap-x-3 gap-y-1">
              {TIPOS_CUERDA_ORDEN.map((tipo) => {
                const cfg = CONFIG_TIPOS_CUERDA[tipo];
                return (
                  <div key={tipo} className="flex items-center gap-1.5">
                    <span
                      className="w-3 h-[2px] shrink-0"
                      style={{ backgroundColor: cfg.color }}
                    />
                    <span className="font-mono text-[9.5px] text-[#A7A7A2]">{cfg.etiqueta}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLeyendaAbierta(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141718]/92 border border-[#292B2B] hover:border-[#B6A17E] font-mono text-[10px] uppercase tracking-wider text-[#F1F0EB]"
          >
            <Info className="w-3.5 h-3.5 text-[#B6A17E]" />
            <span>Leyenda</span>
          </button>
        )}
      </div>

      {/* Controles flotantes inferior derecha */}
      <div className="absolute right-3 bottom-3 z-30 flex items-center gap-1.5 bg-[#141718]/94 backdrop-blur-md border border-[#292B2B] p-1.5 shadow-xl">
        <button
          type="button"
          onClick={() => setMostrarEtiquetasCuerdas((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors ${
            mostrarEtiquetasCuerdas
              ? 'bg-[#B6A17E] text-[#111313] font-semibold'
              : 'text-[#C8C7C2] hover:text-[#F1F0EB] hover:bg-[#1E2223]'
          }`}
          title="Mostrar u ocultar todas las etiquetas sobre las cuerditas"
        >
          <Tag className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Etiquetas</span>
        </button>

        <div className="w-px h-5 bg-[#292B2B]" />

        <button
          type="button"
          onClick={() => hacerZoom(0.85)}
          className="p-1.5 text-[#C8C7C2] hover:text-[#F1F0EB] hover:bg-[#1E2223]"
          aria-label="Alejar mapa"
          title="Alejar"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <span className="font-mono text-[10px] text-[#A7A7A2] px-1 min-w-[42px] text-center">
          {Math.round(vista.scale * 100)}%
        </span>

        <button
          type="button"
          onClick={() => hacerZoom(1.18)}
          className="p-1.5 text-[#C8C7C2] hover:text-[#F1F0EB] hover:bg-[#1E2223]"
          aria-label="Acercar mapa"
          title="Acercar"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={ajustarVista}
          className="p-1.5 text-[#C8C7C2] hover:text-[#B6A17E] hover:bg-[#1E2223]"
          aria-label="Ajustar mapa a la pantalla"
          title="Ajustar vista"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            alRestablecerPosiciones();
            ajustarVista();
          }}
          className="p-1.5 text-[#C8C7C2] hover:text-[#B6A17E] hover:bg-[#1E2223]"
          aria-label="Reordenar posiciones originales"
          title="Reordenar nodos"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coffee,
  Cpu,
  Maximize2,
  Monitor,
  Server,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ETIQUETAS_ESTADO_AGENTE,
  ETIQUETAS_ZONA_OFICINA,
  MUEBLES_OFICINA_ISOMETRICA,
  type AgenteOficinaIa,
  type ElementoMuebleOficina,
  type EspecialidadEstacionVisual,
  type EstadoConectoresServidor,
  type ZonaOficinaId,
} from '../../../compartido/oficinaIa';
import {
  encontrarCaminoIsometrico,
  esCeldaCaminable,
  grillaAPantalla,
  obtenerCentroGrillaZona,
  pantallaAGrilla,
  resolverDestinoAgente,
  type CoordenadaGrilla,
} from './geometriaIsometrica';
import {
  dibujarAvatar16Bit,
  dibujarMuebleIsometrico,
  dibujarParedesYSueloHabbo,
} from './spritesPixelArt';

interface EstadoAnimacionAvatar {
  gx: number;
  gy: number;
  ruta: CoordenadaGrilla[];
  destinoClave: string;
}

function inferirEspecialidadVisualAgente(ag: AgenteOficinaIa): EspecialidadEstacionVisual {
  if (ag.slug === 'orquestador' || ag.area === 'direccion') return 'orquestador';
  if (ag.slug === 'programador') return 'programador';
  if (ag.slug === 'revisor') return 'revisor';
  if (ag.slug === 'investigador') return 'investigador';
  if (ag.area === 'marketing') return 'marketing';
  if (ag.area === 'ventas' || ag.slug === 'asistente-comercial') return 'comercial';
  if (ag.area === 'finanzas') return 'finanzas';
  if (ag.area === 'tecnologia') return 'programador';
  return 'operaciones';
}

interface PropiedadesLienzoOficinaIsometrica {
  agentes: AgenteOficinaIa[];
  agenteSeleccionadoId: string | null;
  alSeleccionarAgente: (id: string) => void;
  conectores: EstadoConectoresServidor;
  reunionActiva: boolean;
  alAlternarReunion: () => void;
  ejecutandoAccion?: boolean;
}

export const LienzoOficinaIsometrica: React.FC<PropiedadesLienzoOficinaIsometrica> = ({
  agentes,
  agenteSeleccionadoId,
  alSeleccionarAgente,
  conectores,
  reunionActiva,
  alAlternarReunion,
  ejecutandoAccion = false,
}) => {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [escala, setEscala] = useState<number>(1.15);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [zonaActiva, setZonaActiva] = useState<ZonaOficinaId | 'todas'>('todas');
  const [muebleSeleccionado, setMuebleSeleccionado] = useState<ElementoMuebleOficina | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    titulo: string;
    subtitulo: string;
    celda: string;
  } | null>(null);

  // Referencias mutables para el loop de render 60fps sin re-montar canvas
  const animAvataresRef = useRef<Map<string, EstadoAnimacionAvatar>>(new Map());
  const posicionesPantallaAvataresRef = useRef<
    Map<string, { x: number; y: number; radio: number }>
  >(new Map());
  const celdaHoverRef = useRef<CoordenadaGrilla | null>(null);
  const agenteHoverIdRef = useRef<string | null>(null);
  const pausadoPorVisibilidadRef = useRef<boolean>(false);
  const arrastrandoRef = useRef<{
    activo: boolean;
    movio: boolean;
    startX: number;
    startY: number;
    panInicialX: number;
    panInicialY: number;
  }>({
    activo: false,
    movio: false,
    startX: 0,
    startY: 0,
    panInicialX: 0,
    panInicialY: 0,
  });

  const agentesRef = useRef(agentes);
  agentesRef.current = agentes;
  const seleccionadoRef = useRef(agenteSeleccionadoId);
  seleccionadoRef.current = agenteSeleccionadoId;
  const muebleSelRef = useRef(muebleSeleccionado);
  muebleSelRef.current = muebleSeleccionado;
  const escalaRef = useRef(escala);
  escalaRef.current = escala;
  const panRef = useRef(pan);
  panRef.current = pan;
  const zonaRef = useRef(zonaActiva);
  zonaRef.current = zonaActiva;

  // Sincronizar destinos de caminata cada vez que cambia estado/zona/estación de agentes
  useEffect(() => {
    const mapa = animAvataresRef.current;
    const idsActuales = new Set(agentes.map((a) => a.id));

    for (const idExistente of mapa.keys()) {
      if (!idsActuales.has(idExistente)) {
        mapa.delete(idExistente);
      }
    }

    agentes.forEach((ag, idx) => {
      const destino = resolverDestinoAgente(ag, idx);
      const claveDest = `${destino.gx},${destino.gy}`;
      const existente = mapa.get(ag.id);

      if (!existente) {
        mapa.set(ag.id, {
          gx: destino.gx,
          gy: destino.gy,
          ruta: [],
          destinoClave: claveDest,
        });
      } else if (existente.destinoClave !== claveDest) {
        const ruta = encontrarCaminoIsometrico(
          { gx: Math.round(existente.gx), gy: Math.round(existente.gy) },
          destino
        );
        existente.ruta = ruta;
        existente.destinoClave = claveDest;
      }
    });
  }, [agentes]);

  // Micro-movimiento autónomo en cafetería para agentes "disponibles"
  useEffect(() => {
    const intervalo = window.setInterval(() => {
      if (pausadoPorVisibilidadRef.current) return;
      const lista = agentesRef.current;
      if (lista.length === 0) return;

      const disponibles = lista.filter(
        (a) => a.estado === 'disponible' && a.zonaBase === 'cafeteria'
      );
      if (disponibles.length === 0) return;

      const elegido = disponibles[Math.floor(Math.random() * disponibles.length)];
      const anim = animAvataresRef.current.get(elegido.id);
      if (!anim || anim.ruta.length > 0) return;

      const candidatosCafeteria: CoordenadaGrilla[] = [
        { gx: 1, gy: 9 },
        { gx: 2, gy: 8 },
        { gx: 3, gy: 9 },
        { gx: 1, gy: 7 },
        { gx: 2, gy: 10 },
        { gx: 1, gy: 10 },
      ].filter((c) => esCeldaCaminable(c.gx, c.gy));

      const siguiente =
        candidatosCafeteria[Math.floor(Math.random() * candidatosCafeteria.length)];
      if (siguiente) {
        anim.ruta = encontrarCaminoIsometrico(
          { gx: Math.round(anim.gx), gy: Math.round(anim.gy) },
          siguiente
        );
      }
    }, 6500);

    return () => window.clearInterval(intervalo);
  }, []);

  // Pausa eficiente cuando el contenedor o la pestaña no están visibles
  useEffect(() => {
    const contenedor = contenedorRef.current;
    const manejarVisibilidadDoc = () => {
      pausadoPorVisibilidadRef.current = document.visibilityState === 'hidden';
    };
    const manejarContentVisibility = (ev: Event) => {
      const skipped = (ev as Event & { skipped?: boolean }).skipped;
      if (typeof skipped === 'boolean') {
        pausadoPorVisibilidadRef.current = skipped || document.visibilityState === 'hidden';
      }
    };

    document.addEventListener('visibilitychange', manejarVisibilidadDoc);
    contenedor?.addEventListener('contentvisibilityautostatechange', manejarContentVisibility);

    return () => {
      document.removeEventListener('visibilitychange', manejarVisibilidadDoc);
      contenedor?.removeEventListener(
        'contentvisibilityautostatechange',
        manejarContentVisibility
      );
    };
  }, []);

  const calcularOrigenSala = useCallback((anchoCanvas: number, altoCanvas: number, esc: number, p: { x: number; y: number }) => {
    return {
      origenX: Math.round(anchoCanvas * 0.48 + p.x),
      origenY: Math.round(altoCanvas * 0.17 + p.y - (esc - 1) * 35),
    };
  }, []);

  // Loop de animación Canvas 16-bit
  useEffect(() => {
    let rafId = 0;
    let tick = 0;

    const renderizar = () => {
      rafId = window.requestAnimationFrame(renderizar);
      if (pausadoPorVisibilidadRef.current) return;

      const canvas = canvasRef.current;
      const contenedor = contenedorRef.current;
      if (!canvas || !contenedor) return;

      const rect = contenedor.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const anchoObjetivo = Math.max(320, Math.floor(rect.width));
      const altoObjetivo = Math.max(320, Math.floor(rect.height));

      if (
        canvas.width !== Math.floor(anchoObjetivo * dpr) ||
        canvas.height !== Math.floor(altoObjetivo * dpr)
      ) {
        canvas.width = Math.floor(anchoObjetivo * dpr);
        canvas.height = Math.floor(altoObjetivo * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;

      // Fondo espacial retro Habbo / concreto nocturno CRUDA
      ctx.fillStyle = '#0D0E10';
      ctx.fillRect(0, 0, anchoObjetivo, altoObjetivo);

      // Trama sutil de puntos pixelados de fondo
      ctx.fillStyle = 'rgba(182, 161, 126, 0.07)';
      for (let x = 16; x < anchoObjetivo; x += 28) {
        for (let y = 16; y < altoObjetivo; y += 28) {
          ctx.fillRect(x, y, 2, 2);
        }
      }

      tick += 1;
      const esc = escalaRef.current;
      const { origenX, origenY } = calcularOrigenSala(
        anchoObjetivo,
        altoObjetivo,
        esc,
        panRef.current
      );

      // 1. Paredes y losetas del suelo
      dibujarParedesYSueloHabbo(
        ctx,
        origenX,
        origenY,
        esc,
        celdaHoverRef.current,
        zonaRef.current,
        tick
      );

      // 2. Actualizar interpolación de caminata de avatares
      const listaAgentes = agentesRef.current;
      const velocidadPaso = 0.065;
      const mapaEstadosEstacion = new Map<string, AgenteOficinaIa['estado']>();
      const mapaEspecialidadEstacion = new Map<string, EspecialidadEstacionVisual>();

      for (const ag of listaAgentes) {
        mapaEstadosEstacion.set(ag.estacionId, ag.estado);
        mapaEspecialidadEstacion.set(ag.estacionId, inferirEspecialidadVisualAgente(ag));
        const anim = animAvataresRef.current.get(ag.id);
        if (!anim || anim.ruta.length === 0) continue;

        const siguienteNodo = anim.ruta[0];
        const dx = siguienteNodo.gx - anim.gx;
        const dy = siguienteNodo.gy - anim.gy;
        const dist = Math.hypot(dx, dy);

        if (dist <= velocidadPaso) {
          anim.gx = siguienteNodo.gx;
          anim.gy = siguienteNodo.gy;
          anim.ruta.shift();
        } else {
          anim.gx += (dx / dist) * velocidadPaso;
          anim.gy += (dy / dist) * velocidadPaso;
        }
      }

      // 3. Ordenamiento isométrico por profundidad (Painter's Algorithm: gx + gy)
      type EntidadRender =
        | { tipo: 'mueble'; profundidad: number; mueble: ElementoMuebleOficina }
        | {
            tipo: 'avatar';
            profundidad: number;
            agente: AgenteOficinaIa;
            gx: number;
            gy: number;
            enMovimiento: boolean;
          };

      const entidades: EntidadRender[] = [];

      for (const m of MUEBLES_OFICINA_ISOMETRICA) {
        entidades.push({
          tipo: 'mueble',
          profundidad: m.gx + m.gy,
          mueble: m,
        });
      }

      for (const ag of listaAgentes) {
        const anim = animAvataresRef.current.get(ag.id) ?? {
          gx: 6,
          gy: 4,
          ruta: [],
          destinoClave: '6,4',
        };
        entidades.push({
          tipo: 'avatar',
          profundidad: anim.gx + anim.gy + 0.15,
          agente: ag,
          gx: anim.gx,
          gy: anim.gy,
          enMovimiento: anim.ruta.length > 0,
        });
      }

      entidades.sort((a, b) => a.profundidad - b.profundidad);

      // Enlaces visuales de supervisión desde el Orquestador hacia su equipo cuando está seleccionado o en foco
      const orquestador = listaAgentes.find(
        (a) => a.slug === 'orquestador' || a.area === 'direccion'
      );
      if (
        orquestador &&
        (seleccionadoRef.current === orquestador.id || agenteHoverIdRef.current === orquestador.id)
      ) {
        const animOrq = animAvataresRef.current.get(orquestador.id);
        if (animOrq) {
          const pOrq = grillaAPantalla(animOrq.gx, animOrq.gy, origenX, origenY, esc);
          ctx.save();
          ctx.strokeStyle = 'rgba(245, 208, 138, 0.34)';
          ctx.lineWidth = Math.max(1, Math.round(1.2 * esc));
          ctx.setLineDash([Math.max(3, Math.round(4 * esc)), Math.max(3, Math.round(4 * esc))]);
          ctx.lineDashOffset = -Math.round((tick * 0.6) % 24);
          for (const ag of listaAgentes) {
            if (ag.id === orquestador.id) continue;
            const animDest = animAvataresRef.current.get(ag.id);
            if (!animDest) continue;
            const pDest = grillaAPantalla(animDest.gx, animDest.gy, origenX, origenY, esc);
            ctx.beginPath();
            ctx.moveTo(pOrq.x, pOrq.y + Math.round(14 * esc));
            ctx.lineTo(pDest.x, pDest.y + Math.round(14 * esc));
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      posicionesPantallaAvataresRef.current.clear();

      for (const ent of entidades) {
        if (ent.tipo === 'mueble') {
          dibujarMuebleIsometrico(
            ctx,
            ent.mueble,
            origenX,
            origenY,
            esc,
            tick,
            mapaEstadosEstacion.get(ent.mueble.id),
            muebleSelRef.current?.id === ent.mueble.id,
            mapaEspecialidadEstacion.get(ent.mueble.id) ?? ent.mueble.especialidad
          );
        } else {
          const hit = dibujarAvatar16Bit(
            ctx,
            ent.agente,
            ent.gx,
            ent.gy,
            ent.enMovimiento,
            origenX,
            origenY,
            esc,
            tick,
            seleccionadoRef.current === ent.agente.id,
            agenteHoverIdRef.current === ent.agente.id
          );
          posicionesPantallaAvataresRef.current.set(ent.agente.id, {
            x: hit.screenX,
            y: hit.screenY,
            radio: Math.max(20, Math.round(22 * esc)),
          });
        }
      }

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(renderizar);
    return () => window.cancelAnimationFrame(rafId);
  }, [calcularOrigenSala]);

  const enfocarZona = useCallback(
    (zona: ZonaOficinaId | 'todas') => {
      setZonaActiva(zona);
      if (zona === 'todas') {
        setPan({ x: 0, y: 0 });
        setEscala(1.15);
        return;
      }
      const contenedor = contenedorRef.current;
      if (!contenedor) return;
      const rect = contenedor.getBoundingClientRect();
      const nuevaEscala = 1.35;
      const centro = obtenerCentroGrillaZona(zona);
      const base = calcularOrigenSala(rect.width, rect.height, nuevaEscala, { x: 0, y: 0 });
      const posZona = grillaAPantalla(centro.gx, centro.gy, base.origenX, base.origenY, nuevaEscala);

      setEscala(nuevaEscala);
      setPan({
        x: Math.round(rect.width * 0.5 - posZona.x),
        y: Math.round(rect.height * 0.52 - posZona.y),
      });
    },
    [calcularOrigenSala]
  );

  const buscarObjetivoEnCoordenada = useCallback(
    (localX: number, localY: number) => {
      // 1. Verificar hit directo sobre avatares (de adelante hacia atrás)
      let mejorAgente: AgenteOficinaIa | null = null;
      let mejorDist = Infinity;
      for (const ag of agentes) {
        const hit = posicionesPantallaAvataresRef.current.get(ag.id);
        if (!hit) continue;
        const d = Math.hypot(localX - hit.x, localY - hit.y);
        if (d <= hit.radio && d < mejorDist) {
          mejorDist = d;
          mejorAgente = ag;
        }
      }

      const contenedor = contenedorRef.current;
      if (!contenedor) return { agente: mejorAgente, celda: null, mueble: null };
      const rect = contenedor.getBoundingClientRect();
      const { origenX, origenY } = calcularOrigenSala(rect.width, rect.height, escala, pan);
      const celda = pantallaAGrilla(localX, localY, origenX, origenY, escala);
      const mueble = celda
        ? MUEBLES_OFICINA_ISOMETRICA.find((m) => m.gx === celda.gx && m.gy === celda.gy) ?? null
        : null;

      return { agente: mejorAgente, celda, mueble };
    },
    [agentes, calcularOrigenSala, escala, pan]
  );

  const manejarPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    arrastrandoRef.current = {
      activo: true,
      movio: false,
      startX: e.clientX,
      startY: e.clientY,
      panInicialX: pan.x,
      panInicialY: pan.y,
    };
  };

  const manejarPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    if (arrastrandoRef.current.activo) {
      const dx = e.clientX - arrastrandoRef.current.startX;
      const dy = e.clientY - arrastrandoRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        arrastrandoRef.current.movio = true;
      }
      setPan({
        x: arrastrandoRef.current.panInicialX + dx,
        y: arrastrandoRef.current.panInicialY + dy,
      });
      return;
    }

    const { agente, celda, mueble } = buscarObjetivoEnCoordenada(localX, localY);
    celdaHoverRef.current = celda;
    agenteHoverIdRef.current = agente?.id ?? null;

    if (agente) {
      setHoverInfo({
        titulo: `${agente.nombre} (${ETIQUETAS_ESTADO_AGENTE[agente.estado].etiqueta})`,
        subtitulo: agente.mensajeEstado || agente.cargo,
        celda: celda ? `[${celda.gx}, ${celda.gy}]` : 'Avatar IA',
      });
    } else if (mueble) {
      setHoverInfo({
        titulo: mueble.etiqueta,
        subtitulo: mueble.subtitulo,
        celda: `[${mueble.gx}, ${mueble.gy}]`,
      });
    } else if (celda) {
      setHoverInfo({
        titulo: 'Piso Oficina CRUDA',
        subtitulo: 'Haz clic en un agente o estación para inspeccionar',
        celda: `[${celda.gx}, ${celda.gy}]`,
      });
    } else {
      setHoverInfo(null);
    }
  };

  const manejarPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const fueArrastre = arrastrandoRef.current.movio;
    arrastrandoRef.current.activo = false;

    if (fueArrastre) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const { agente, mueble } = buscarObjetivoEnCoordenada(localX, localY);

    if (agente) {
      setMuebleSeleccionado(null);
      alSeleccionarAgente(agente.id);
    } else if (mueble) {
      setMuebleSeleccionado(mueble);
      const ocupante = agentes.find((a) => a.estacionId === mueble.id);
      if (ocupante) {
        alSeleccionarAgente(ocupante.id);
      }
    } else {
      setMuebleSeleccionado(null);
    }
  };

  const manejarWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setEscala((prev) => {
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      return Math.min(1.9, Math.max(0.75, Math.round((prev + delta) * 100) / 100));
    });
  };

  const resumenEstados = useMemo(() => {
    return {
      trabajando: agentes.filter((a) => a.estado === 'trabajando').length,
      pensando: agentes.filter((a) => a.estado === 'pensando').length,
      disponible: agentes.filter((a) => a.estado === 'disponible').length,
      error: agentes.filter((a) => a.estado === 'error').length,
    };
  }, [agentes]);

  return (
    <section
      ref={contenedorRef}
      aria-label="Vista isométrica de la Oficina Virtual de Agentes IA CRUDA"
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: 'auto 540px',
      }}
      className="relative flex-1 min-h-[440px] lg:min-h-0 bg-[#0D0E10] border border-[#2A2825] overflow-hidden flex flex-col select-none"
    >
      {/* Barra HUD Superior estilo Habbo Hotel 16-bit */}
      <div className="z-10 bg-[#151413]/95 border-b-2 border-[#2A2825] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase">
          {(
            [
              { id: 'todas', label: 'Oficina Completa', icon: Maximize2 },
              { id: 'escritorios', label: 'Escritorios', icon: Monitor },
              { id: 'sala_reuniones', label: 'Reuniones', icon: Users },
              { id: 'servidores', label: 'Servidores', icon: Server },
              { id: 'cafeteria', label: 'Cafetería', icon: Coffee },
            ] as const
          ).map((z) => {
            const Icono = z.icon;
            const activo = zonaActiva === z.id;
            return (
              <button
                key={z.id}
                type="button"
                onClick={() => enfocarZona(z.id)}
                className={`px-2.5 py-1 border-2 inline-flex items-center gap-1.5 transition-colors ${
                  activo
                    ? 'bg-[#D2BC9B] text-[#111313] border-[#111313] shadow-[2px_2px_0_#000] font-bold'
                    : 'bg-[#1D1C1A] text-[#C8C3B8] border-[#33302B] hover:border-[#B6A17E]'
                }`}
              >
                <Icono className="w-3 h-3" />
                <span>{z.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px]">
          <button
            type="button"
            disabled={ejecutandoAccion}
            onClick={alAlternarReunion}
            className={`px-2.5 py-1 border-2 uppercase font-bold inline-flex items-center gap-1.5 transition-colors ${
              reunionActiva
                ? 'bg-amber-500 text-[#111313] border-[#111313] shadow-[2px_2px_0_#000]'
                : 'bg-[#211E1A] text-[#D2BC9B] border-[#B6A17E]/60 hover:bg-[#B6A17E] hover:text-[#111313]'
            }`}
          >
            <Users className="w-3 h-3" />
            <span>{reunionActiva ? 'Finalizar Junta' : 'Convocar Junta'}</span>
          </button>

          <div className="flex items-center border-2 border-[#33302B] bg-[#191816]">
            <button
              type="button"
              onClick={() => setEscala((s) => Math.max(0.75, Math.round((s - 0.15) * 100) / 100))}
              className="p-1.5 hover:text-[#D2BC9B]"
              aria-label="Alejar cámara isométrica"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[10px] text-[#A7A299]">
              {Math.round(escala * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setEscala((s) => Math.min(1.9, Math.round((s + 0.15) * 100) / 100))}
              className="p-1.5 hover:text-[#D2BC9B]"
              aria-label="Acercar cámara isométrica"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Isométrico 16-Bit */}
      <div className="relative flex-1 min-h-[360px]">
        <canvas
          ref={canvasRef}
          onPointerDown={manejarPointerDown}
          onPointerMove={manejarPointerMove}
          onPointerUp={manejarPointerUp}
          onPointerLeave={() => {
            arrastrandoRef.current.activo = false;
            celdaHoverRef.current = null;
            agenteHoverIdRef.current = null;
            setHoverInfo(null);
          }}
          onWheel={manejarWheel}
          style={{ imageRendering: 'pixelated' }}
          className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
        />

        {/* Leyenda flotante de estados 16-bit */}
        <div className="pointer-events-none absolute top-3 left-3 bg-[#151413]/92 border-2 border-[#2D2A26] shadow-[3px_3px_0_rgba(0,0,0,0.75)] px-3 py-2 space-y-1.5 font-mono text-[10px]">
          <div className="text-[#D2BC9B] uppercase tracking-wider font-bold flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            <span>Sala CRUDA · 16-Bit Live</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-[#D8D4CC]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 bg-emerald-400 inline-block" />
              Trabajando: {resumenEstados.trabajando}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 bg-amber-400 inline-block" />
              Pensando: {resumenEstados.pensando}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 bg-sky-400 inline-block" />
              Disponible: {resumenEstados.disponible}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 bg-red-400 inline-block" />
              Error: {resumenEstados.error}
            </span>
          </div>
          <div className="text-[9px] text-[#9A948A] flex items-center gap-2 pt-0.5 border-t border-[#262421]">
            <span>Motor CRUDA: OK</span>
            <span>·</span>
            <span>Gemini: {conectores.geminiConfigurado ? 'Conectado' : 'Fallback Local'}</span>
            <span>·</span>
            <span>n8n: {conectores.n8nWebhookConfigurado ? 'Configurado' : 'Standby'}</span>
          </div>
        </div>

        {/* Inspector de elemento o mueble seleccionado / hover estilo Habbo */}
        {(hoverInfo || muebleSeleccionado) && (
          <div className="pointer-events-none absolute bottom-12 left-3 max-w-xs bg-[#171614]/95 border-2 border-[#B6A17E] shadow-[3px_3px_0_#000] px-3 py-2 font-mono">
            <div className="flex items-center justify-between gap-2 text-[10px] text-[#D2BC9B] uppercase font-bold">
              <span className="truncate">
                {hoverInfo ? hoverInfo.titulo : muebleSeleccionado?.etiqueta}
              </span>
              <span className="text-[#8E887E] shrink-0">
                {hoverInfo
                  ? hoverInfo.celda
                  : muebleSeleccionado
                    ? ETIQUETAS_ZONA_OFICINA[muebleSeleccionado.zona].nombre
                    : ''}
              </span>
            </div>
            <p className="text-[10px] text-[#CBC6BC] mt-0.5 line-clamp-2">
              {hoverInfo ? hoverInfo.subtitulo : muebleSeleccionado?.subtitulo}
            </p>
          </div>
        )}

        {/* Barra inferior de acceso rápido accesible por teclado a cada avatar */}
        <div
          role="toolbar"
          aria-label="Seleccionar agente en la oficina"
          className="absolute bottom-2 left-3 right-3 bg-[#141312]/92 border-2 border-[#2C2925] px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          <span className="font-mono text-[9px] uppercase text-[#8F897E] shrink-0 px-1">
            En sala:
          </span>
          {agentes.map((ag) => {
            const activo = ag.id === agenteSeleccionadoId;
            const est = ETIQUETAS_ESTADO_AGENTE[ag.estado];
            return (
              <button
                key={ag.id}
                type="button"
                onClick={() => alSeleccionarAgente(ag.id)}
                className={`px-2 py-0.5 font-mono text-[10px] border inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                  activo
                    ? 'bg-[#D2BC9B] text-[#111313] border-[#111313] font-bold'
                    : 'bg-[#1E1D1B] text-[#E4E0D8] border-[#33302B] hover:border-[#B6A17E]'
                }`}
              >
                <span
                  className="w-2 h-2 inline-block shrink-0"
                  style={{ backgroundColor: est.colorHex }}
                />
                <span>{ag.nombre}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

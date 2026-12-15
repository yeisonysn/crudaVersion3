import {
  DIMENSIONES_GRILLA_OFICINA,
  ETIQUETAS_ESTADO_AGENTE,
  type AgenteOficinaIa,
  type ElementoMuebleOficina,
  type EstadoAgenteIa,
  type ZonaOficinaId,
} from '../../../compartido/oficinaIa';
import {
  TILE_ALTO_BASE,
  TILE_ANCHO_BASE,
  grillaAPantalla,
  obtenerZonaPorCelda,
} from './geometriaIsometrica';

const CONTORNO_PIXEL = '#121110';

function ajustarBrilloHex(hex: string, factor: number): string {
  const limpio = hex.replace('#', '');
  if (limpio.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(limpio.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(limpio.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(limpio.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export function dibujarLosetaIsometrica(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  escala: number,
  colorRelleno: string,
  colorBorde: string,
  resaltada = false
): void {
  const mw = Math.round((TILE_ANCHO_BASE * escala) / 2);
  const mh = Math.round((TILE_ALTO_BASE * escala) / 2);

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + mw, cy + mh);
  ctx.lineTo(cx, cy + mh * 2);
  ctx.lineTo(cx - mw, cy + mh);
  ctx.closePath();

  ctx.fillStyle = colorRelleno;
  ctx.fill();

  ctx.lineWidth = Math.max(1, Math.round(escala));
  ctx.strokeStyle = resaltada ? '#F5D08A' : colorBorde;
  ctx.stroke();

  if (resaltada) {
    ctx.fillStyle = 'rgba(245, 208, 138, 0.22)';
    ctx.fill();
  }
}

/**
 * Dibuja un prisma isométrico estilo pixel-art 16-bit con contorno oscuro tipo Habbo.
 * (cx, cy) es el vértice superior de la loseta base; la caja se extruye hacia arriba `alturaPx`.
 */
export function dibujarCajaIsometrica(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cyBaseTop: number,
  escala: number,
  opciones: {
    factorAncho?: number;
    alturaBasePx: number;
    elevacionPx?: number;
    colorBase: string;
    bordeOscuro?: boolean;
  }
): { topCenterY: number } {
  const factor = opciones.factorAncho ?? 0.82;
  const mw = Math.round(((TILE_ANCHO_BASE * escala) / 2) * factor);
  const mh = Math.round(((TILE_ALTO_BASE * escala) / 2) * factor);
  const h = Math.round(opciones.alturaBasePx * escala);
  const elev = Math.round((opciones.elevacionPx ?? 0) * escala);

  // Centro del rombo en la loseta
  const centroLosetaY = cyBaseTop + Math.round((TILE_ALTO_BASE * escala) / 2) - elev;
  const topY = centroLosetaY - mh - h;
  const rightX = cx + mw;
  const leftX = cx - mw;
  const midY = centroLosetaY - h;
  const bottomTopFaceY = centroLosetaY + mh - h;

  const colTop = ajustarBrilloHex(opciones.colorBase, 1.16);
  const colLeft = ajustarBrilloHex(opciones.colorBase, 0.86);
  const colRight = ajustarBrilloHex(opciones.colorBase, 0.68);
  const trazo = opciones.bordeOscuro !== false ? CONTORNO_PIXEL : ajustarBrilloHex(opciones.colorBase, 0.5);
  ctx.lineWidth = Math.max(1, Math.round(escala));

  // Cara izquierda
  ctx.beginPath();
  ctx.moveTo(leftX, midY);
  ctx.lineTo(cx, bottomTopFaceY);
  ctx.lineTo(cx, bottomTopFaceY + h);
  ctx.lineTo(leftX, midY + h);
  ctx.closePath();
  ctx.fillStyle = colLeft;
  ctx.fill();
  ctx.strokeStyle = trazo;
  ctx.stroke();

  // Cara derecha
  ctx.beginPath();
  ctx.moveTo(cx, bottomTopFaceY);
  ctx.lineTo(rightX, midY);
  ctx.lineTo(rightX, midY + h);
  ctx.lineTo(cx, bottomTopFaceY + h);
  ctx.closePath();
  ctx.fillStyle = colRight;
  ctx.fill();
  ctx.strokeStyle = trazo;
  ctx.stroke();

  // Cara superior
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(rightX, midY);
  ctx.lineTo(cx, bottomTopFaceY);
  ctx.lineTo(leftX, midY);
  ctx.closePath();
  ctx.fillStyle = colTop;
  ctx.fill();
  ctx.strokeStyle = trazo;
  ctx.stroke();

  return { topCenterY: midY };
}

export function dibujarParedesYSueloHabbo(
  ctx: CanvasRenderingContext2D,
  origenX: number,
  origenY: number,
  escala: number,
  celdaHover: { gx: number; gy: number } | null,
  zonaFiltro: ZonaOficinaId | 'todas',
  tick: number
): void {
  const cols = DIMENSIONES_GRILLA_OFICINA.columnas;
  const filas = DIMENSIONES_GRILLA_OFICINA.filas;
  const mw = Math.round((TILE_ANCHO_BASE * escala) / 2);
  const mh = Math.round((TILE_ALTO_BASE * escala) / 2);
  const altoPared = Math.round(62 * escala);
  const grosorLosa = Math.round(11 * escala);

  // 1. Paredes traseras estilo Habbo Cutaway (izquierda gx=0, derecha gy=0)
  const esquinaNorte = grillaAPantalla(0, 0, origenX, origenY, escala);
  const esquinaOeste = grillaAPantalla(0, filas, origenX, origenY, escala);
  const esquinaEste = grillaAPantalla(cols, 0, origenX, origenY, escala);
  const esquinaSur = grillaAPantalla(cols, filas, origenX, origenY, escala);

  // Pared izquierda (Sala de reuniones + Cafetería)
  ctx.beginPath();
  ctx.moveTo(esquinaNorte.x, esquinaNorte.y - altoPared);
  ctx.lineTo(esquinaNorte.x, esquinaNorte.y);
  ctx.lineTo(esquinaOeste.x, esquinaOeste.y);
  ctx.lineTo(esquinaOeste.x, esquinaOeste.y - altoPared);
  ctx.closePath();
  ctx.fillStyle = '#2B2825';
  ctx.fill();
  ctx.lineWidth = Math.max(1, Math.round(1.5 * escala));
  ctx.strokeStyle = CONTORNO_PIXEL;
  ctx.stroke();

  // Pared derecha (Sala de reuniones norte + Escritorios + Servidores)
  ctx.beginPath();
  ctx.moveTo(esquinaNorte.x, esquinaNorte.y - altoPared);
  ctx.lineTo(esquinaEste.x, esquinaEste.y - altoPared);
  ctx.lineTo(esquinaEste.x, esquinaEste.y);
  ctx.lineTo(esquinaNorte.x, esquinaNorte.y);
  ctx.closePath();
  ctx.fillStyle = '#232220';
  ctx.fill();
  ctx.strokeStyle = CONTORNO_PIXEL;
  ctx.stroke();

  // Moldura superior pixel-art de las paredes (toque Habbo clásico)
  ctx.strokeStyle = '#B6A17E';
  ctx.lineWidth = Math.max(2, Math.round(2.5 * escala));
  ctx.beginPath();
  ctx.moveTo(esquinaOeste.x, esquinaOeste.y - altoPared);
  ctx.lineTo(esquinaNorte.x, esquinaNorte.y - altoPared);
  ctx.lineTo(esquinaEste.x, esquinaEste.y - altoPared);
  ctx.stroke();

  // Ventanal panorámico pixel-art Bogotá nocturno en pared izquierda (sobre cafetería/pasillo)
  const vIni = grillaAPantalla(0, 5, origenX, origenY, escala);
  const vFin = grillaAPantalla(0, 9, origenX, origenY, escala);
  const vTopOffset = Math.round(46 * escala);
  const vBotOffset = Math.round(16 * escala);
  ctx.beginPath();
  ctx.moveTo(vIni.x, vIni.y - vTopOffset);
  ctx.lineTo(vFin.x, vFin.y - vTopOffset);
  ctx.lineTo(vFin.x, vFin.y - vBotOffset);
  ctx.lineTo(vIni.x, vIni.y - vBotOffset);
  ctx.closePath();
  ctx.fillStyle = '#0F1B2D';
  ctx.fill();
  ctx.lineWidth = Math.max(1, Math.round(1.5 * escala));
  ctx.strokeStyle = '#B6A17E';
  ctx.stroke();

  // Estrellas / luces Bogotá pixeladas en la ventana
  const parpadeo = Math.floor(tick / 18) % 2 === 0;
  ctx.fillStyle = parpadeo ? '#FDE68A' : '#93C5FD';
  const sPx = Math.max(2, Math.round(2 * escala));
  ctx.fillRect(Math.round((vIni.x + vFin.x) * 0.5), Math.round((vIni.y + vFin.y) * 0.5 - 32 * escala), sPx, sPx);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(Math.round(vIni.x - 24 * escala), Math.round(vIni.y - 22 * escala), sPx * 2, sPx);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(Math.round(vFin.x + 18 * escala), Math.round(vFin.y - 26 * escala), sPx, sPx * 2);

  // Placa corporativa "CRUDA · IA" en pared derecha central
  const placaPos = grillaAPantalla(6, 0, origenX, origenY, escala);
  const pAncho = Math.round(78 * escala);
  const pAlto = Math.round(20 * escala);
  ctx.save();
  ctx.translate(placaPos.x, placaPos.y - Math.round(38 * escala));
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  ctx.fillStyle = '#141413';
  ctx.fillRect(-pAncho / 2, -pAlto / 2, pAncho, pAlto);
  ctx.strokeStyle = '#D2BC9B';
  ctx.lineWidth = Math.max(1, Math.round(escala));
  ctx.strokeRect(-pAncho / 2, -pAlto / 2, pAncho, pAlto);
  ctx.fillStyle = '#D2BC9B';
  ctx.font = `bold ${Math.max(8, Math.round(9 * escala))}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CRUDA · HQ IA', 0, 0);
  ctx.restore();

  // 2. Losetas del piso isométrico por zonas
  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < filas; gy++) {
      const pos = grillaAPantalla(gx, gy, origenX, origenY, escala);
      const zona = obtenerZonaPorCelda(gx, gy);
      const esPar = (gx + gy) % 2 === 0;

      let relleno = esPar ? '#353330' : '#2F2D2A';
      let borde = '#23211F';

      if (zona === 'sala_reuniones') {
        relleno = esPar ? '#4B382A' : '#413024';
        borde = '#2E2118';
      } else if (zona === 'cafeteria') {
        relleno = esPar ? '#6A4634' : '#3C322C';
        borde = '#28201C';
      } else if (zona === 'servidores') {
        relleno = esPar ? '#1D2833' : '#172029';
        borde = '#111820';
      } else if (gy === 4 || gx === 4 || gx === 11) {
        // Pasillos de circulación principal
        relleno = esPar ? '#3F3B36' : '#3A3631';
        borde = '#2A2723';
      }

      if (zonaFiltro !== 'todas' && zona !== zonaFiltro) {
        relleno = ajustarBrilloHex('#1C1B1A', esPar ? 1.05 : 0.95);
      }

      const esHover = celdaHover !== null && celdaHover.gx === gx && celdaHover.gy === gy;
      dibujarLosetaIsometrica(ctx, pos.x, pos.y, escala, relleno, borde, esHover);
    }
  }

  // 3. Borde frontal de losa de concreto (efecto plataforma flotante Habbo Hotel)
  ctx.beginPath();
  ctx.moveTo(esquinaOeste.x - mw + mw, esquinaOeste.y);
  ctx.lineTo(esquinaSur.x, esquinaSur.y);
  ctx.lineTo(esquinaSur.x, esquinaSur.y + grosorLosa);
  ctx.lineTo(esquinaOeste.x, esquinaOeste.y + grosorLosa);
  ctx.closePath();
  ctx.fillStyle = '#1E1D1B';
  ctx.fill();
  ctx.strokeStyle = CONTORNO_PIXEL;
  ctx.lineWidth = Math.max(1, Math.round(escala));
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(esquinaSur.x, esquinaSur.y);
  ctx.lineTo(esquinaEste.x, esquinaEste.y);
  ctx.lineTo(esquinaEste.x, esquinaEste.y + grosorLosa);
  ctx.lineTo(esquinaSur.x, esquinaSur.y + grosorLosa);
  ctx.closePath();
  ctx.fillStyle = '#161514';
  ctx.fill();
  ctx.strokeStyle = CONTORNO_PIXEL;
  ctx.stroke();

  void mh;
}

export function dibujarMuebleIsometrico(
  ctx: CanvasRenderingContext2D,
  mueble: ElementoMuebleOficina,
  origenX: number,
  origenY: number,
  escala: number,
  tick: number,
  estadoAgenteEstacion?: EstadoAgenteIa,
  seleccionado = false
): void {
  const pos = grillaAPantalla(mueble.gx, mueble.gy, origenX, origenY, escala);
  const px = Math.max(1, Math.round(escala));

  if (seleccionado) {
    dibujarLosetaIsometrica(
      ctx,
      pos.x,
      pos.y,
      escala,
      'rgba(210, 188, 155, 0.25)',
      '#D2BC9B',
      true
    );
  }

  switch (mueble.tipo) {
    case 'escritorio_pc': {
      // Base del escritorio en madera/concreto
      const desk = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.84,
        alturaBasePx: 17,
        colorBase: '#6E5A47',
      });

      // Monitor 16-bit encima
      const monitor = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.38,
        alturaBasePx: 13,
        elevacionPx: 17,
        colorBase: '#272B30',
      });

      // Brillo dinámico de la pantalla según estado del agente
      const colorPantalla =
        estadoAgenteEstacion === 'error'
          ? tick % 16 < 8
            ? '#EF4444'
            : '#7F1D1D'
          : estadoAgenteEstacion === 'trabajando'
            ? '#22C55E'
            : estadoAgenteEstacion === 'pensando'
              ? '#F59E0B'
              : '#38BDF8';

      const wScreen = Math.round(10 * escala);
      const hScreen = Math.round(7 * escala);
      ctx.fillStyle = colorPantalla;
      ctx.fillRect(
        pos.x - Math.round(wScreen / 2),
        monitor.topCenterY + Math.round(2 * escala),
        wScreen,
        hScreen
      );

      // Líneas de código animadas en pantalla
      ctx.fillStyle = '#0B0F12';
      const offsetLinea = Math.floor(tick / 8) % 3;
      ctx.fillRect(
        pos.x - Math.round(wScreen / 2) + px,
        monitor.topCenterY + Math.round((3 + offsetLinea) * escala),
        Math.round(wScreen * 0.65),
        px
      );

      // Mini matera CRUDA en la esquina del escritorio
      ctx.fillStyle = mueble.colorAcento || '#D2BC9B';
      ctx.fillRect(
        pos.x + Math.round(10 * escala),
        desk.topCenterY - Math.round(2 * escala),
        Math.round(4 * escala),
        Math.round(4 * escala)
      );
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(
        pos.x + Math.round(11 * escala),
        desk.topCenterY - Math.round(5 * escala),
        Math.round(2 * escala),
        Math.round(3 * escala)
      );
      break;
    }

    case 'rack_servidor': {
      const rack = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.78,
        alturaBasePx: 44,
        colorBase: '#242C35',
      });
      // LEDs parpadeantes de servidor 16-bit
      for (let fila = 0; fila < 5; fila++) {
        const yLed = rack.topCenterY + Math.round((8 + fila * 7) * escala);
        const encendido = (Math.floor(tick / 10) + fila + mueble.gx) % 3 !== 0;
        ctx.fillStyle = encendido ? (mueble.colorAcento || '#22C55E') : '#1E293B';
        ctx.fillRect(pos.x - Math.round(8 * escala), yLed, Math.round(4 * escala), Math.round(2 * escala));
        ctx.fillStyle = (fila + Math.floor(tick / 14)) % 2 === 0 ? '#38BDF8' : '#334155';
        ctx.fillRect(pos.x + Math.round(3 * escala), yLed, Math.round(5 * escala), Math.round(2 * escala));
      }
      break;
    }

    case 'consola_red': {
      dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.85,
        alturaBasePx: 18,
        colorBase: '#2D3748',
      });
      const consola = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.54,
        alturaBasePx: 10,
        elevacionPx: 18,
        colorBase: '#0F172A',
      });
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(
        pos.x - Math.round(7 * escala),
        consola.topCenterY + Math.round(3 * escala),
        Math.round(14 * escala),
        Math.round(4 * escala)
      );
      break;
    }

    case 'barra_cafe': {
      dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.88,
        alturaBasePx: 22,
        colorBase: '#7C4D32',
      });
      // Máquina Espresso cromada
      const maq = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.44,
        alturaBasePx: 13,
        elevacionPx: 22,
        colorBase: '#CBD5E1',
      });
      // Vapor animado pixel-art
      const faseVapor = (tick % 36) / 36;
      ctx.fillStyle = 'rgba(243, 240, 234, 0.72)';
      const vaporY = maq.topCenterY - Math.round((4 + faseVapor * 10) * escala);
      ctx.fillRect(
        pos.x + Math.round(Math.sin(tick * 0.12) * 3 * escala),
        vaporY,
        Math.round(3 * escala),
        Math.round(3 * escala)
      );
      break;
    }

    case 'dispensador_cafe': {
      dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.56,
        alturaBasePx: 20,
        colorBase: '#475569',
      });
      dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.42,
        alturaBasePx: 14,
        elevacionPx: 20,
        colorBase: '#38BDF8',
      });
      break;
    }

    case 'mesa_cafe': {
      const mesa = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.72,
        alturaBasePx: 14,
        colorBase: '#A47551',
      });
      // Dos tazas de café pixel-art
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(
        pos.x - Math.round(6 * escala),
        mesa.topCenterY - Math.round(2 * escala),
        Math.round(4 * escala),
        Math.round(4 * escala)
      );
      ctx.fillStyle = '#D95D24';
      ctx.fillRect(
        pos.x + Math.round(3 * escala),
        mesa.topCenterY - Math.round(1 * escala),
        Math.round(4 * escala),
        Math.round(4 * escala)
      );
      break;
    }

    case 'sofa_lounge': {
      // Asiento sofá
      dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.9,
        alturaBasePx: 11,
        colorBase: '#8C4A27',
      });
      // Respaldo sofá
      dibujarCajaIsometrica(ctx, pos.x - Math.round(5 * escala), pos.y - Math.round(3 * escala), escala, {
        factorAncho: 0.62,
        alturaBasePx: 10,
        elevacionPx: 10,
        colorBase: '#A35830',
      });
      break;
    }

    case 'mesa_reuniones': {
      const junta = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.92,
        alturaBasePx: 16,
        colorBase: '#5C4332',
      });
      // Planos / dossier CRUDA encima
      ctx.fillStyle = '#E7E2D8';
      ctx.fillRect(
        pos.x - Math.round(7 * escala),
        junta.topCenterY - Math.round(1 * escala),
        Math.round(12 * escala),
        Math.round(5 * escala)
      );
      ctx.fillStyle = '#B6A17E';
      ctx.fillRect(
        pos.x - Math.round(5 * escala),
        junta.topCenterY + Math.round(1 * escala),
        Math.round(6 * escala),
        Math.round(2 * escala)
      );
      break;
    }

    case 'pizarra_reuniones': {
      const piz = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.78,
        alturaBasePx: 36,
        colorBase: '#2A2D32',
      });
      // Gráfico de barras pixelado
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(pos.x - Math.round(6 * escala), piz.topCenterY + Math.round(14 * escala), Math.round(3 * escala), Math.round(8 * escala));
      ctx.fillStyle = '#D2BC9B';
      ctx.fillRect(pos.x - Math.round(1 * escala), piz.topCenterY + Math.round(10 * escala), Math.round(3 * escala), Math.round(12 * escala));
      ctx.fillStyle = '#D95D24';
      ctx.fillRect(pos.x + Math.round(4 * escala), piz.topCenterY + Math.round(7 * escala), Math.round(3 * escala), Math.round(15 * escala));
      break;
    }

    case 'pedestal_cruda':
    case 'matera_cruda':
    default: {
      const esPedestal = mueble.tipo === 'pedestal_cruda';
      if (esPedestal) {
        dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
          factorAncho: 0.62,
          alturaBasePx: 18,
          colorBase: '#2D2C2A',
        });
      }
      const maceta = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.48,
        alturaBasePx: 14,
        elevacionPx: esPedestal ? 18 : 0,
        colorBase: mueble.colorAcento || '#9E9B95',
      });
      // Follaje pixel-art arquitectónico
      const copaY = maceta.topCenterY;
      ctx.fillStyle = '#15803D';
      ctx.fillRect(pos.x - Math.round(7 * escala), copaY - Math.round(9 * escala), Math.round(14 * escala), Math.round(9 * escala));
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(pos.x - Math.round(5 * escala), copaY - Math.round(14 * escala), Math.round(10 * escala), Math.round(7 * escala));
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(pos.x - Math.round(2 * escala), copaY - Math.round(17 * escala), Math.round(5 * escala), Math.round(4 * escala));
      ctx.strokeStyle = CONTORNO_PIXEL;
      ctx.lineWidth = px;
      ctx.strokeRect(pos.x - Math.round(7 * escala), copaY - Math.round(9 * escala), Math.round(14 * escala), Math.round(9 * escala));
      break;
    }
  }
}

export function dibujarAvatar16Bit(
  ctx: CanvasRenderingContext2D,
  agente: AgenteOficinaIa,
  gxInterpolado: number,
  gyInterpolado: number,
  enMovimiento: boolean,
  origenX: number,
  origenY: number,
  escala: number,
  tick: number,
  seleccionado: boolean,
  hover: boolean
): { screenX: number; screenY: number } {
  const pos = grillaAPantalla(gxInterpolado, gyInterpolado, origenX, origenY, escala);
  const centroPiesX = pos.x;
  const centroPiesY = pos.y + Math.round((TILE_ALTO_BASE * escala) / 2);
  const u = Math.max(1, Math.round(2 * escala)); // Unidad de pixel 16-bit

  const metaEstado = ETIQUETAS_ESTADO_AGENTE[agente.estado];

  // Anillo de selección / estado sobre la loseta
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(
    centroPiesX,
    centroPiesY + u,
    Math.round(13 * escala),
    Math.round(6.5 * escala),
    0,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = seleccionado
    ? 'rgba(210, 188, 155, 0.35)'
    : 'rgba(10, 10, 10, 0.42)';
  ctx.fill();
  ctx.lineWidth = Math.max(1, Math.round(1.5 * escala));
  ctx.strokeStyle = seleccionado || hover ? '#F5D08A' : metaEstado.colorHex;
  ctx.stroke();
  ctx.restore();

  // Animación de rebote / caminata / tipeo
  const cicloPaso = enMovimiento ? Math.sin(tick * 0.35) : 0;
  const reboteY = enMovimiento
    ? Math.round(Math.abs(cicloPaso) * 2 * escala)
    : agente.estado === 'trabajando'
      ? (Math.floor(tick / 6) % 2) * Math.round(escala)
      : agente.estado === 'error'
        ? (Math.floor(tick / 4) % 2) * Math.round(1.5 * escala)
        : Math.floor(tick / 28) % 2 === 0
          ? 0
          : Math.round(escala);

  const baseX = centroPiesX;
  const baseY = centroPiesY - reboteY;
  const { pielHex, cabelloHex, camisaHex, pantalonHex, acentoHex, accesorio } = agente.apariencia;

  const rectPixel = (dxUnits: number, dyUnits: number, wUnits: number, hUnits: number, fill: string, borde = true) => {
    const rx = Math.round(baseX + dxUnits * u);
    const ry = Math.round(baseY + dyUnits * u);
    const rw = Math.round(wUnits * u);
    const rh = Math.round(hUnits * u);
    ctx.fillStyle = fill;
    ctx.fillRect(rx, ry, rw, rh);
    if (borde) {
      ctx.strokeStyle = CONTORNO_PIXEL;
      ctx.lineWidth = Math.max(1, Math.round(escala * 0.9));
      ctx.strokeRect(rx, ry, rw, rh);
    }
  };

  // Piernas con paso alternado al caminar
  const offsetPiernaIzq = enMovimiento ? Math.round(cicloPaso * 1.2) : 0;
  const offsetPiernaDer = enMovimiento ? -Math.round(cicloPaso * 1.2) : 0;
  rectPixel(-2.5, -4 + offsetPiernaIzq * 0.4, 2, 4, pantalonHex);
  rectPixel(0.5, -4 + offsetPiernaDer * 0.4, 2, 4, pantalonHex);
  // Zapatos
  rectPixel(-2.5, -1, 2, 1.2, '#18181B');
  rectPixel(0.5, -1, 2, 1.2, '#18181B');

  // Torso / Camisa estilo Habbo
  rectPixel(-3.5, -10, 7, 6, camisaHex);
  // Sombra lateral del torso
  rectPixel(1.5, -9.5, 1.6, 5, ajustarBrilloHex(camisaHex, 0.78), false);

  // Detalle corbata o insignia CRUDA
  if (accesorio === 'corbata') {
    rectPixel(-0.6, -9.5, 1.2, 4, acentoHex, false);
  } else {
    rectPixel(1, -8.8, 1.3, 1.3, acentoHex, false);
  }

  // Brazos animados (tipeando si está trabajando)
  const offsetBrazo =
    agente.estado === 'trabajando' && !enMovimiento
      ? (Math.floor(tick / 5) % 2 === 0 ? -0.8 : 0.4)
      : enMovimiento
        ? cicloPaso * 0.8
        : 0;
  rectPixel(-5, -9.5 + offsetBrazo, 1.6, 4.5, camisaHex);
  rectPixel(3.4, -9.5 - offsetBrazo, 1.6, 4.5, camisaHex);
  // Manos
  rectPixel(-5, -5.3 + offsetBrazo, 1.6, 1.4, pielHex);
  rectPixel(3.4, -5.3 - offsetBrazo, 1.6, 1.4, pielHex);

  // Si está disponible en cafetería, sostiene taza de café 16-bit
  if (agente.estado === 'disponible' && agente.zonaBase === 'cafeteria' && !enMovimiento) {
    rectPixel(4.2, -6.8, 2, 2.2, '#F8FAFC');
    rectPixel(4.5, -8.3 - ((tick % 20) / 20), 0.9, 0.9, 'rgba(255,255,255,0.7)', false);
  }

  // Cabeza cuadrada redondeada estilo Habbo 16-bit
  rectPixel(-3.5, -17, 7, 6.8, pielHex);
  // Sombra mejilla
  rectPixel(2, -16, 1.2, 5.2, ajustarBrilloHex(pielHex, 0.88), false);

  // Ojos (parpadeo natural cada ~110 frames)
  const parpadeando = (tick + baseX) % 115 < 4;
  if (!parpadeando) {
    rectPixel(-2, -14.2, 1.1, 1.4, '#111313', false);
    rectPixel(1, -14.2, 1.1, 1.4, '#111313', false);
  } else {
    rectPixel(-2, -13.5, 1.2, 0.5, '#111313', false);
    rectPixel(1, -13.5, 1.2, 0.5, '#111313', false);
  }

  // Cabello o accesorio superior
  if (accesorio === 'casco') {
    rectPixel(-4, -18.8, 8, 2.6, '#F59E0B');
    rectPixel(-4.4, -16.8, 8.8, 1, '#D97706');
  } else if (accesorio === 'boina') {
    rectPixel(-4, -18.6, 7.8, 2.2, acentoHex);
  } else {
    rectPixel(-3.8, -18.5, 7.6, 2.4, cabelloHex);
    rectPixel(-3.8, -16.5, 1.2, 2.2, cabelloHex, false);
  }

  if (accesorio === 'gafas') {
    rectPixel(-2.6, -14.6, 2.2, 1.8, 'rgba(56, 189, 248, 0.35)');
    rectPixel(0.5, -14.6, 2.2, 1.8, 'rgba(56, 189, 248, 0.35)');
  } else if (accesorio === 'headset') {
    rectPixel(-4.3, -15.2, 1, 2.6, '#1E293B');
    rectPixel(3.3, -15.2, 1, 2.6, acentoHex);
  }

  // Burbujas dinámicas de estado sobre la cabeza (Habbo HUD)
  const cabezaTopY = Math.round(baseY - 20.5 * u);
  dibujarIndicadorEstadoFlotante(
    ctx,
    agente,
    baseX,
    cabezaTopY,
    escala,
    tick,
    seleccionado || hover
  );

  return {
    screenX: baseX,
    screenY: Math.round(baseY - 10 * u),
  };
}

function dibujarIndicadorEstadoFlotante(
  ctx: CanvasRenderingContext2D,
  agente: AgenteOficinaIa,
  x: number,
  yTop: number,
  escala: number,
  tick: number,
  mostrarDetalle: boolean
): void {
  const meta = ETIQUETAS_ESTADO_AGENTE[agente.estado];
  const fontPx = Math.max(9, Math.round(10 * escala));
  ctx.save();
  ctx.font = `600 ${fontPx}px "IBM Plex Mono", monospace`;

  let iconoEstado = '●';
  if (agente.estado === 'trabajando') {
    iconoEstado = Math.floor(tick / 12) % 2 === 0 ? '⚡' : '⌨';
  } else if (agente.estado === 'pensando') {
    const puntos = '.'.repeat((Math.floor(tick / 14) % 3) + 1);
    iconoEstado = `?${puntos}`;
  } else if (agente.estado === 'error') {
    iconoEstado = '!';
  }

  const etiquetaPrincipal = mostrarDetalle
    ? `${agente.nombre} · ${meta.etiqueta.toUpperCase()}`
    : agente.nombre;

  const anchoTexto = ctx.measureText(etiquetaPrincipal).width;
  const padX = Math.round(7 * escala);
  const altoPastilla = Math.round(17 * escala);
  const anchoPastilla = Math.round(anchoTexto + padX * 2 + 12 * escala);
  const rx = Math.round(x - anchoPastilla / 2);
  const ry = Math.round(yTop - altoPastilla - 4 * escala);

  // Fondo pastilla estilo Habbo Chat Bubble
  ctx.fillStyle =
    agente.estado === 'error'
      ? 'rgba(69, 10, 10, 0.94)'
      : mostrarDetalle
        ? 'rgba(20, 19, 18, 0.96)'
        : 'rgba(20, 19, 18, 0.86)';
  ctx.fillRect(rx, ry, anchoPastilla, altoPastilla);

  ctx.lineWidth = Math.max(1, Math.round(1.2 * escala));
  ctx.strokeStyle = mostrarDetalle ? '#F5D08A' : meta.colorHex;
  ctx.strokeRect(rx, ry, anchoPastilla, altoPastilla);

  // Puntero inferior de burbuja pixelada
  ctx.fillStyle = mostrarDetalle ? '#F5D08A' : meta.colorHex;
  ctx.fillRect(
    Math.round(x - 2 * escala),
    ry + altoPastilla,
    Math.round(4 * escala),
    Math.round(3 * escala)
  );

  // Punto/icono de estado
  ctx.fillStyle = meta.colorHex;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(iconoEstado, rx + Math.round(5 * escala), ry + Math.round(altoPastilla / 2));

  // Nombre del agente
  ctx.fillStyle = '#F3F0EA';
  ctx.fillText(
    etiquetaPrincipal,
    rx + Math.round(17 * escala),
    ry + Math.round(altoPastilla / 2)
  );

  // Si está seleccionado o pensando/error/trabajando y en foco, mostrar globo superior con su actividad actual
  if (mostrarDetalle && agente.mensajeEstado) {
    const msgCorto =
      agente.mensajeEstado.length > 44
        ? `${agente.mensajeEstado.slice(0, 42)}…`
        : agente.mensajeEstado;
    ctx.font = `400 ${Math.max(8, Math.round(9 * escala))}px "IBM Plex Mono", monospace`;
    const wMsg = Math.round(ctx.measureText(msgCorto).width + 14 * escala);
    const hMsg = Math.round(15 * escala);
    const mx = Math.round(x - wMsg / 2);
    const my = Math.round(ry - hMsg - 4 * escala);

    ctx.fillStyle = '#F7F3EB';
    ctx.fillRect(mx, my, wMsg, hMsg);
    ctx.strokeStyle = CONTORNO_PIXEL;
    ctx.strokeRect(mx, my, wMsg, hMsg);

    ctx.fillStyle = '#141312';
    ctx.textAlign = 'center';
    ctx.fillText(msgCorto, x, my + Math.round(hMsg / 2));
  }

  ctx.restore();
}

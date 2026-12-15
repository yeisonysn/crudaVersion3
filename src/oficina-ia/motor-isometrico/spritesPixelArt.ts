import {
  DIMENSIONES_GRILLA_OFICINA,
  ETIQUETAS_ESTADO_AGENTE,
  type AgenteOficinaIa,
  type ElementoMuebleOficina,
  type EspecialidadEstacionVisual,
  type EstadoAgenteIa,
  type ZonaOficinaId,
} from '../../../compartido/oficinaIa';
import {
  TILE_ALTO_BASE,
  TILE_ANCHO_BASE,
  grillaAPantalla,
  obtenerSubzonaVisualSuelo,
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
  resaltada = false,
  bordeAcento?: string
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
  ctx.strokeStyle = resaltada ? '#F5D08A' : bordeAcento || colorBorde;
  ctx.stroke();

  if (resaltada) {
    ctx.fillStyle = 'rgba(245, 208, 138, 0.22)';
    ctx.fill();
  }
}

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

  const centroLosetaY = cyBaseTop + Math.round((TILE_ALTO_BASE * escala) / 2) - elev;
  const topY = centroLosetaY - mh - h;
  const rightX = cx + mw;
  const leftX = cx - mw;
  const midY = centroLosetaY - h;
  const bottomTopFaceY = centroLosetaY + mh - h;

  const colTop = ajustarBrilloHex(opciones.colorBase, 1.16);
  const colLeft = ajustarBrilloHex(opciones.colorBase, 0.86);
  const colRight = ajustarBrilloHex(opciones.colorBase, 0.68);
  const trazo =
    opciones.bordeOscuro !== false ? CONTORNO_PIXEL : ajustarBrilloHex(opciones.colorBase, 0.5);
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
  const altoPared = Math.round(66 * escala);
  const altoZocalo = Math.round(16 * escala);
  const grosorLosa = Math.round(12 * escala);

  const esquinaNorte = grillaAPantalla(0, 0, origenX, origenY, escala);
  const esquinaOeste = grillaAPantalla(0, filas, origenX, origenY, escala);
  const esquinaEste = grillaAPantalla(cols, 0, origenX, origenY, escala);
  const esquinaSur = grillaAPantalla(cols, filas, origenX, origenY, escala);

  // 1. Pared izquierda (Sala de reuniones + Estudio Marketing + Cafetería)
  ctx.beginPath();
  ctx.moveTo(esquinaNorte.x, esquinaNorte.y - altoPared);
  ctx.lineTo(esquinaNorte.x, esquinaNorte.y);
  ctx.lineTo(esquinaOeste.x, esquinaOeste.y);
  ctx.lineTo(esquinaOeste.x, esquinaOeste.y - altoPared);
  ctx.closePath();
  ctx.fillStyle = '#2B2724';
  ctx.fill();
  ctx.lineWidth = Math.max(1, Math.round(1.5 * escala));
  ctx.strokeStyle = CONTORNO_PIXEL;
  ctx.stroke();

  // Zócalo arquitectónico inferior en pared izquierda
  ctx.beginPath();
  ctx.moveTo(esquinaNorte.x, esquinaNorte.y - altoZocalo);
  ctx.lineTo(esquinaNorte.x, esquinaNorte.y);
  ctx.lineTo(esquinaOeste.x, esquinaOeste.y);
  ctx.lineTo(esquinaOeste.x, esquinaOeste.y - altoZocalo);
  ctx.closePath();
  ctx.fillStyle = '#1E1B18';
  ctx.fill();

  // 2. Pared derecha (Orquestador central + Ingeniería + Servidores)
  ctx.beginPath();
  ctx.moveTo(esquinaNorte.x, esquinaNorte.y - altoPared);
  ctx.lineTo(esquinaEste.x, esquinaEste.y - altoPared);
  ctx.lineTo(esquinaEste.x, esquinaEste.y);
  ctx.lineTo(esquinaNorte.x, esquinaNorte.y);
  ctx.closePath();
  ctx.fillStyle = '#22211F';
  ctx.fill();
  ctx.strokeStyle = CONTORNO_PIXEL;
  ctx.stroke();

  // Zócalo arquitectónico inferior en pared derecha
  ctx.beginPath();
  ctx.moveTo(esquinaNorte.x, esquinaNorte.y - altoZocalo);
  ctx.lineTo(esquinaEste.x, esquinaEste.y - altoZocalo);
  ctx.lineTo(esquinaEste.x, esquinaEste.y);
  ctx.lineTo(esquinaNorte.x, esquinaNorte.y);
  ctx.closePath();
  ctx.fillStyle = '#181715';
  ctx.fill();

  // Moldura superior dorada estilo Habbo VIP
  ctx.strokeStyle = '#C5AF8B';
  ctx.lineWidth = Math.max(2, Math.round(2.5 * escala));
  ctx.beginPath();
  ctx.moveTo(esquinaOeste.x, esquinaOeste.y - altoPared);
  ctx.lineTo(esquinaNorte.x, esquinaNorte.y - altoPared);
  ctx.lineTo(esquinaEste.x, esquinaEste.y - altoPared);
  ctx.stroke();

  // Ventanal panorámico nocturno de Bogotá con silueta de cerros y edificios 16-bit
  const vIni = grillaAPantalla(0, 3.6, origenX, origenY, escala);
  const vFin = grillaAPantalla(0, 7.6, origenX, origenY, escala);
  const vTop = Math.round(50 * escala);
  const vBot = Math.round(20 * escala);
  ctx.beginPath();
  ctx.moveTo(vIni.x, vIni.y - vTop);
  ctx.lineTo(vFin.x, vFin.y - vTop);
  ctx.lineTo(vFin.x, vFin.y - vBot);
  ctx.lineTo(vIni.x, vIni.y - vBot);
  ctx.closePath();
  ctx.fillStyle = '#0D1829';
  ctx.fill();
  ctx.lineWidth = Math.max(1, Math.round(1.6 * escala));
  ctx.strokeStyle = '#B6A17E';
  ctx.stroke();

  // Estrellas y edificios pixelados en el ventanal
  const sPx = Math.max(2, Math.round(2 * escala));
  const parpadeo = Math.floor(tick / 20) % 2 === 0;
  ctx.fillStyle = parpadeo ? '#FDE68A' : '#BAE6FD';
  ctx.fillRect(Math.round((vIni.x + vFin.x) * 0.52), Math.round((vIni.y + vFin.y) * 0.5 - 38 * escala), sPx, sPx);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(Math.round(vIni.x - 16 * escala), Math.round(vIni.y - 30 * escala), sPx, sPx);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(Math.round(vFin.x + 14 * escala), Math.round(vFin.y - 26 * escala), sPx * 2, sPx);

  // Letrero pixel-art "CAFÉ HUILA" sobre la barra de cafetería en pared izquierda
  const cafeSignPos = grillaAPantalla(0, 9.5, origenX, origenY, escala);
  ctx.save();
  ctx.translate(cafeSignPos.x, cafeSignPos.y - Math.round(40 * escala));
  ctx.transform(1, -0.5, 0, 1, 0, 0);
  const cw = Math.round(56 * escala);
  const ch = Math.round(15 * escala);
  ctx.fillStyle = '#191310';
  ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
  ctx.strokeStyle = '#D95D24';
  ctx.lineWidth = Math.max(1, Math.round(escala));
  ctx.strokeRect(-cw / 2, -ch / 2, cw, ch);
  ctx.fillStyle = '#FDBA74';
  ctx.font = `bold ${Math.max(7, Math.round(8 * escala))}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☕ CAFÉ', 0, 0);
  ctx.restore();

  // Placa arquitectónica central "CRUDA · CENTRAL HQ" detrás de la oficina del Orquestador
  const placaPos = grillaAPantalla(6, 0, origenX, origenY, escala);
  const pAncho = Math.round(102 * escala);
  const pAlto = Math.round(21 * escala);
  ctx.save();
  ctx.translate(placaPos.x, placaPos.y - Math.round(41 * escala));
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  ctx.fillStyle = '#131211';
  ctx.fillRect(-pAncho / 2, -pAlto / 2, pAncho, pAlto);
  ctx.strokeStyle = '#D2BC9B';
  ctx.lineWidth = Math.max(1, Math.round(1.3 * escala));
  ctx.strokeRect(-pAncho / 2, -pAlto / 2, pAncho, pAlto);
  ctx.fillStyle = '#D2BC9B';
  ctx.font = `bold ${Math.max(8, Math.round(9 * escala))}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CRUDA · COMMAND HQ', 0, 0);
  ctx.restore();

  // Panel de conductos luminosos en pared derecha sobre Servidores
  const srvWallPos = grillaAPantalla(11.5, 0, origenX, origenY, escala);
  ctx.save();
  ctx.translate(srvWallPos.x, srvWallPos.y - Math.round(36 * escala));
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-Math.round(36 * escala), -Math.round(9 * escala), Math.round(72 * escala), Math.round(18 * escala));
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = Math.max(1, Math.round(escala));
  ctx.strokeRect(-Math.round(36 * escala), -Math.round(9 * escala), Math.round(72 * escala), Math.round(18 * escala));
  ctx.fillStyle = Math.floor(tick / 15) % 2 === 0 ? '#22C55E' : '#38BDF8';
  ctx.font = `bold ${Math.max(7, Math.round(7.5 * escala))}px "IBM Plex Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NOC // CLOUD', 0, 0);
  ctx.restore();

  // 3. Losetas del piso isométrico con identidad visual para cada micro-espacio
  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < filas; gy++) {
      const pos = grillaAPantalla(gx, gy, origenX, origenY, escala);
      const zona = obtenerZonaPorCelda(gx, gy);
      const subzona = obtenerSubzonaVisualSuelo(gx, gy);
      const esPar = (gx + gy) % 2 === 0;

      let relleno = esPar ? '#32302D' : '#2C2A27';
      let borde = '#22201E';
      let bordeAcento: string | undefined;

      switch (subzona) {
        case 'sala_reuniones':
          relleno = esPar ? '#4C3829' : '#402F22';
          borde = '#2B1F16';
          break;
        case 'cafeteria':
          relleno = esPar ? '#6E4733' : '#3B302A';
          borde = '#271F1B';
          break;
        case 'servidores':
          relleno = esPar ? '#182430' : '#131D27';
          borde = '#0D151D';
          if (gx === 11) {
            bordeAcento = 'rgba(56, 189, 248, 0.32)';
          }
          break;
        case 'podio_orquestador':
          // Alfombra / podio ejecutivo travertino y nogal con filete dorado
          relleno = esPar ? '#534535' : '#483B2D';
          borde = '#362B20';
          if (gx === 5 || gx === 7 || gy === 1 || gy === 3) {
            bordeAcento = 'rgba(210, 188, 155, 0.45)';
          }
          break;
        case 'estudio_marketing':
          // Piso galería creativa cálido
          relleno = esPar ? '#46383B' : '#3C3033';
          borde = '#2D2326';
          bordeAcento = 'rgba(236, 72, 153, 0.20)';
          break;
        case 'hub_comercial':
          // Alfombra terracota comercial
          relleno = esPar ? '#4B352B' : '#402D25';
          borde = '#2F211B';
          bordeAcento = 'rgba(217, 93, 36, 0.24)';
          break;
        case 'zona_ingenieria':
          // Tapete ESD oscuro de código y QA
          relleno = esPar ? '#1F262B' : '#1A2025';
          borde = '#13181C';
          bordeAcento = gx >= 9 ? 'rgba(34, 197, 94, 0.22)' : 'rgba(168, 85, 247, 0.20)';
          break;
        case 'lab_investigacion':
          // Loseta técnica mineral I+D
          relleno = esPar ? '#2A3338' : '#242C31';
          borde = '#1A2125';
          bordeAcento = 'rgba(56, 189, 248, 0.22)';
          break;
        case 'pasillo_central':
          relleno = esPar ? '#3C3833' : '#37332E';
          borde = '#292622';
          break;
        default:
          break;
      }

      if (zonaFiltro !== 'todas' && zona !== zonaFiltro) {
        relleno = ajustarBrilloHex('#1A1918', esPar ? 1.05 : 0.95);
        bordeAcento = undefined;
      }

      const esHover = celdaHover !== null && celdaHover.gx === gx && celdaHover.gy === gy;
      dibujarLosetaIsometrica(ctx, pos.x, pos.y, escala, relleno, borde, esHover, bordeAcento);
    }
  }

  // Cable de datos luminoso en el suelo entre el Dev Rig (10,4) y el Cuarto de Servidores (11,4)
  if (zonaFiltro === 'todas' || zonaFiltro === 'escritorios' || zonaFiltro === 'servidores') {
    const pDev = grillaAPantalla(10, 4, origenX, origenY, escala);
    const pSrv = grillaAPantalla(12, 4, origenX, origenY, escala);
    const offsetMid = Math.round((TILE_ALTO_BASE * escala) / 2);
    ctx.save();
    ctx.strokeStyle = Math.floor(tick / 10) % 2 === 0 ? 'rgba(34, 197, 94, 0.55)' : 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = Math.max(1, Math.round(1.6 * escala));
    ctx.setLineDash([Math.max(2, Math.round(3 * escala)), Math.max(2, Math.round(3 * escala))]);
    ctx.beginPath();
    ctx.moveTo(pDev.x, pDev.y + offsetMid);
    ctx.lineTo(pSrv.x, pSrv.y + offsetMid);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Borde frontal de losa arquitectónica flotante estilo Habbo Hotel
  ctx.beginPath();
  ctx.moveTo(esquinaOeste.x, esquinaOeste.y);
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
  ctx.fillStyle = '#151413';
  ctx.fill();
  ctx.strokeStyle = CONTORNO_PIXEL;
  ctx.stroke();
}

function dibujarEstacionEspecializada(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  especialidad: EspecialidadEstacionVisual,
  escala: number,
  tick: number,
  estadoAgente?: EstadoAgenteIa
): void {
  const px = Math.max(1, Math.round(escala));
  const enError = estadoAgente === 'error';
  const trabajando = estadoAgente === 'trabajando';

  switch (especialidad) {
    // 1. OFICINA CENTRAL DEL ORQUESTADOR: Escritorio presidencial + puente panorámico 3 pantallas + lámpara de latón + escultura dorada
    case 'orquestador': {
      // Pulso dorado de mando bajo el escritorio cuando coordina
      if (trabajando) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(
          pos.x,
          pos.y + Math.round(16 * escala),
          Math.round((24 + Math.sin(tick * 0.1) * 3) * escala),
          Math.round((12 + Math.sin(tick * 0.1) * 1.5) * escala),
          0,
          0,
          Math.PI * 2
        );
        ctx.strokeStyle = 'rgba(210, 188, 155, 0.48)';
        ctx.lineWidth = Math.max(1, Math.round(1.4 * escala));
        ctx.stroke();
        ctx.restore();
      }

      // Pedestal ejecutivo nogal oscuro con moldura travertino/latón
      dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.96,
        alturaBasePx: 16,
        colorBase: '#4E3B2B',
      });
      const topeExec = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.98,
        alturaBasePx: 3,
        elevacionPx: 16,
        colorBase: '#B6A17E',
      });

      // Consola panorámica central + 2 pantallas laterales inclinadas
      const monCentral = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.48,
        alturaBasePx: 13,
        elevacionPx: 19,
        colorBase: '#1F2328',
      });
      // Pantallas laterales
      dibujarCajaIsometrica(ctx, pos.x - Math.round(12 * escala), pos.y + Math.round(2 * escala), escala, {
        factorAncho: 0.24,
        alturaBasePx: 10,
        elevacionPx: 19,
        colorBase: '#272C33',
      });
      dibujarCajaIsometrica(ctx, pos.x + Math.round(12 * escala), pos.y + Math.round(2 * escala), escala, {
        factorAncho: 0.24,
        alturaBasePx: 10,
        elevacionPx: 19,
        colorBase: '#272C33',
      });

      // Radar de supervisión del equipo en pantalla central
      const wMain = Math.round(14 * escala);
      const hMain = Math.round(8 * escala);
      ctx.fillStyle = enError ? '#991B1B' : '#101A17';
      ctx.fillRect(pos.x - Math.round(wMain / 2), monCentral.topCenterY + Math.round(2 * escala), wMain, hMain);
      // Nodos de agentes parpadeando en el radar
      const coloresNodos = ['#22C55E', '#D95D24', '#38BDF8', '#EC4899', '#A855F7'];
      coloresNodos.forEach((col, i) => {
        const activoNodo = (Math.floor(tick / 9) + i) % 5 !== 0;
        ctx.fillStyle = enError ? '#EF4444' : activoNodo ? col : '#334155';
        ctx.fillRect(
          pos.x - Math.round(5 * escala) + i * Math.round(2.4 * escala),
          monCentral.topCenterY + Math.round((4 + (i % 2) * 2) * escala),
          Math.max(1, Math.round(1.6 * escala)),
          Math.max(1, Math.round(1.6 * escala))
        );
      });

      // Pantallas laterales iluminadas
      ctx.fillStyle = '#D2BC9B';
      ctx.fillRect(pos.x - Math.round(14 * escala), monCentral.topCenterY + Math.round(5 * escala), Math.round(4 * escala), Math.round(4 * escala));
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(pos.x + Math.round(10 * escala), monCentral.topCenterY + Math.round(5 * escala), Math.round(4 * escala), Math.round(4 * escala));

      // Lámpara ejecutiva de latón con halo cálido
      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(pos.x - Math.round(17 * escala), topeExec.topCenterY - Math.round(6 * escala), Math.round(2 * escala), Math.round(6 * escala));
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(pos.x - Math.round(19 * escala), topeExec.topCenterY - Math.round(8 * escala), Math.round(6 * escala), Math.round(2.5 * escala));

      // Mini escultura Monolito CRUDA en esquina derecha
      ctx.fillStyle = '#E5D3B3';
      ctx.fillRect(pos.x + Math.round(14 * escala), topeExec.topCenterY - Math.round(5 * escala), Math.round(4 * escala), Math.round(5 * escala));
      break;
    }

    // 2. DEV RIG DEL PROGRAMADOR: Escritorio negro carbono + tira LED verde + monitor ultrawide + monitor vertical de código + torre RGB + patito de goma
    case 'programador': {
      // Base carbono oscuro
      const deskDev = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.9,
        alturaBasePx: 16,
        colorBase: '#1E232B',
      });
      // Tira LED neón esmeralda bajo el borde del escritorio
      ctx.fillStyle = enError ? '#EF4444' : '#22C55E';
      ctx.fillRect(
        pos.x - Math.round(14 * escala),
        deskDev.topCenterY + Math.round(10 * escala),
        Math.round(28 * escala),
        Math.max(1, Math.round(1.5 * escala))
      );

      // Monitor principal IDE Ultrawide
      const monIde = dibujarCajaIsometrica(ctx, pos.x - Math.round(4 * escala), pos.y, escala, {
        factorAncho: 0.44,
        alturaBasePx: 13,
        elevacionPx: 16,
        colorBase: '#11161D',
      });
      const wIde = Math.round(13 * escala);
      const hIde = Math.round(8 * escala);
      const xIde = pos.x - Math.round(4 * escala) - Math.round(wIde / 2);
      const yIde = monIde.topCenterY + Math.round(2 * escala);
      ctx.fillStyle = enError ? '#450A0A' : '#090F15';
      ctx.fillRect(xIde, yIde, wIde, hIde);

      // Líneas de código con resaltado de sintaxis haciendo scroll
      const desplazamiento = Math.floor(tick / 6);
      const paletaCodigo = ['#4ADE80', '#38BDF8', '#C084FC', '#FACC15'];
      for (let ln = 0; ln < 4; ln++) {
        const largo = ((ln * 3 + desplazamiento) % 5) + 4;
        ctx.fillStyle = enError ? '#F87171' : paletaCodigo[(ln + desplazamiento) % paletaCodigo.length];
        ctx.fillRect(
          xIde + px,
          yIde + Math.round((1.2 + ln * 1.7) * escala),
          Math.round(largo * 1.3 * escala),
          px
        );
      }

      // Segundo monitor VERTICAL (Portrait) a la derecha con terminal / logs
      const monVert = dibujarCajaIsometrica(
        ctx,
        pos.x + Math.round(9 * escala),
        pos.y + Math.round(2 * escala),
        escala,
        {
          factorAncho: 0.24,
          alturaBasePx: 18,
          elevacionPx: 16,
          colorBase: '#161B22',
        }
      );
      const wVert = Math.round(6 * escala);
      const hVert = Math.round(13 * escala);
      ctx.fillStyle = '#071318';
      ctx.fillRect(
        pos.x + Math.round(6 * escala),
        monVert.topCenterY + Math.round(2 * escala),
        wVert,
        hVert
      );
      for (let v = 0; v < 5; v++) {
        ctx.fillStyle = (v + desplazamiento) % 2 === 0 ? '#22C55E' : '#2DD4BF';
        ctx.fillRect(
          pos.x + Math.round(7 * escala),
          monVert.topCenterY + Math.round((3 + v * 2.2) * escala),
          Math.round((2.5 + (v % 2) * 1.5) * escala),
          px
        );
      }

      // Torre PC con ventilador RGB giratorio en extremo izquierdo
      const torre = dibujarCajaIsometrica(
        ctx,
        pos.x - Math.round(14 * escala),
        pos.y + Math.round(1 * escala),
        escala,
        {
          factorAncho: 0.24,
          alturaBasePx: 12,
          elevacionPx: 16,
          colorBase: '#28303D',
        }
      );
      const coloresRgb = ['#22C55E', '#38BDF8', '#A855F7', '#10B981'];
      ctx.fillStyle = coloresRgb[Math.floor(tick / 5) % coloresRgb.length];
      ctx.fillRect(
        pos.x - Math.round(15 * escala),
        torre.topCenterY + Math.round(4 * escala),
        Math.round(3 * escala),
        Math.round(3 * escala)
      );

      // Teclado mecánico retroiluminado
      ctx.fillStyle = trabajando && tick % 6 < 3 ? '#4ADE80' : '#1E293B';
      ctx.fillRect(
        pos.x - Math.round(7 * escala),
        deskDev.topCenterY + Math.round(3 * escala),
        Math.round(8 * escala),
        Math.round(2.5 * escala)
      );

      // Patito de goma amarillo 16-bit de debugging sobre el escritorio
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(
        pos.x + Math.round(2 * escala),
        deskDev.topCenterY + Math.round(2 * escala),
        Math.round(3.5 * escala),
        Math.round(3 * escala)
      );
      ctx.fillStyle = '#F97316';
      ctx.fillRect(
        pos.x + Math.round(5 * escala),
        deskDev.topCenterY + Math.round(2.8 * escala),
        Math.round(1.5 * escala),
        Math.round(1.2 * escala)
      );
      break;
    }

    // 3. ESTUDIO DE MARKETING & DISEÑO: Mesa abedul claro + pantalla de campañas rotativas + tableta gráfica + paletas de color + aro de luz
    case 'marketing': {
      const deskMkt = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.88,
        alturaBasePx: 16,
        colorBase: '#BFA382',
      });

      // Pantalla creativa iMac / Display calibrado de campañas
      const monDesign = dibujarCajaIsometrica(ctx, pos.x - Math.round(2 * escala), pos.y, escala, {
        factorAncho: 0.46,
        alturaBasePx: 14,
        elevacionPx: 16,
        colorBase: '#E2E8F0',
      });
      const wMkt = Math.round(13 * escala);
      const hMkt = Math.round(9 * escala);
      const xMkt = pos.x - Math.round(2 * escala) - Math.round(wMkt / 2);
      const yMkt = monDesign.topCenterY + Math.round(2 * escala);

      // Carrusel animado de campañas y diseños en pantalla (cambia cada ~45 frames)
      const slide = Math.floor(tick / 45) % 3;
      const fondosCampana = ['#FDF2F8', '#FFF7ED', '#F5F3FF'];
      const acentosCampana = ['#EC4899', '#D95D24', '#8B5CF6'];
      ctx.fillStyle = enError ? '#FEE2E2' : fondosCampana[slide];
      ctx.fillRect(xMkt, yMkt, wMkt, hMkt);
      // Mockup visual de Reel / Poster de matera
      ctx.fillStyle = acentosCampana[slide];
      ctx.fillRect(xMkt + px, yMkt + px, Math.round(5 * escala), hMkt - px * 2);
      ctx.fillStyle = '#1E1B18';
      ctx.fillRect(xMkt + Math.round(7 * escala), yMkt + Math.round(2 * escala), Math.round(4.5 * escala), Math.round(2 * escala));
      ctx.fillStyle = '#B6A17E';
      ctx.fillRect(xMkt + Math.round(7 * escala), yMkt + Math.round(5 * escala), Math.round(3.5 * escala), Math.round(2 * escala));

      // Tableta gráfica digital inclinada sobre la mesa + lápiz óptico
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(
        pos.x - Math.round(5 * escala),
        deskMkt.topCenterY + Math.round(2.5 * escala),
        Math.round(7 * escala),
        Math.round(4 * escala)
      );
      ctx.fillStyle = '#F472B6';
      ctx.fillRect(
        pos.x - Math.round(4 * escala),
        deskMkt.topCenterY + Math.round(3.2 * escala),
        Math.round(5 * escala),
        Math.round(2.4 * escala)
      );

      // Muestrario Pantone / tarjetas de color en esquina izquierda
      const muestrasMkt = ['#EC4899', '#D95D24', '#D2BC9B'];
      muestrasMkt.forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.fillRect(
          pos.x - Math.round((13 - idx * 2.2) * escala),
          deskMkt.topCenterY + Math.round(1.5 * escala),
          Math.round(2 * escala),
          Math.round(3.5 * escala)
        );
      });

      // Aro de luz (Studio Ring Light) en trípode al costado derecho
      const ringX = pos.x + Math.round(15 * escala);
      const ringY = deskMkt.topCenterY - Math.round(11 * escala);
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(ringX - px, ringY + Math.round(4 * escala), Math.round(2 * escala), Math.round(15 * escala));
      ctx.beginPath();
      ctx.arc(ringX, ringY, Math.round(4.5 * escala), 0, Math.PI * 2);
      ctx.strokeStyle = Math.floor(tick / 16) % 2 === 0 ? '#FDF4FF' : '#F9A8D4';
      ctx.lineWidth = Math.max(1.5, Math.round(2 * escala));
      ctx.stroke();
      break;
    }

    // 4. LABORATORIO DEL INVESTIGADOR: Banco acero/concreto + pilas de documentos + 4 muestras minerales UHPC + escáner/microscopio láser STL
    case 'investigador': {
      const bench = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.92,
        alturaBasePx: 17,
        colorBase: '#5B626A',
      });

      // Pila de documentos de investigación y plano desplegado a la izquierda
      ctx.fillStyle = '#F5F0E6';
      ctx.fillRect(
        pos.x - Math.round(14 * escala),
        bench.topCenterY - Math.round(1 * escala),
        Math.round(7 * escala),
        Math.round(5 * escala)
      );
      ctx.strokeStyle = CONTORNO_PIXEL;
      ctx.lineWidth = px;
      ctx.strokeRect(
        pos.x - Math.round(14 * escala),
        bench.topCenterY - Math.round(1 * escala),
        Math.round(7 * escala),
        Math.round(5 * escala)
      );
      // Texto/diagrama azul sobre el plano abierto
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(
        pos.x - Math.round(13 * escala),
        bench.topCenterY + Math.round(0.5 * escala),
        Math.round(5 * escala),
        Math.round(2 * escala)
      );

      // Bandeja con las 4 muestras cúbicas reales de concreto mineral CRUDA
      const tonosCruda = ['#9E9B95', '#32312F', '#B85D3B', '#D2BC9B'];
      tonosCruda.forEach((tono, idx) => {
        ctx.fillStyle = tono;
        const mx = pos.x - Math.round((4 - idx * 3.2) * escala);
        const my = bench.topCenterY + Math.round(2.5 * escala);
        ctx.fillRect(mx, my, Math.round(2.6 * escala), Math.round(2.6 * escala));
        ctx.strokeStyle = CONTORNO_PIXEL;
        ctx.strokeRect(mx, my, Math.round(2.6 * escala), Math.round(2.6 * escala));
      });

      // Monitor técnico de curvas granulométricas / STL
      const monLab = dibujarCajaIsometrica(ctx, pos.x - Math.round(2 * escala), pos.y, escala, {
        factorAncho: 0.34,
        alturaBasePx: 11,
        elevacionPx: 17,
        colorBase: '#1E293B',
      });
      ctx.fillStyle = '#082F49';
      ctx.fillRect(
        pos.x - Math.round(6.5 * escala),
        monLab.topCenterY + Math.round(2 * escala),
        Math.round(9 * escala),
        Math.round(6 * escala)
      );
      // Wireframe 3D cian girando en el monitor
      const wPulse = Math.round((3 + Math.abs(Math.sin(tick * 0.08)) * 3) * escala);
      ctx.strokeStyle = '#38BDF8';
      ctx.strokeRect(
        pos.x - Math.round(2 * escala) - Math.round(wPulse / 2),
        monLab.topCenterY + Math.round(3.2 * escala),
        wPulse,
        Math.round(3.6 * escala)
      );

      // Microscopio / Escáner Láser 3D a la derecha con haz láser cian animado
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(
        pos.x + Math.round(10 * escala),
        bench.topCenterY - Math.round(9 * escala),
        Math.round(2.5 * escala),
        Math.round(10 * escala)
      );
      ctx.fillStyle = '#334155';
      ctx.fillRect(
        pos.x + Math.round(7.5 * escala),
        bench.topCenterY - Math.round(9 * escala),
        Math.round(5 * escala),
        Math.round(2.5 * escala)
      );
      // Haz láser escaneando muestra de concreto
      const laserActivo = Math.floor(tick / 8) % 2 === 0;
      if (laserActivo) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
        const sweep = Math.round(Math.sin(tick * 0.2) * 1.5 * escala);
        ctx.fillRect(
          pos.x + Math.round(8.5 * escala) + sweep,
          bench.topCenterY - Math.round(6.5 * escala),
          px,
          Math.round(7 * escala)
        );
      }
      break;
    }

    // 5. HUB COMERCIAL: Escritorio terracota/nogal + pantalla CRM Kanban + alerta WhatsApp + impresora sacando cotización COP + teléfono
    case 'comercial': {
      const deskSales = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.9,
        alturaBasePx: 16,
        colorBase: '#7D4E33',
      });
      // Franja frontal terracota CRUDA
      ctx.fillStyle = '#D95D24';
      ctx.fillRect(
        pos.x - Math.round(12 * escala),
        deskSales.topCenterY + Math.round(9 * escala),
        Math.round(24 * escala),
        Math.round(2 * escala)
      );

      // Pantalla ancha CRM Kanban (3 columnas con tarjetas animadas)
      const monCrm = dibujarCajaIsometrica(ctx, pos.x - Math.round(2 * escala), pos.y, escala, {
        factorAncho: 0.46,
        alturaBasePx: 13,
        elevacionPx: 16,
        colorBase: '#1F2421',
      });
      const wCrm = Math.round(13 * escala);
      const hCrm = Math.round(8 * escala);
      const xCrm = pos.x - Math.round(2 * escala) - Math.round(wCrm / 2);
      const yCrm = monCrm.topCenterY + Math.round(2 * escala);

      ctx.fillStyle = '#131716';
      ctx.fillRect(xCrm, yCrm, wCrm, hCrm);

      // 3 columnas del embudo CRM
      const colKanban = ['#F59E0B', '#D95D24', '#22C55E'];
      const etapaActiva = Math.floor(tick / 24) % 3;
      colKanban.forEach((c, idx) => {
        const kx = xCrm + px + idx * Math.round(4 * escala);
        ctx.fillStyle = '#262B28';
        ctx.fillRect(kx, yCrm + px, Math.round(3.2 * escala), hCrm - px * 2);
        ctx.fillStyle = c;
        const kyOffset = etapaActiva === idx ? Math.round(2.5 * escala) : Math.round(1.2 * escala);
        ctx.fillRect(kx + Math.round(0.4 * escala), yCrm + kyOffset, Math.round(2.4 * escala), Math.round(2 * escala));
      });

      // Badge verde WhatsApp parpadeando en esquina del monitor
      if (Math.floor(tick / 14) % 2 === 0) {
        ctx.fillStyle = '#25D366';
        ctx.fillRect(
          xCrm + wCrm - Math.round(3 * escala),
          yCrm - Math.round(1.5 * escala),
          Math.round(3.2 * escala),
          Math.round(3.2 * escala)
        );
      }

      // Impresora de cotizaciones alimentando hoja blanca animada a la derecha
      dibujarCajaIsometrica(ctx, pos.x + Math.round(11 * escala), pos.y + Math.round(2 * escala), escala, {
        factorAncho: 0.24,
        alturaBasePx: 6,
        elevacionPx: 16,
        colorBase: '#CBD5E1',
      });
      const avanceHoja = Math.round(((tick % 48) / 48) * 4.5 * escala);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(
        pos.x + Math.round(9.5 * escala),
        deskSales.topCenterY - Math.round(6 * escala) - avanceHoja,
        Math.round(4 * escala),
        Math.round((3 + (tick % 48) / 18) * escala)
      );
      ctx.fillStyle = '#D95D24';
      ctx.fillRect(
        pos.x + Math.round(10 * escala),
        deskSales.topCenterY - Math.round(5.5 * escala) - avanceHoja,
        Math.round(3 * escala),
        px
      );

      // Teléfono comercial VoIP a la izquierda con LED de línea activa
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(
        pos.x - Math.round(13 * escala),
        deskSales.topCenterY + Math.round(1 * escala),
        Math.round(4.5 * escala),
        Math.round(3.5 * escala)
      );
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(
        pos.x - Math.round(12.2 * escala),
        deskSales.topCenterY + Math.round(1.6 * escala),
        px,
        px
      );
      break;
    }

    // 6. CONSOLA QA & AUDITORÍA (REVISOR): Mesa pizarra/violeta + doble pantalla escudo/checklist + carpetas de auditoría + sello
    case 'revisor': {
      const deskQa = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.88,
        alturaBasePx: 16,
        colorBase: '#332C42',
      });

      const monQa = dibujarCajaIsometrica(ctx, pos.x - Math.round(2 * escala), pos.y, escala, {
        factorAncho: 0.42,
        alturaBasePx: 13,
        elevacionPx: 16,
        colorBase: '#1E1B2E',
      });

      // Pantalla con barra de escaneo AppSec / check verde
      const xQa = pos.x - Math.round(8 * escala);
      const yQa = monQa.topCenterY + Math.round(2 * escala);
      ctx.fillStyle = '#110E1B';
      ctx.fillRect(xQa, yQa, Math.round(12 * escala), Math.round(7.5 * escala));
      const scanY = (Math.floor(tick / 5) % 6) * escala;
      ctx.fillStyle = enError ? '#EF4444' : '#A855F7';
      ctx.fillRect(xQa + px, yQa + Math.round(scanY), Math.round(10 * escala), px);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(xQa + Math.round(4.5 * escala), yQa + Math.round(2.5 * escala), Math.round(3 * escala), Math.round(3 * escala));

      // Pila de carpetas de auditoría con separadores carmesí y oro
      ctx.fillStyle = '#E7E5E4';
      ctx.fillRect(pos.x + Math.round(8 * escala), deskQa.topCenterY, Math.round(5.5 * escala), Math.round(4 * escala));
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(pos.x + Math.round(8 * escala), deskQa.topCenterY, Math.round(5.5 * escala), Math.round(1.3 * escala));
      // Sello de lacre/control de calidad a la izquierda
      ctx.fillStyle = '#C084FC';
      ctx.fillRect(pos.x - Math.round(12 * escala), deskQa.topCenterY + Math.round(1.5 * escala), Math.round(3 * escala), Math.round(3.5 * escala));
      break;
    }

    // 7. BANCO TÉCNICO DE OPERACIONES, TALLER UHPC & LOGÍSTICA: Huacal de madera + escáner de stock + plano de lote
    case 'operaciones': {
      const deskOps = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.9,
        alturaBasePx: 16,
        colorBase: '#5C5040',
      });

      // Mini huacal de madera CRUDA sobre el banco
      dibujarCajaIsometrica(ctx, pos.x + Math.round(9 * escala), pos.y + Math.round(1 * escala), escala, {
        factorAncho: 0.28,
        alturaBasePx: 7,
        elevacionPx: 16,
        colorBase: '#C69C6D',
      });

      // Terminal de inventario / despachos
      const monOps = dibujarCajaIsometrica(ctx, pos.x - Math.round(3 * escala), pos.y, escala, {
        factorAncho: 0.36,
        alturaBasePx: 11,
        elevacionPx: 16,
        colorBase: '#27272A',
      });
      ctx.fillStyle = '#18181B';
      ctx.fillRect(pos.x - Math.round(8 * escala), monOps.topCenterY + Math.round(2 * escala), Math.round(10 * escala), Math.round(6 * escala));
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(pos.x - Math.round(7 * escala), monOps.topCenterY + Math.round(3.5 * escala), Math.round(7 * escala), Math.round(2.5 * escala));

      // Lector láser de códigos con destello rojo
      ctx.fillStyle = Math.floor(tick / 10) % 2 === 0 ? '#EF4444' : '#7F1D1D';
      ctx.fillRect(pos.x - Math.round(13 * escala), deskOps.topCenterY + Math.round(2 * escala), Math.round(3 * escala), Math.round(2 * escala));
      break;
    }

    // 8. MESA FINANCIERA & CONCILIACIÓN WOMPI: Escritorio verde esmeralda oscuro + velas financieras animadas + calculadora
    case 'finanzas':
    default: {
      const deskFin = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.88,
        alturaBasePx: 16,
        colorBase: '#233D36',
      });

      const monFin = dibujarCajaIsometrica(ctx, pos.x - Math.round(2 * escala), pos.y, escala, {
        factorAncho: 0.44,
        alturaBasePx: 13,
        elevacionPx: 16,
        colorBase: '#13221E',
      });

      // Gráfico de barras de margen / conciliación Wompi animado
      const xFin = pos.x - Math.round(8.5 * escala);
      const yFin = monFin.topCenterY + Math.round(2 * escala);
      ctx.fillStyle = '#07120F';
      ctx.fillRect(xFin, yFin, Math.round(13 * escala), Math.round(8 * escala));
      const alturasFin = [3, 5, 4, 6.5];
      alturasFin.forEach((hBar, idx) => {
        const variacion = ((Math.floor(tick / 18) + idx) % 2) * 0.8;
        const hFinal = Math.round((hBar + variacion) * escala);
        ctx.fillStyle = idx === 3 ? '#FACC15' : '#10B981';
        ctx.fillRect(
          xFin + Math.round((1.4 + idx * 2.8) * escala),
          yFin + Math.round(7.2 * escala) - hFinal,
          Math.round(2 * escala),
          hFinal
        );
      });

      // Calculadora contable con visor iluminado a la derecha
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(pos.x + Math.round(8 * escala), deskFin.topCenterY + Math.round(1.5 * escala), Math.round(4.5 * escala), Math.round(4.5 * escala));
      ctx.fillStyle = '#6EE7B7';
      ctx.fillRect(pos.x + Math.round(8.6 * escala), deskFin.topCenterY + Math.round(2 * escala), Math.round(3.3 * escala), Math.round(1.3 * escala));
      break;
    }
  }
}

export function dibujarMuebleIsometrico(
  ctx: CanvasRenderingContext2D,
  mueble: ElementoMuebleOficina,
  origenX: number,
  origenY: number,
  escala: number,
  tick: number,
  estadoAgenteEstacion?: EstadoAgenteIa,
  seleccionado = false,
  especialidadOverride?: EspecialidadEstacionVisual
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
      const esp = especialidadOverride || mueble.especialidad || 'orquestador';
      dibujarEstacionEspecializada(ctx, pos, esp, escala, tick, estadoAgenteEstacion);
      break;
    }

    case 'totem_orquestador': {
      // Tablero maestro detrás del Orquestador
      const totem = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.86,
        alturaBasePx: 38,
        colorBase: '#23201D',
      });
      const wScreen = Math.round(18 * escala);
      const hScreen = Math.round(18 * escala);
      const sx = pos.x - Math.round(wScreen / 2);
      const sy = totem.topCenterY + Math.round(6 * escala);
      ctx.fillStyle = '#0F1418';
      ctx.fillRect(sx, sy, wScreen, hScreen);
      ctx.strokeStyle = '#D2BC9B';
      ctx.lineWidth = px;
      ctx.strokeRect(sx, sy, wScreen, hScreen);

      // Red de nodos conectando al equipo en vivo
      const pulso = Math.floor(tick / 12) % 3;
      ctx.fillStyle = '#D2BC9B';
      ctx.fillRect(pos.x - Math.round(2 * escala), sy + Math.round(3 * escala), Math.round(4 * escala), Math.round(3 * escala));
      const colsEq = ['#22C55E', '#D95D24', '#38BDF8', '#EC4899'];
      colsEq.forEach((c, idx) => {
        const nx = sx + Math.round((2 + idx * 3.8) * escala);
        const ny = sy + Math.round((11 + (idx === pulso ? -1.5 : 0)) * escala);
        ctx.fillStyle = c;
        ctx.fillRect(nx, ny, Math.round(2.5 * escala), Math.round(2.5 * escala));
      });
      break;
    }

    case 'caballete_marketing': {
      // Caballete de campañas y moodboard de diseño brutalista
      const cab = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.66,
        alturaBasePx: 32,
        colorBase: '#8C6239',
      });
      const bx = pos.x - Math.round(9 * escala);
      const by = cab.topCenterY + Math.round(4 * escala);
      const bw = Math.round(18 * escala);
      const bh = Math.round(16 * escala);
      ctx.fillStyle = '#FAF5EE';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = CONTORNO_PIXEL;
      ctx.lineWidth = px;
      ctx.strokeRect(bx, by, bw, bh);

      // Tarjetas de campañas clavadas en el moodboard
      ctx.fillStyle = '#EC4899';
      ctx.fillRect(bx + Math.round(2 * escala), by + Math.round(2 * escala), Math.round(6 * escala), Math.round(6 * escala));
      ctx.fillStyle = '#D95D24';
      ctx.fillRect(bx + Math.round(10 * escala), by + Math.round(2 * escala), Math.round(6 * escala), Math.round(5 * escala));
      ctx.fillStyle = '#22C55E';
      // Flecha ascendente de conversión
      const hFlecha = Math.round((4 + (Math.floor(tick / 15) % 3)) * escala);
      ctx.fillRect(bx + Math.round(11 * escala), by + Math.round(14 * escala) - hFlecha, Math.round(3 * escala), hFlecha);
      break;
    }

    case 'estante_investigador': {
      // Estantería metálica de muestras UHPC, frascos de pigmento y rollos STL
      const est = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.78,
        alturaBasePx: 38,
        colorBase: '#334155',
      });
      const tonosEstante = ['#D2BC9B', '#B85D3B', '#38BDF8', '#9E9B95'];
      for (let nivel = 0; nivel < 3; nivel++) {
        const ny = est.topCenterY + Math.round((7 + nivel * 9) * escala);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(pos.x - Math.round(9 * escala), ny + Math.round(4 * escala), Math.round(18 * escala), Math.round(1.6 * escala));
        for (let item = 0; item < 3; item++) {
          ctx.fillStyle = tonosEstante[(nivel + item) % tonosEstante.length];
          ctx.fillRect(
            pos.x - Math.round((7 - item * 5.2) * escala),
            ny,
            Math.round(3.4 * escala),
            Math.round(4 * escala)
          );
        }
      }
      break;
    }

    case 'rack_servidor': {
      const rack = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.78,
        alturaBasePx: 44,
        colorBase: '#242C35',
      });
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
      // Onda de telemetría viva
      ctx.fillStyle = '#082F49';
      ctx.fillRect(pos.x - Math.round(7 * escala), consola.topCenterY + Math.round(2 * escala), Math.round(14 * escala), Math.round(5 * escala));
      const pulsoX = (Math.floor(tick / 4) % 11) * escala;
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(pos.x - Math.round(6 * escala) + Math.round(pulsoX), consola.topCenterY + Math.round(3.5 * escala), Math.round(2.5 * escala), Math.round(2 * escala));
      break;
    }

    case 'barra_cafe': {
      dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.88,
        alturaBasePx: 22,
        colorBase: '#7C4D32',
      });
      const maq = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.44,
        alturaBasePx: 13,
        elevacionPx: 22,
        colorBase: '#CBD5E1',
      });
      const faseVapor = (tick % 36) / 36;
      ctx.fillStyle = 'rgba(243, 240, 234, 0.75)';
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
      const tanque = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.42,
        alturaBasePx: 14,
        elevacionPx: 20,
        colorBase: '#38BDF8',
      });
      // Burbuja subiendo en el dispensador
      const burbujaY = tanque.topCenterY + Math.round((10 - (tick % 24) * 0.35) * escala);
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(pos.x - px, burbujaY, Math.round(2 * escala), Math.round(2 * escala));
      break;
    }

    case 'mesa_cafe': {
      const mesa = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.72,
        alturaBasePx: 14,
        colorBase: '#A47551',
      });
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
      dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.9,
        alturaBasePx: 11,
        colorBase: '#8C4A27',
      });
      dibujarCajaIsometrica(
        ctx,
        pos.x - Math.round(5 * escala),
        pos.y - Math.round(3 * escala),
        escala,
        {
          factorAncho: 0.62,
          alturaBasePx: 10,
          elevacionPx: 10,
          colorBase: '#A35830',
        }
      );
      break;
    }

    case 'mesa_reuniones': {
      const junta = dibujarCajaIsometrica(ctx, pos.x, pos.y, escala, {
        factorAncho: 0.92,
        alturaBasePx: 16,
        colorBase: '#5C4332',
      });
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
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(
        pos.x - Math.round(6 * escala),
        piz.topCenterY + Math.round(14 * escala),
        Math.round(3 * escala),
        Math.round(8 * escala)
      );
      ctx.fillStyle = '#D2BC9B';
      ctx.fillRect(
        pos.x - Math.round(1 * escala),
        piz.topCenterY + Math.round(10 * escala),
        Math.round(3 * escala),
        Math.round(12 * escala)
      );
      ctx.fillStyle = '#D95D24';
      ctx.fillRect(
        pos.x + Math.round(4 * escala),
        piz.topCenterY + Math.round(7 * escala),
        Math.round(3 * escala),
        Math.round(15 * escala)
      );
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
      const copaY = maceta.topCenterY;
      const sway = Math.round(Math.sin(tick * 0.05 + mueble.gx) * escala);
      ctx.fillStyle = '#15803D';
      ctx.fillRect(
        pos.x - Math.round(7 * escala) + sway,
        copaY - Math.round(9 * escala),
        Math.round(14 * escala),
        Math.round(9 * escala)
      );
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(
        pos.x - Math.round(5 * escala) + sway,
        copaY - Math.round(14 * escala),
        Math.round(10 * escala),
        Math.round(7 * escala)
      );
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(
        pos.x - Math.round(2 * escala) + sway,
        copaY - Math.round(17 * escala),
        Math.round(5 * escala),
        Math.round(4 * escala)
      );
      ctx.strokeStyle = CONTORNO_PIXEL;
      ctx.lineWidth = px;
      ctx.strokeRect(
        pos.x - Math.round(7 * escala) + sway,
        copaY - Math.round(9 * escala),
        Math.round(14 * escala),
        Math.round(9 * escala)
      );
      break;
    }
  }
}

function obtenerParticulaPersonalidad(agente: AgenteOficinaIa): { simbolo: string; color: string } {
  if (agente.slug === 'orquestador' || agente.area === 'direccion') {
    return { simbolo: '✦', color: '#FDE68A' };
  }
  if (agente.slug === 'programador') {
    return { simbolo: '</>', color: '#4ADE80' };
  }
  if (agente.slug === 'revisor') {
    return { simbolo: '✓', color: '#C084FC' };
  }
  if (agente.slug === 'investigador') {
    return { simbolo: '◈', color: '#38BDF8' };
  }
  if (agente.area === 'marketing') {
    return { simbolo: '★', color: '#F472B6' };
  }
  if (agente.area === 'ventas' || agente.slug === 'asistente-comercial') {
    return { simbolo: '$', color: '#FB923C' };
  }
  if (agente.area === 'finanzas') {
    return { simbolo: '▲', color: '#34D399' };
  }
  return { simbolo: '⚙', color: '#FBBF24' };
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
  const u = Math.max(1, Math.round(2 * escala));

  const metaEstado = ETIQUETAS_ESTADO_AGENTE[agente.estado];
  const esOrquestador = agente.slug === 'orquestador' || agente.area === 'direccion';

  // Anillo de selección / estado sobre la loseta (doble halo dorado si es el Orquestador)
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(
    centroPiesX,
    centroPiesY + u,
    Math.round((esOrquestador ? 15 : 13) * escala),
    Math.round((esOrquestador ? 7.5 : 6.5) * escala),
    0,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = seleccionado
    ? 'rgba(210, 188, 155, 0.35)'
    : esOrquestador
      ? 'rgba(210, 188, 155, 0.16)'
      : 'rgba(10, 10, 10, 0.42)';
  ctx.fill();
  ctx.lineWidth = Math.max(1, Math.round(1.5 * escala));
  ctx.strokeStyle = seleccionado || hover ? '#F5D08A' : metaEstado.colorHex;
  ctx.stroke();
  ctx.restore();

  // Respaldo de silla personalizada detrás del avatar cuando está en su estación
  if (!enMovimiento && agente.zonaBase === 'escritorios') {
    const colorSilla = esOrquestador
      ? '#5C4028'
      : agente.slug === 'programador'
        ? '#16A34A'
        : agente.area === 'marketing'
          ? '#EC4899'
          : '#2D3238';
    ctx.fillStyle = colorSilla;
    ctx.fillRect(
      centroPiesX - Math.round(7 * escala),
      centroPiesY - Math.round(18 * escala),
      Math.round(14 * escala),
      Math.round(11 * escala)
    );
    ctx.strokeStyle = CONTORNO_PIXEL;
    ctx.lineWidth = Math.max(1, Math.round(escala));
    ctx.strokeRect(
      centroPiesX - Math.round(7 * escala),
      centroPiesY - Math.round(18 * escala),
      Math.round(14 * escala),
      Math.round(11 * escala)
    );
  }

  // Animación de rebote según personalidad y estado
  const cicloPaso = enMovimiento ? Math.sin(tick * 0.35) : 0;
  const cadenciaTrabajo = agente.slug === 'programador' ? 4 : 7;
  const reboteY = enMovimiento
    ? Math.round(Math.abs(cicloPaso) * 2 * escala)
    : agente.estado === 'trabajando'
      ? (Math.floor(tick / cadenciaTrabajo) % 2) * Math.round(escala)
      : agente.estado === 'error'
        ? (Math.floor(tick / 4) % 2) * Math.round(1.5 * escala)
        : Math.floor((tick + centroPiesX) / 28) % 2 === 0
          ? 0
          : Math.round(escala);

  const baseX = centroPiesX;
  const baseY = centroPiesY - reboteY;
  const { pielHex, cabelloHex, camisaHex, pantalonHex, acentoHex, accesorio } = agente.apariencia;

  const rectPixel = (
    dxUnits: number,
    dyUnits: number,
    wUnits: number,
    hUnits: number,
    fill: string,
    borde = true
  ) => {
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

  // Piernas
  const offsetPiernaIzq = enMovimiento ? Math.round(cicloPaso * 1.2) : 0;
  const offsetPiernaDer = enMovimiento ? -Math.round(cicloPaso * 1.2) : 0;
  rectPixel(-2.5, -4 + offsetPiernaIzq * 0.4, 2, 4, pantalonHex);
  rectPixel(0.5, -4 + offsetPiernaDer * 0.4, 2, 4, pantalonHex);
  rectPixel(-2.5, -1, 2, 1.2, '#18181B');
  rectPixel(0.5, -1, 2, 1.2, '#18181B');

  // Torso
  rectPixel(-3.5, -10, 7, 6, camisaHex);
  rectPixel(1.5, -9.5, 1.6, 5, ajustarBrilloHex(camisaHex, 0.78), false);

  if (accesorio === 'corbata') {
    rectPixel(-0.6, -9.5, 1.2, 4, acentoHex, false);
  } else {
    rectPixel(1, -8.8, 1.3, 1.3, acentoHex, false);
  }

  // Brazos animados según actividad del rol
  const offsetBrazo =
    agente.estado === 'trabajando' && !enMovimiento
      ? Math.floor(tick / cadenciaTrabajo) % 2 === 0
        ? -0.9
        : 0.5
      : enMovimiento
        ? cicloPaso * 0.8
        : 0;
  rectPixel(-5, -9.5 + offsetBrazo, 1.6, 4.5, camisaHex);
  rectPixel(3.4, -9.5 - offsetBrazo, 1.6, 4.5, camisaHex);
  rectPixel(-5, -5.3 + offsetBrazo, 1.6, 1.4, pielHex);
  rectPixel(3.4, -5.3 - offsetBrazo, 1.6, 1.4, pielHex);

  // Objetos de mano según rol / zona
  if (agente.estado === 'disponible' && agente.zonaBase === 'cafeteria' && !enMovimiento) {
    // Taza de café humeante en cafetería
    rectPixel(4.2, -6.8, 2, 2.2, '#F8FAFC');
    rectPixel(4.5, -8.3 - ((tick % 20) / 20), 0.9, 0.9, 'rgba(255,255,255,0.75)', false);
  } else if (!enMovimiento && (agente.slug === 'investigador' || agente.slug === 'revisor')) {
    // Carpeta / portapapeles técnico en mano
    rectPixel(4.1, -7.2, 2.1, 2.7, '#F5F0E6');
    rectPixel(4.4, -6.6, 1.4, 0.6, agente.slug === 'revisor' ? '#A855F7' : '#0284C7', false);
  } else if (!enMovimiento && agente.area === 'marketing') {
    // Paleta creativa / stylus
    rectPixel(4.1, -7.0, 2.0, 2.2, '#F472B6');
  }

  // Cabeza 16-bit
  rectPixel(-3.5, -17, 7, 6.8, pielHex);
  rectPixel(2, -16, 1.2, 5.2, ajustarBrilloHex(pielHex, 0.88), false);

  // Ojos con parpadeo natural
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

  // Insignia de mando sutil sobre el Orquestador
  if (esOrquestador) {
    rectPixel(-1.1, -19.6, 2.2, 1.1, '#F5D08A');
  }

  if (accesorio === 'gafas') {
    rectPixel(-2.6, -14.6, 2.2, 1.8, 'rgba(56, 189, 248, 0.38)');
    rectPixel(0.5, -14.6, 2.2, 1.8, 'rgba(56, 189, 248, 0.38)');
  } else if (accesorio === 'headset') {
    rectPixel(-4.3, -15.2, 1, 2.6, '#1E293B');
    rectPixel(3.3, -15.2, 1, 2.6, acentoHex);
  }

  // Micro-animación flotante de actividad/personalidad cuando el agente trabaja
  if (agente.estado === 'trabajando' && !enMovimiento) {
    const fase = ((tick + centroPiesX) % 46) / 46;
    const part = obtenerParticulaPersonalidad(agente);
    ctx.save();
    ctx.globalAlpha = 1 - fase * 0.85;
    ctx.fillStyle = part.color;
    ctx.font = `bold ${Math.max(8, Math.round(8.5 * escala))}px "IBM Plex Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(
      part.simbolo,
      baseX + Math.round(13 * escala),
      Math.round(baseY - (14 + fase * 9) * u)
    );
    ctx.restore();
  }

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

  ctx.fillStyle = mostrarDetalle ? '#F5D08A' : meta.colorHex;
  ctx.fillRect(
    Math.round(x - 2 * escala),
    ry + altoPastilla,
    Math.round(4 * escala),
    Math.round(3 * escala)
  );

  ctx.fillStyle = meta.colorHex;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(iconoEstado, rx + Math.round(5 * escala), ry + Math.round(altoPastilla / 2));

  ctx.fillStyle = '#F3F0EA';
  ctx.fillText(
    etiquetaPrincipal,
    rx + Math.round(17 * escala),
    ry + Math.round(altoPastilla / 2)
  );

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

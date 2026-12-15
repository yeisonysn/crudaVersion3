import {
  DIMENSIONES_GRILLA_OFICINA,
  MUEBLES_OFICINA_ISOMETRICA,
  type AgenteOficinaIa,
  type ElementoMuebleOficina,
  type ZonaOficinaId,
} from '../../../compartido/oficinaIa';

export const TILE_ANCHO_BASE = 64;
export const TILE_ALTO_BASE = 32;

export interface PuntoPantalla {
  x: number;
  y: number;
}

export interface CoordenadaGrilla {
  gx: number;
  gy: number;
}

export function grillaAPantalla(
  gx: number,
  gy: number,
  origenX: number,
  origenY: number,
  escala = 1
): PuntoPantalla {
  const mitadAncho = (TILE_ANCHO_BASE * escala) / 2;
  const mitadAlto = (TILE_ALTO_BASE * escala) / 2;
  return {
    x: Math.round(origenX + (gx - gy) * mitadAncho),
    y: Math.round(origenY + (gx + gy) * mitadAlto),
  };
}

export function pantallaAGrilla(
  px: number,
  py: number,
  origenX: number,
  origenY: number,
  escala = 1
): CoordenadaGrilla | null {
  const mitadAncho = (TILE_ANCHO_BASE * escala) / 2;
  const mitadAlto = (TILE_ALTO_BASE * escala) / 2;
  const dx = px - origenX;
  const dy = py - origenY - mitadAlto;

  const gx = Math.round((dx / mitadAncho + dy / mitadAlto) / 2);
  const gy = Math.round((dy / mitadAlto - dx / mitadAncho) / 2);

  if (
    gx < 0 ||
    gy < 0 ||
    gx >= DIMENSIONES_GRILLA_OFICINA.columnas ||
    gy >= DIMENSIONES_GRILLA_OFICINA.filas
  ) {
    return null;
  }
  return { gx, gy };
}

export function obtenerZonaPorCelda(gx: number, gy: number): ZonaOficinaId {
  if (gx <= 4 && gy <= 4) return 'sala_reuniones';
  if (gx <= 4 && gy >= 6) return 'cafeteria';
  if (gx >= 11 && gy <= 5) return 'servidores';
  return 'escritorios';
}

const CELDAS_BLOQUEADAS = new Set<string>(
  MUEBLES_OFICINA_ISOMETRICA.filter((m) => m.bloqueaPaso).map((m) => `${m.gx},${m.gy}`)
);

export function esCeldaCaminable(gx: number, gy: number): boolean {
  if (
    gx < 0 ||
    gy < 0 ||
    gx >= DIMENSIONES_GRILLA_OFICINA.columnas ||
    gy >= DIMENSIONES_GRILLA_OFICINA.filas
  ) {
    return false;
  }
  return !CELDAS_BLOQUEADAS.has(`${gx},${gy}`);
}

export function encontrarCaminoIsometrico(
  inicio: CoordenadaGrilla,
  destino: CoordenadaGrilla
): CoordenadaGrilla[] {
  const sx = Math.round(inicio.gx);
  const sy = Math.round(inicio.gy);
  const tx = Math.round(destino.gx);
  const ty = Math.round(destino.gy);

  if (sx === tx && sy === ty) return [];
  if (!esCeldaCaminable(tx, ty)) return [];

  const claveInicio = `${sx},${sy}`;
  const claveDestino = `${tx},${ty}`;
  const cola: CoordenadaGrilla[] = [{ gx: sx, gy: sy }];
  const padres = new Map<string, string | null>([[claveInicio, null]]);
  const direcciones = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  while (cola.length > 0) {
    const actual = cola.shift()!;
    const claveActual = `${actual.gx},${actual.gy}`;
    if (claveActual === claveDestino) break;

    for (const d of direcciones) {
      const nx = actual.gx + d.dx;
      const ny = actual.gy + d.dy;
      const claveVecino = `${nx},${ny}`;
      if (!padres.has(claveVecino) && esCeldaCaminable(nx, ny)) {
        padres.set(claveVecino, claveActual);
        cola.push({ gx: nx, gy: ny });
      }
    }
  }

  if (!padres.has(claveDestino)) {
    return [{ gx: tx, gy: ty }];
  }

  const ruta: CoordenadaGrilla[] = [];
  let cursor: string | null = claveDestino;
  while (cursor && cursor !== claveInicio) {
    const [cx, cy] = cursor.split(',').map(Number);
    ruta.unshift({ gx: cx, gy: cy });
    cursor = padres.get(cursor) ?? null;
  }
  return ruta.slice(0, 22);
}

const PUNTOS_REUNION: readonly CoordenadaGrilla[] = [
  { gx: 2, gy: 1 },
  { gx: 3, gy: 1 },
  { gx: 1, gy: 2 },
  { gx: 4, gy: 2 },
  { gx: 2, gy: 3 },
  { gx: 3, gy: 3 },
  { gx: 1, gy: 3 },
  { gx: 4, gy: 3 },
];

const PUNTOS_CAFETERIA: readonly CoordenadaGrilla[] = [
  { gx: 1, gy: 8 },
  { gx: 2, gy: 7 },
  { gx: 3, gy: 10 },
  { gx: 3, gy: 8 },
  { gx: 1, gy: 6 },
  { gx: 2, gy: 9 },
  { gx: 4, gy: 9 },
];

const PUNTOS_SERVIDORES: readonly CoordenadaGrilla[] = [
  { gx: 11, gy: 4 },
  { gx: 11, gy: 1 },
  { gx: 12, gy: 2 },
  { gx: 12, gy: 3 },
  { gx: 11, gy: 3 },
];

export function resolverDestinoAgente(
  agente: AgenteOficinaIa,
  indiceAgente: number,
  muebles: readonly ElementoMuebleOficina[] = MUEBLES_OFICINA_ISOMETRICA
): CoordenadaGrilla {
  if (agente.zonaBase === 'sala_reuniones') {
    return PUNTOS_REUNION[indiceAgente % PUNTOS_REUNION.length];
  }

  if (agente.zonaBase === 'servidores') {
    return PUNTOS_SERVIDORES[indiceAgente % PUNTOS_SERVIDORES.length];
  }

  if (agente.zonaBase === 'cafeteria' && agente.estado === 'disponible') {
    return PUNTOS_CAFETERIA[indiceAgente % PUNTOS_CAFETERIA.length];
  }

  const estacion = muebles.find((m) => m.id === agente.estacionId);
  if (
    estacion &&
    typeof estacion.asientoGx === 'number' &&
    typeof estacion.asientoGy === 'number' &&
    esCeldaCaminable(estacion.asientoGx, estacion.asientoGy)
  ) {
    return { gx: estacion.asientoGx, gy: estacion.asientoGy };
  }

  if (agente.estado === 'disponible') {
    return PUNTOS_CAFETERIA[indiceAgente % PUNTOS_CAFETERIA.length];
  }

  return { gx: 5 + (indiceAgente % 5), gy: 4 };
}

export function obtenerCentroGrillaZona(zona: ZonaOficinaId | 'todas'): CoordenadaGrilla {
  switch (zona) {
    case 'sala_reuniones':
      return { gx: 2, gy: 2 };
    case 'cafeteria':
      return { gx: 2, gy: 8.5 };
    case 'servidores':
      return { gx: 12, gy: 2.5 };
    case 'escritorios':
      return { gx: 7.5, gy: 5 };
    case 'todas':
    default:
      return { gx: 6.5, gy: 5.5 };
  }
}

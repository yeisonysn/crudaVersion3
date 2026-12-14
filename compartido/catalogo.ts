import { TASA_IVA, UMBRAL_ENVIO_GRATIS_COP } from './constantes.js';

export type TallaProducto = string;
export type TallaEscalaBase = 'S' | 'M' | 'L';
export const TALLAS_CON_ESCALA: readonly TallaEscalaBase[] = ['S', 'M', 'L'];
export type TipoGeometria = 'cylinder' | 'octagon' | 'cone' | 'organic' | 'monolith' | 'vessel' | 'stl';
export type ColeccionProducto =
  | 'Serie Monolítica'
  | 'Serie Facetada'
  | 'Terrazo Andino'
  | 'Serie Biomórfica'
  | 'Personalizados STL';

export type ZonaEnvioId = 'BOGOTA' | 'MEDELLIN_PRINCIPALES' | 'NACIONAL' | 'PICKUP';

export interface OpcionVarianteProducto {
  size: TallaProducto;
  label: string;
  dimensions: string;
  weightKg: number;
  priceCop: number;
  stock?: number;
  stockByColor?: Record<string, number>;
  discountActive?: boolean;
  discountPercent?: number;
  skuSuffix: string;
}

export interface OpcionAcabadoColor {
  id: string;
  name: string;
  hex: string;
  textureDesc: string;
  surchargeCop: number;
}

export interface ProductoCatalogo {
  id: string;
  reference: string;
  slug: string;
  name: string;
  subtitle: string;
  collection: ColeccionProducto;
  description: string;
  architecturalNotes: string;
  basePriceCop: number;
  discountActive?: boolean;
  discountPercent?: number;
  inStock: boolean;
  stockCount: number;
  madeToOrder: boolean;
  leadTimeDays: number;
  geometryType: TipoGeometria;
  stlUrl?: string;
  imageUrl?: string;
  imageUrls?: string[];
  defaultColorHex: string;
  availableColorIds?: string[];
  variants: OpcionVarianteProducto[];
  drainageIncluded: boolean;
  indoorOutdoor: 'Interior & Exterior Cubierto' | 'Todo Clima (Sellado Hidrófugo)';
}

export interface TarifaEnvio {
  id: ZonaEnvioId;
  label: string;
  cost: number;
  eta: string;
}

export const MULTIPLICADORES_ESCALA: Record<'S' | 'M' | 'L' | 'UNICA', { dimensions: string; weight: string; multiplier: number }> = {
  S: { dimensions: 'Ø 18 × H 20 cm', weight: '3.5 kg', multiplier: 0.22 },
  M: { dimensions: 'Ø 26 × H 30 cm', weight: '8.2 kg', multiplier: 1.0 },
  L: { dimensions: 'Ø 34 × H 40 cm', weight: '14.5 kg', multiplier: 1.55 },
  UNICA: { dimensions: 'Ø 26 × H 30 cm', weight: '8.2 kg', multiplier: 1.0 },
};

export function obtenerEscalaBase(talla?: string): { dimensions: string; weight: string; multiplier: number } {
  const clave = (talla || '').trim().toUpperCase();
  if (clave === 'S' || clave === 'M' || clave === 'L' || clave === 'UNICA') {
    return MULTIPLICADORES_ESCALA[clave];
  }
  return MULTIPLICADORES_ESCALA.M;
}

export function limpiarNombreTalla(valor: unknown): string {
  const limpio = String(valor ?? '')
    .replace(/::/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 28);
  if (!limpio) return '';
  const upper = limpio.toUpperCase();
  if (upper === 'UNICA' || upper === 'ÚNICA') return 'UNICA';
  return limpio;
}

export function generarSufijoSkuTalla(size: string): string {
  const normalizado = size
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 12);
  return normalizado || 'STD';
}

export const ZONAS_ENVIO: readonly TarifaEnvio[] = [
  { id: 'BOGOTA', label: 'Bogotá D.C. y Sabana (Huacal Estructural)', cost: 25000, eta: '2–3 días hábiles' },
  { id: 'MEDELLIN_PRINCIPALES', label: 'Medellín, Cali, Eje Cafetero y Costa', cost: 38000, eta: '3–5 días hábiles' },
  { id: 'NACIONAL', label: 'Resto del País (Transporte Especializado)', cost: 55000, eta: '5–8 días hábiles' },
  { id: 'PICKUP', label: 'Recogida en Taller (Bogotá)', cost: 0, eta: 'Sin costo de flete' },
];

export const ACABADOS_COLORES: readonly OpcionAcabadoColor[] = [
  {
    id: 'cemento-natural',
    name: 'Gris Cemento Puro',
    hex: '#A7A7A2',
    textureDesc: 'Poro mineral controlado, sellado nanométrico mate',
    surchargeCop: 0,
  },
  {
    id: 'blanco-mineral',
    name: 'Blanco Mineral Calizo',
    hex: '#E6E4DD',
    textureDesc: 'Cemento estructural blanco con áridos de mármol pulverizado',
    surchargeCop: 15000,
  },
  {
    id: 'grafito-profundo',
    name: 'Grafito Brutalista',
    hex: '#292B2B',
    textureDesc: 'Óxido de hierro sintético Bayferrox® negro profundo',
    surchargeCop: 20000,
  },
  {
    id: 'arena-caliza',
    name: 'Arena Tierra Cálida',
    hex: '#D5C8B5',
    textureDesc: 'Pigmentación ocre mineral inspirada en tapia pisada andina',
    surchargeCop: 15000,
  },
  {
    id: 'verde-oliva',
    name: 'Oliva Botánico',
    hex: '#596153',
    textureDesc: 'Óxido de cromo mineral de baja saturación',
    surchargeCop: 25000,
  },
  {
    id: 'champagne-mineral',
    name: 'Travertino Champagne',
    hex: '#B6A17E',
    textureDesc: 'Micro-agregado de cuarzo dorado y sílice desbastado',
    surchargeCop: 30000,
  },
];

const FOTOS_PRUEBA_CATALOGO: readonly string[] = [
  '/demo-matera-estudio.jpg',
  '/demo-matera-ambiente.jpg',
];

export const COLECCION_PERMANENTE: readonly ProductoCatalogo[] = [
  {
    id: 'cr-001',
    reference: 'CR-001',
    slug: 'cilindro-puro-cr-001',
    name: 'Cilindro Puro Bisel 45°',
    subtitle: 'Sección áurea con chaflán superior de precisión',
    collection: 'Serie Monolítica',
    description:
      'Contenedor monolítico vaciado en concreto de ultra-alto desempeño (UHPC). Su borde superior presenta un bisel continuo a 45° que proyecta un anillo de sombra nítida bajo iluminación cenital.',
    architecturalNotes:
      'Espesor de pared constante de 18 mm. Base elevada 6 mm con apoyos de neopreno de alta densidad para proteger pisos de madera o mármol.',
    basePriceCop: 35000,
    discountActive: false,
    discountPercent: 0,
    inStock: true,
    stockCount: 12,
    madeToOrder: false,
    leadTimeDays: 3,
    geometryType: 'cylinder',
    imageUrl: FOTOS_PRUEBA_CATALOGO[0],
    imageUrls: [...FOTOS_PRUEBA_CATALOGO],
    defaultColorHex: '#A7A7A2',
    availableColorIds: ['cemento-natural', 'blanco-mineral', 'grafito-profundo'],
    drainageIncluded: true,
    indoorOutdoor: 'Todo Clima (Sellado Hidrófugo)',
    variants: [
      { size: 'S', label: 'Escala S — Mesa / Estudio', dimensions: 'Ø 18 × H 20 cm', weightKg: 3.4, priceCop: 8000, stock: 4, stockByColor: { 'cemento-natural': 2, 'blanco-mineral': 1, 'grafito-profundo': 1 }, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Piso / Rincón', dimensions: 'Ø 28 × H 32 cm', weightKg: 7.8, priceCop: 35000, stock: 5, stockByColor: { 'cemento-natural': 2, 'blanco-mineral': 1, 'grafito-profundo': 2 }, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Monumental', dimensions: 'Ø 42 × H 48 cm', weightKg: 18.5, priceCop: 60000, stock: 3, stockByColor: { 'cemento-natural': 1, 'blanco-mineral': 1, 'grafito-profundo': 1 }, skuSuffix: 'L' },
    ],
  },
  {
    id: 'cr-002',
    reference: 'CR-002',
    slug: 'prisma-facetado-cr-002',
    name: 'Prisma Facetado Octogonal',
    subtitle: 'Geometría de aristas vivas y descomposición lumínica',
    collection: 'Serie Facetada',
    description:
      'Ocho caras planas convergen en aristas tensas logradas mediante moldes elastoméricos de grado industrial. Cada plano captura un gradiente distinto de luz natural a lo largo del día.',
    architecturalNotes:
      'Reforzado con microfibra alcalirresistente (AR-Glass). Ideal para cactus columnares, euphorbias y especies de porte escultórico.',
    basePriceCop: 40000,
    discountActive: false,
    discountPercent: 0,
    inStock: true,
    stockCount: 7,
    madeToOrder: false,
    leadTimeDays: 4,
    geometryType: 'octagon',
    imageUrl: FOTOS_PRUEBA_CATALOGO[0],
    imageUrls: [...FOTOS_PRUEBA_CATALOGO],
    defaultColorHex: '#292B2B',
    availableColorIds: ['grafito-profundo', 'cemento-natural'],
    drainageIncluded: true,
    indoorOutdoor: 'Todo Clima (Sellado Hidrófugo)',
    variants: [
      { size: 'S', label: 'Escala S — Consola', dimensions: 'Ø 20 × H 22 cm', weightKg: 4.1, priceCop: 9000, stock: 2, stockByColor: { 'grafito-profundo': 1, 'cemento-natural': 1 }, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Interior / Piso', dimensions: 'Ø 32 × H 36 cm', weightKg: 9.6, priceCop: 40000, stock: 3, stockByColor: { 'grafito-profundo': 2, 'cemento-natural': 1 }, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Galería', dimensions: 'Ø 46 × H 54 cm', weightKg: 22.0, priceCop: 65000, stock: 2, stockByColor: { 'grafito-profundo': 1, 'cemento-natural': 1 }, skuSuffix: 'L' },
    ],
  },
  {
    id: 'cr-003',
    reference: 'CR-003',
    slug: 'terrazo-mineral-cr-003',
    name: 'Cono Invertido Terrazo Andino',
    subtitle: 'Agregado expuesto de cuarzo y basalto pulido al diamante',
    collection: 'Terrazo Andino',
    description:
      'Silueta troncocónica de estabilidad visual imponente. Tras 14 días de fraguado inicial, la superficie se desbasta manualmente con discos diamantados hasta grano 3000 para revelar la granulometría de cuarzos andinos.',
    architecturalNotes:
      'Cada pieza presenta un patrón geológico irrepetible. Sellado hidrofóbico y oleofóbico de grado museográfico.',
    basePriceCop: 48000,
    discountActive: false,
    discountPercent: 0,
    inStock: false,
    stockCount: 0,
    madeToOrder: false,
    leadTimeDays: 3,
    geometryType: 'cone',
    imageUrl: FOTOS_PRUEBA_CATALOGO[0],
    imageUrls: [...FOTOS_PRUEBA_CATALOGO],
    defaultColorHex: '#D5C8B5',
    availableColorIds: ['arena-caliza', 'cemento-natural'],
    drainageIncluded: true,
    indoorOutdoor: 'Todo Clima (Sellado Hidrófugo)',
    variants: [
      { size: 'S', label: 'Escala S — Sobremesa', dimensions: 'Ø 22 × H 24 cm', weightKg: 5.2, priceCop: 11000, stock: 0, stockByColor: { 'arena-caliza': 0, 'cemento-natural': 0 }, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Sala / Lobby', dimensions: 'Ø 35 × H 40 cm', weightKg: 11.4, priceCop: 48000, stock: 0, stockByColor: { 'arena-caliza': 0, 'cemento-natural': 0 }, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Atrio', dimensions: 'Ø 50 × H 58 cm', weightKg: 26.5, priceCop: 72000, stock: 0, stockByColor: { 'arena-caliza': 0, 'cemento-natural': 0 }, skuSuffix: 'L' },
    ],
  },
  {
    id: 'cr-004',
    reference: 'CR-004',
    slug: 'escultura-organica-cr-004',
    name: 'Vasija Biomórfica Nervada',
    subtitle: 'Curvatura continua con estrías verticales de bajo relieve',
    collection: 'Serie Biomórfica',
    description:
      'Diálogo entre la rigidez pétrea del concreto y la fluidez orgánica del barro cocido tradicional. Sus acanaladuras verticales estilizan la silueta y acentúan la textura mineral táctil.',
    architecturalNotes:
      'Curado húmedo prolongado de 28 días para garantizar cero fisuración por retracción hidráulica en las nervaduras.',
    basePriceCop: 42000,
    discountActive: false,
    discountPercent: 0,
    inStock: true,
    stockCount: 5,
    madeToOrder: false,
    leadTimeDays: 5,
    geometryType: 'organic',
    imageUrl: FOTOS_PRUEBA_CATALOGO[0],
    imageUrls: [...FOTOS_PRUEBA_CATALOGO],
    defaultColorHex: '#E6E4DD',
    availableColorIds: ['blanco-mineral', 'arena-caliza', 'verde-oliva'],
    drainageIncluded: true,
    indoorOutdoor: 'Interior & Exterior Cubierto',
    variants: [
      { size: 'S', label: 'Escala S — Íntima', dimensions: 'Ø 20 × H 25 cm', weightKg: 4.5, priceCop: 10000, stock: 2, stockByColor: { 'blanco-mineral': 1, 'arena-caliza': 1, 'verde-oliva': 0 }, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Estándar', dimensions: 'Ø 34 × H 38 cm', weightKg: 10.2, priceCop: 42000, stock: 3, stockByColor: { 'blanco-mineral': 1, 'arena-caliza': 1, 'verde-oliva': 1 }, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Escultórica', dimensions: 'Ø 48 × H 52 cm', weightKg: 21.0, priceCop: 68000, stock: 0, stockByColor: { 'blanco-mineral': 0, 'arena-caliza': 0, 'verde-oliva': 0 }, skuSuffix: 'L' },
    ],
  },
  {
    id: 'cr-005',
    reference: 'CR-005',
    slug: 'monolito-rectangular-cr-005',
    name: 'Monolito Horizontal Jardinera',
    subtitle: 'Jardinera lineal de concreto para balcones y terrazas',
    collection: 'Serie Monolítica',
    description:
      'Volumen prismático de proporción 3:1 diseñado para vestir balcones, salas, terrazas y espacios contemporáneos.',
    architecturalNotes:
      'Incluye doble perforación de drenaje con tapón removible y cámara interna de aligeramiento estructural.',
    basePriceCop: 55000,
    discountActive: false,
    discountPercent: 0,
    inStock: false,
    stockCount: 0,
    madeToOrder: false,
    leadTimeDays: 3,
    geometryType: 'monolith',
    imageUrl: FOTOS_PRUEBA_CATALOGO[0],
    imageUrls: [...FOTOS_PRUEBA_CATALOGO],
    defaultColorHex: '#596153',
    availableColorIds: ['verde-oliva', 'cemento-natural', 'grafito-profundo'],
    drainageIncluded: true,
    indoorOutdoor: 'Todo Clima (Sellado Hidrófugo)',
    variants: [
      { size: 'S', label: 'Escala S — Balcón 60 cm', dimensions: '60 × 22 × H 24 cm', weightKg: 14.0, priceCop: 12000, stock: 0, stockByColor: { 'verde-oliva': 0, 'cemento-natural': 0, 'grafito-profundo': 0 }, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Terraza 80 cm', dimensions: '80 × 28 × H 32 cm', weightKg: 24.5, priceCop: 55000, stock: 0, stockByColor: { 'verde-oliva': 0, 'cemento-natural': 0, 'grafito-profundo': 0 }, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Paisajismo 110 cm', dimensions: '110 × 35 × H 40 cm', weightKg: 42.0, priceCop: 80000, stock: 0, stockByColor: { 'verde-oliva': 0, 'cemento-natural': 0, 'grafito-profundo': 0 }, skuSuffix: 'L' },
    ],
  },
  {
    id: 'cr-006',
    reference: 'CR-006',
    slug: 'plinto-pedestal-cr-006',
    name: 'Copa Brutalista sobre Plinto',
    subtitle: 'Doble volumen geométrico en ensamble monolítico',
    collection: 'Serie Facetada',
    description:
      'Inspirada en las líneas geométricas brutalistas de los años 60. Combina una base cúbica retraída que genera un efecto de levitación sobre el piso con un cáliz cilíndrico de pared gruesa.',
    architecturalNotes:
      'Centro de gravedad bajo para máxima estabilidad ante viento en terrazas de gran altura.',
    basePriceCop: 50000,
    discountActive: false,
    discountPercent: 0,
    inStock: true,
    stockCount: 4,
    madeToOrder: false,
    leadTimeDays: 6,
    geometryType: 'vessel',
    imageUrl: FOTOS_PRUEBA_CATALOGO[0],
    imageUrls: [...FOTOS_PRUEBA_CATALOGO],
    defaultColorHex: '#B6A17E',
    availableColorIds: ['champagne-mineral', 'blanco-mineral', 'grafito-profundo'],
    drainageIncluded: true,
    indoorOutdoor: 'Todo Clima (Sellado Hidrófugo)',
    variants: [
      { size: 'S', label: 'Escala S — Galería', dimensions: 'Ø 24 × H 28 cm', weightKg: 6.8, priceCop: 11000, stock: 1, stockByColor: { 'champagne-mineral': 1, 'blanco-mineral': 0, 'grafito-profundo': 0 }, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Pórtico', dimensions: 'Ø 36 × H 44 cm', weightKg: 14.2, priceCop: 50000, stock: 2, stockByColor: { 'champagne-mineral': 1, 'blanco-mineral': 1, 'grafito-profundo': 0 }, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Museo', dimensions: 'Ø 52 × H 62 cm', weightKg: 31.0, priceCop: 76000, stock: 1, stockByColor: { 'champagne-mineral': 1, 'blanco-mineral': 0, 'grafito-profundo': 0 }, skuSuffix: 'L' },
    ],
  },
];

export function obtenerPrecioBaseCatalogo(skuOReferencia: string, talla: TallaProducto): number | null {
  const refMatch = skuOReferencia.match(/^(CR-\d{3})/i)?.[1]?.toUpperCase();
  if (!refMatch) return null;
  const producto = COLECCION_PERMANENTE.find((p) => p.reference === refMatch);
  const tallaBuscada = (talla || '').trim().toLowerCase();
  const variante = producto?.variants.find((v) => v.size.toLowerCase() === tallaBuscada);
  return variante ? variante.priceCop : null;
}

export function obtenerRecargoAcabado(nombreAcabado: string): number {
  const acabado = ACABADOS_COLORES.find((c) => c.name.toLowerCase() === nombreAcabado.trim().toLowerCase());
  return acabado ? acabado.surchargeCop : 0;
}

export function calcularPrecioStlPorEscala(precioBase: number, talla: TallaProducto, nombreAcabado?: string): number {
  const baseValida = precioBase > 0 ? precioBase : 45000;
  const escalado = Math.round((baseValida * obtenerEscalaBase(talla).multiplier) / 1000) * 1000;
  const recargo = nombreAcabado ? obtenerRecargoAcabado(nombreAcabado) : 0;
  return escalado + recargo;
}

export function resolverIdAcabado(valor?: string): string | null {
  const buscado = (valor || '').trim().toLowerCase();
  if (!buscado) return null;
  const encontrado = ACABADOS_COLORES.find(
    (c) =>
      c.id.toLowerCase() === buscado ||
      c.name.toLowerCase() === buscado ||
      c.hex.toLowerCase() === buscado
  );
  return encontrado ? encontrado.id : null;
}

export function normalizarStockPorColor(
  valor: unknown,
  coloresPermitidos?: readonly string[]
): Record<string, number> | undefined {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return undefined;
  const entrada = valor as Record<string, unknown>;
  const mapaRaw = new Map<string, number>();

  for (const [clave, cantidadRaw] of Object.entries(entrada)) {
    const colorId = resolverIdAcabado(clave);
    if (!colorId) continue;
    const cantidadNum = Number(cantidadRaw);
    const limpio = Number.isFinite(cantidadNum) && cantidadNum >= 0 ? Math.floor(cantidadNum) : 0;
    mapaRaw.set(colorId, limpio);
  }

  const permitidosSet =
    coloresPermitidos && coloresPermitidos.length > 0
      ? new Set(coloresPermitidos.map((c) => resolverIdAcabado(c) || c).filter(Boolean))
      : null;

  const resultado: Record<string, number> = {};
  if (permitidosSet) {
    for (const c of ACABADOS_COLORES) {
      if (permitidosSet.has(c.id)) {
        resultado[c.id] = mapaRaw.get(c.id) ?? 0;
      }
    }
  } else {
    for (const c of ACABADOS_COLORES) {
      if (mapaRaw.has(c.id)) {
        resultado[c.id] = mapaRaw.get(c.id)!;
      }
    }
  }

  return Object.keys(resultado).length > 0 ? resultado : undefined;
}

export function distribuirStockEnColores(
  stockTotal: number,
  coloresDisponibles: readonly string[],
  colorInicialId?: string
): Record<string, number> {
  const coloresValidos = ACABADOS_COLORES.filter((c) =>
    coloresDisponibles.some((id) => (resolverIdAcabado(id) || id) === c.id)
  ).map((c) => c.id);
  const lista = coloresValidos.length > 0 ? coloresValidos : [ACABADOS_COLORES[0].id];
  const total = Math.max(0, Math.floor(Number(stockTotal) || 0));
  const base = Math.floor(total / lista.length);
  let residuo = total - base * lista.length;

  const inicialNorm = colorInicialId ? resolverIdAcabado(colorInicialId) || colorInicialId : undefined;
  const ordenIndices = lista.map((_, idx) => idx);
  if (inicialNorm) {
    const idxIni = lista.indexOf(inicialNorm);
    if (idxIni > 0) {
      ordenIndices.splice(idxIni, 1);
      ordenIndices.unshift(idxIni);
    }
  }

  const resultado: Record<string, number> = {};
  for (const id of lista) resultado[id] = base;
  for (const idx of ordenIndices) {
    if (residuo <= 0) break;
    resultado[lista[idx]] += 1;
    residuo -= 1;
  }
  return resultado;
}

export function obtenerStockVariante(
  variante?: OpcionVarianteProducto,
  stockRespaldo = 0
): number {
  if (variante?.stockByColor && Object.keys(variante.stockByColor).length > 0) {
    return Object.values(variante.stockByColor).reduce(
      (acc, val) => acc + (typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0),
      0
    );
  }
  if (variante && typeof variante.stock === 'number' && Number.isFinite(variante.stock)) {
    return Math.max(0, Math.floor(variante.stock));
  }
  return Math.max(0, Math.floor(Number(stockRespaldo) || 0));
}

export function obtenerStockPorColor(
  variante?: OpcionVarianteProducto,
  colorIdONombre?: string,
  stockRespaldo = 0
): number {
  if (variante?.stockByColor && Object.keys(variante.stockByColor).length > 0) {
    const colorId = resolverIdAcabado(colorIdONombre);
    if (!colorId) return 0;
    const raw = variante.stockByColor[colorId];
    return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
  }
  return obtenerStockVariante(variante, stockRespaldo);
}

export function asegurarStockPorColorEnVariantes(
  variantes: readonly OpcionVarianteProducto[],
  coloresDisponibles: readonly string[],
  colorInicialId?: string,
  redistribuirSiQuedaCero = false
): OpcionVarianteProducto[] {
  if (variantes.length === 0) return [];
  const listaColores =
    coloresDisponibles.length > 0
      ? ACABADOS_COLORES.filter((c) =>
          coloresDisponibles.some((id) => (resolverIdAcabado(id) || id) === c.id)
        ).map((c) => c.id)
      : ACABADOS_COLORES.map((c) => c.id);

  return variantes.map((v) => {
    const tieneMapaPrevio = Boolean(v.stockByColor && Object.keys(v.stockByColor).length > 0);
    if (tieneMapaPrevio) {
      const sumaPrevia = Object.values(v.stockByColor!).reduce(
        (acc, n) => acc + (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0),
        0
      );
      let mapaFiltrado =
        normalizarStockPorColor(v.stockByColor, listaColores) ||
        distribuirStockEnColores(0, listaColores, colorInicialId);
      let sumaNueva = Object.values(mapaFiltrado).reduce((a, b) => a + b, 0);
      if (redistribuirSiQuedaCero && sumaPrevia > 0 && sumaNueva === 0) {
        mapaFiltrado = distribuirStockEnColores(sumaPrevia, listaColores, colorInicialId);
        sumaNueva = sumaPrevia;
      }
      return {
        ...v,
        stock: sumaNueva,
        stockByColor: mapaFiltrado,
      };
    }

    const stockPrevio =
      typeof v.stock === 'number' && Number.isFinite(v.stock) ? Math.max(0, Math.floor(v.stock)) : 0;
    const mapa = distribuirStockEnColores(stockPrevio, listaColores, colorInicialId);
    return {
      ...v,
      stock: stockPrevio,
      stockByColor: mapa,
    };
  });
}

export function obtenerPrimerAcabadoDisponibleEnVariante(
  variante: OpcionVarianteProducto | undefined,
  acabadosDisponibles: readonly OpcionAcabadoColor[],
  defaultColorHex?: string
): OpcionAcabadoColor {
  const lista = acabadosDisponibles.length > 0 ? acabadosDisponibles : ACABADOS_COLORES;
  if (defaultColorHex) {
    const porHex = lista.find((c) => c.hex.toLowerCase() === defaultColorHex.trim().toLowerCase());
    if (porHex && obtenerStockPorColor(variante, porHex.id, 1) > 0) {
      return porHex;
    }
  }
  const disponible = lista.find((c) => obtenerStockPorColor(variante, c.id, 1) > 0);
  if (disponible) return disponible;
  if (defaultColorHex) {
    const porHex = lista.find((c) => c.hex.toLowerCase() === defaultColorHex.trim().toLowerCase());
    if (porHex) return porHex;
  }
  return lista[0];
}

export function calcularStockTotalVariantes(
  variantes?: readonly OpcionVarianteProducto[],
  stockRespaldo = 0
): number {
  if (!variantes || variantes.length === 0) {
    return Math.max(0, Math.floor(Number(stockRespaldo) || 0));
  }
  const algunaConStock = variantes.some(
    (v) =>
      (typeof v.stock === 'number' && Number.isFinite(v.stock)) ||
      Boolean(v.stockByColor && Object.keys(v.stockByColor).length > 0)
  );
  if (!algunaConStock) {
    return Math.max(0, Math.floor(Number(stockRespaldo) || 0));
  }
  return variantes.reduce((acc, v) => acc + obtenerStockVariante(v, 0), 0);
}

export function distribuirStockEnVariantes(
  variantes: readonly OpcionVarianteProducto[],
  stockTotal: number
): OpcionVarianteProducto[] {
  if (variantes.length === 0) return [];
  const total = Math.max(0, Math.floor(Number(stockTotal) || 0));
  if (variantes.length === 1) {
    return [{ ...variantes[0], stock: total }];
  }
  const basePorTalla = Math.floor(total / variantes.length);
  let residuo = total - basePorTalla * variantes.length;

  // Priorizar asignar el residuo a la talla principal ('M') y luego en orden
  const idxPrincipal = variantes.findIndex((v) => v.size === 'M');
  const ordenIndices = variantes.map((_, idx) => idx);
  if (idxPrincipal > 0) {
    ordenIndices.splice(idxPrincipal, 1);
    ordenIndices.unshift(idxPrincipal);
  }

  const extras = new Map<number, number>();
  for (const idx of ordenIndices) {
    if (residuo <= 0) break;
    extras.set(idx, 1);
    residuo -= 1;
  }

  return variantes.map((v, idx) => ({
    ...v,
    stock: basePorTalla + (extras.get(idx) || 0),
  }));
}

export function asegurarStockEnVariantes(
  variantes: readonly OpcionVarianteProducto[],
  stockTotalRespaldo = 0
): OpcionVarianteProducto[] {
  if (variantes.length === 0) return [];
  const algunaConStock = variantes.some(
    (v) =>
      (typeof v.stock === 'number' && Number.isFinite(v.stock)) ||
      Boolean(v.stockByColor && Object.keys(v.stockByColor).length > 0)
  );
  if (!algunaConStock) {
    return distribuirStockEnVariantes(variantes, stockTotalRespaldo);
  }
  return variantes.map((v) => ({
    ...v,
    stock: obtenerStockVariante(v, 0),
  }));
}

export function construirVariantesDesdePrecioBase(
  precioBase: number,
  variantesBase?: OpcionVarianteProducto[],
  stockTotal?: number
): OpcionVarianteProducto[] {
  const baseValida = precioBase > 0 ? precioBase : 45000;
  const creadas: OpcionVarianteProducto[] = TALLAS_CON_ESCALA.map((size) => {
    const previa = variantesBase?.find((v) => v.size === size);
    return {
      size,
      label: previa?.label || `Escala ${size}`,
      dimensions: previa?.dimensions || MULTIPLICADORES_ESCALA[size].dimensions,
      weightKg: previa?.weightKg ?? parseFloat(MULTIPLICADORES_ESCALA[size].weight),
      priceCop: calcularPrecioStlPorEscala(baseValida, size),
      ...(typeof previa?.stock === 'number' && Number.isFinite(previa.stock)
        ? { stock: Math.max(0, Math.floor(previa.stock)) }
        : {}),
      skuSuffix: size,
    };
  });

  if (stockTotal !== undefined) {
    const algunaConStock = creadas.some((v) => typeof v.stock === 'number');
    return algunaConStock
      ? asegurarStockEnVariantes(creadas, stockTotal)
      : distribuirStockEnVariantes(creadas, stockTotal);
  }
  return creadas;
}

export function esProductoMedidaUnica(variantes?: readonly OpcionVarianteProducto[]): boolean {
  return Boolean(variantes && variantes.length === 1 && variantes[0].size.trim().toUpperCase() === 'UNICA');
}

export function obtenerVariantePrincipal(
  variantes?: readonly OpcionVarianteProducto[]
): OpcionVarianteProducto | undefined {
  if (!variantes || variantes.length === 0) return undefined;
  return variantes.find((v) => v.size.trim().toUpperCase() === 'M') || variantes[0];
}

export function obtenerPrimeraVarianteDisponible(
  variantes?: readonly OpcionVarianteProducto[]
): OpcionVarianteProducto | undefined {
  if (!variantes || variantes.length === 0) return undefined;
  const principal = variantes.find((v) => v.size.trim().toUpperCase() === 'M');
  if (principal && obtenerStockVariante(principal, 1) > 0) return principal;
  const primeraDisponible = variantes.find((v) => obtenerStockVariante(v, 1) > 0);
  return primeraDisponible || obtenerVariantePrincipal(variantes);
}

export function formatearEtiquetaTalla(talla: TallaProducto): string {
  const limpio = (talla || '').trim();
  if (!limpio || limpio.toUpperCase() === 'UNICA') {
    return 'Medida única';
  }
  if (/^(XXS|XS|S|M|L|XL|XXL)$/i.test(limpio)) {
    return `Talla ${limpio.toUpperCase()}`;
  }
  return limpio;
}

export function normalizarVariantesPersonalizadas(
  variantes: unknown,
  precioRespaldo: number,
  dimensionesRespaldo?: string,
  pesoRespaldo?: number,
  stockRespaldo?: number,
  coloresDisponibles?: readonly string[]
): OpcionVarianteProducto[] | null {
  if (!Array.isArray(variantes) || variantes.length === 0) return null;

  const vistas = new Set<string>();
  const resultado: OpcionVarianteProducto[] = [];

  for (const item of variantes) {
    if (!item || typeof item !== 'object') continue;
    if (resultado.length >= 12) break;
    const obj = item as Record<string, unknown>;
    const sizeLimpio = limpiarNombreTalla(obj.size);
    if (!sizeLimpio) continue;
    const claveSize = sizeLimpio.toLowerCase();
    if (vistas.has(claveSize)) continue;

    vistas.add(claveSize);
    const escalaBase = obtenerEscalaBase(sizeLimpio);
    const precioRaw = Number(obj.priceCop);
    const precioValido =
      Number.isFinite(precioRaw) && precioRaw >= 0
        ? Math.round(precioRaw)
        : Math.max(0, Math.round(precioRespaldo));

    const dimRaw = typeof obj.dimensions === 'string' ? obj.dimensions.trim() : '';
    const dimensions =
      dimRaw || dimensionesRespaldo?.trim() || escalaBase.dimensions;

    const pesoRaw = Number(obj.weightKg);
    const weightKg =
      Number.isFinite(pesoRaw) && pesoRaw > 0
        ? Math.round(pesoRaw * 10) / 10
        : pesoRespaldo && pesoRespaldo > 0
          ? pesoRespaldo
          : parseFloat(escalaBase.weight);

    const stockPorColorNorm = normalizarStockPorColor(obj.stockByColor, coloresDisponibles);
    const sumaPorColor = stockPorColorNorm
      ? Object.values(stockPorColorNorm).reduce((a, b) => a + b, 0)
      : NaN;

    const stockRaw = obj.stock !== undefined && obj.stock !== '' ? Number(obj.stock) : NaN;
    const tieneStockExplicito = stockPorColorNorm !== undefined || (Number.isFinite(stockRaw) && stockRaw >= 0);
    const stockValor = stockPorColorNorm !== undefined ? sumaPorColor : Math.floor(stockRaw);

    const labelRaw = typeof obj.label === 'string' ? obj.label.trim() : '';
    const label = sizeLimpio === 'UNICA' ? 'Medida única' : labelRaw || sizeLimpio;

    const tieneDescExplicito = obj.discountActive !== undefined;
    const descPctNorm = normalizarPorcentajeDescuento(obj.discountPercent);
    const descActBool =
      obj.discountActive === true || obj.discountActive === 'true';
    const descActivoVar = descActBool && descPctNorm > 0;

    resultado.push({
      size: sizeLimpio,
      label,
      dimensions,
      weightKg,
      priceCop: precioValido,
      ...(tieneStockExplicito ? { stock: stockValor } : {}),
      ...(stockPorColorNorm ? { stockByColor: stockPorColorNorm } : {}),
      ...(tieneDescExplicito
        ? {
            discountActive: descActivoVar,
            discountPercent: descActivoVar ? descPctNorm : 0,
          }
        : {}),
      skuSuffix: generarSufijoSkuTalla(sizeLimpio),
    });
  }

  if (resultado.length === 0) return null;
  const conStock =
    stockRespaldo !== undefined ||
    resultado.some((v) => typeof v.stock === 'number' || v.stockByColor !== undefined)
      ? asegurarStockEnVariantes(resultado, stockRespaldo ?? 0)
      : resultado;
  return coloresDisponibles && coloresDisponibles.length > 0
    ? asegurarStockPorColorEnVariantes(conStock, coloresDisponibles)
    : conStock;
}

export function recalcularPreciosVariantesExistentes(
  variantesActuales: readonly OpcionVarianteProducto[],
  nuevoPrecioBase: number,
  precioBaseAnterior?: number
): OpcionVarianteProducto[] {
  if (variantesActuales.length === 0) {
    return construirVariantesDesdePrecioBase(nuevoPrecioBase);
  }
  const precioSeguro = Math.max(0, Math.round(nuevoPrecioBase));
  if (variantesActuales.length === 1) {
    return [{ ...variantesActuales[0], priceCop: precioSeguro }];
  }

  const principal = obtenerVariantePrincipal(variantesActuales) || variantesActuales[0];
  const baseAnterior =
    precioBaseAnterior && precioBaseAnterior > 0 ? precioBaseAnterior : principal.priceCop;

  return variantesActuales.map((v) => {
    if (v.size === principal.size) {
      return { ...v, priceCop: precioSeguro };
    }
    const precioEscalado =
      baseAnterior > 0
        ? Math.max(0, Math.round((v.priceCop * precioSeguro) / baseAnterior / 100) * 100)
        : calcularPrecioStlPorEscala(precioSeguro, v.size);
    return { ...v, priceCop: precioEscalado };
  });
}

export function obtenerTarifaEnvio(zonaSolicitada?: string): TarifaEnvio {
  const encontrada = ZONAS_ENVIO.find((z) => z.id === zonaSolicitada);
  return encontrada ?? ZONAS_ENVIO[0];
}

export function calcularCostoEnvio(subtotal: number, zonaSolicitada?: string): { tarifa: TarifaEnvio; costo: number } {
  const tarifa = obtenerTarifaEnvio(zonaSolicitada);
  const esGratis = subtotal >= UMBRAL_ENVIO_GRATIS_COP && tarifa.id === 'BOGOTA';
  return { tarifa, costo: esGratis ? 0 : tarifa.cost };
}

export function normalizarPorcentajeDescuento(valor: unknown): number {
  const numero = Math.round(Number(valor));
  if (!Number.isFinite(numero) || numero <= 0) return 0;
  return Math.min(90, numero);
}

export function tieneDescuentoActivo(descuentoActivo?: boolean, porcentajeDescuento?: number): boolean {
  return Boolean(descuentoActivo) && normalizarPorcentajeDescuento(porcentajeDescuento) > 0;
}

export function calcularPrecioConDescuento(
  precioOriginal: number,
  descuentoActivo?: boolean,
  porcentajeDescuento?: number
): number {
  const base = Math.max(0, Math.round(Number(precioOriginal) || 0));
  if (!tieneDescuentoActivo(descuentoActivo, porcentajeDescuento)) {
    return base;
  }
  const pct = normalizarPorcentajeDescuento(porcentajeDescuento);
  return Math.max(0, Math.round((base * (100 - pct)) / 100));
}

export function derivarColoresDesdeVariantes(
  variantes: readonly OpcionVarianteProducto[],
  colorRespaldoHex?: string
): string[] {
  const conStock = new Set<string>();
  const clavesPresentes = new Set<string>();

  for (const v of variantes) {
    if (!v.stockByColor) continue;
    for (const [rawKey, rawCant] of Object.entries(v.stockByColor)) {
      const cid = resolverIdAcabado(rawKey);
      if (!cid) continue;
      clavesPresentes.add(cid);
      if (typeof rawCant === 'number' && Number.isFinite(rawCant) && rawCant > 0) {
        conStock.add(cid);
      }
    }
  }

  if (conStock.size > 0) {
    return ACABADOS_COLORES.filter((c) => conStock.has(c.id)).map((c) => c.id);
  }
  if (clavesPresentes.size > 0) {
    return ACABADOS_COLORES.filter((c) => clavesPresentes.has(c.id)).map((c) => c.id);
  }
  return [obtenerAcabadoPorHex(colorRespaldoHex).id];
}

export function obtenerDescuentoVariante(
  variante?: OpcionVarianteProducto,
  prodDescActivo?: boolean,
  prodDescPct?: number
): { activo: boolean; porcentaje: number } {
  if (variante && typeof variante.discountActive === 'boolean') {
    const pct = normalizarPorcentajeDescuento(variante.discountPercent);
    const activo = variante.discountActive && pct > 0;
    return { activo, porcentaje: activo ? pct : 0 };
  }
  const pct = normalizarPorcentajeDescuento(prodDescPct);
  const activo = tieneDescuentoActivo(prodDescActivo, pct);
  return { activo, porcentaje: activo ? pct : 0 };
}

export function resumirDescuentoProducto(
  variantes?: readonly OpcionVarianteProducto[],
  fallbackActivo?: boolean,
  fallbackPct?: number
): { discountActive: boolean; discountPercent: number } {
  if (variantes && variantes.some((v) => typeof v.discountActive === 'boolean')) {
    let maxPct = 0;
    for (const v of variantes) {
      if (v.discountActive) {
        const p = normalizarPorcentajeDescuento(v.discountPercent);
        if (p > maxPct) maxPct = p;
      }
    }
    return { discountActive: maxPct > 0, discountPercent: maxPct };
  }
  const pct = normalizarPorcentajeDescuento(fallbackPct);
  const activo = tieneDescuentoActivo(fallbackActivo, pct);
  return { discountActive: activo, discountPercent: activo ? pct : 0 };
}

export function productoTieneAlgunaOfertaEnStock(p: ProductoCatalogo): boolean {
  if (!p.inStock || p.stockCount <= 0) return false;
  if (p.variants.length === 0) {
    return tieneDescuentoActivo(p.discountActive, p.discountPercent);
  }
  return p.variants.some((v) => {
    const stockVar = obtenerStockVariante(v, p.stockCount);
    if (stockVar <= 0) return false;
    return obtenerDescuentoVariante(v, p.discountActive, p.discountPercent).activo;
  });
}

export interface OfertaVarianteActiva {
  id: string;
  producto: ProductoCatalogo;
  variante: OpcionVarianteProducto;
  acabadoInicial: OpcionAcabadoColor;
  stockVariante: number;
  porcentaje: number;
  precioOriginal: number;
  precioPromo: number;
}

export function obtenerOfertasVariantesActivas(
  productos: readonly ProductoCatalogo[]
): OfertaVarianteActiva[] {
  const ofertas: OfertaVarianteActiva[] = [];

  for (const p of productos) {
    if (!p.inStock || p.stockCount <= 0) continue;
    const acabadosProd = obtenerAcabadosDisponibles(p.availableColorIds, p.defaultColorHex);

    for (const v of p.variants) {
      const stockVariante = obtenerStockVariante(v, p.stockCount);
      if (stockVariante <= 0) continue;
      const { activo, porcentaje } = obtenerDescuentoVariante(
        v,
        p.discountActive,
        p.discountPercent
      );
      if (!activo || porcentaje <= 0) continue;

      const acabadoInicial = obtenerPrimerAcabadoDisponibleEnVariante(
        v,
        acabadosProd,
        p.defaultColorHex
      );
      const precioOriginal = v.priceCop + acabadoInicial.surchargeCop;
      const precioPromo = calcularPrecioConDescuento(precioOriginal, true, porcentaje);
      ofertas.push({
        id: `${p.id}::${v.size}`,
        producto: p,
        variante: v,
        acabadoInicial,
        stockVariante,
        porcentaje,
        precioOriginal,
        precioPromo,
      });
    }
  }

  return ofertas.sort((a, b) => b.porcentaje - a.porcentaje);
}

export const TODOS_LOS_IDS_COLORES: readonly string[] = ACABADOS_COLORES.map((c) => c.id);

export function obtenerAcabadoPorHex(hex?: string): OpcionAcabadoColor {
  if (hex) {
    const encontrado = ACABADOS_COLORES.find(
      (c) => c.hex.toLowerCase() === hex.trim().toLowerCase()
    );
    if (encontrado) return encontrado;
  }
  return ACABADOS_COLORES[0];
}

export function normalizarColoresDisponibles(
  valor: unknown
): string[] | null {
  if (!Array.isArray(valor) || valor.length === 0) return null;
  const seleccionados = new Set<string>();

  for (const item of valor) {
    const texto = String(item || '').trim().toLowerCase();
    if (!texto) continue;
    const encontrado = ACABADOS_COLORES.find(
      (c) =>
        c.id.toLowerCase() === texto ||
        c.hex.toLowerCase() === texto ||
        c.name.toLowerCase() === texto
    );
    if (encontrado) seleccionados.add(encontrado.id);
  }

  if (seleccionados.size === 0) return null;
  return ACABADOS_COLORES.filter((c) => seleccionados.has(c.id)).map((c) => c.id);
}

export function obtenerAcabadosDisponibles(
  availableColorIds?: readonly string[],
  defaultColorHex?: string
): OpcionAcabadoColor[] {
  if (!availableColorIds || availableColorIds.length === 0) {
    return [...ACABADOS_COLORES];
  }
  const ids = new Set(availableColorIds.map((id) => id.toLowerCase()));
  const filtrados = ACABADOS_COLORES.filter((c) => ids.has(c.id.toLowerCase()));
  if (filtrados.length > 0) return filtrados;
  return [obtenerAcabadoPorHex(defaultColorHex)];
}

export function obtenerAcabadoInicial(
  availableColorIds?: readonly string[],
  defaultColorHex?: string
): OpcionAcabadoColor {
  const disponibles = obtenerAcabadosDisponibles(availableColorIds, defaultColorHex);
  if (defaultColorHex) {
    const porHex = disponibles.find(
      (c) => c.hex.toLowerCase() === defaultColorHex.trim().toLowerCase()
    );
    if (porHex) return porHex;
  }
  return disponibles[0] || ACABADOS_COLORES[0];
}

export function esAcabadoDisponible(
  nombreAcabado: string,
  availableColorIds?: readonly string[]
): boolean {
  if (!availableColorIds || availableColorIds.length === 0) return true;
  const disponibles = obtenerAcabadosDisponibles(availableColorIds);
  const buscado = nombreAcabado.trim().toLowerCase();
  return disponibles.some(
    (c) => c.name.toLowerCase() === buscado || c.id.toLowerCase() === buscado
  );
}

export function calcularIvaIncluido(total: number): number {
  return Math.round(total - total / (1 + TASA_IVA));
}

export function generarSlugProducto(nombre: string, sufijo?: string): string {
  const base = String(nombre || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');

  const baseLimpia = base || 'matera';
  const sufijoLimpio = String(sufijo || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return sufijoLimpio ? `${baseLimpia}-${sufijoLimpio}` : baseLimpia;
}

export function coincideSlugProducto(
  producto: {
    id: string;
    slug?: string;
    reference?: string;
    referencia?: string;
    sku?: string;
    name?: string;
    nombre?: string;
  },
  slugBuscado: string
): boolean {
  const buscado = slugBuscado.trim().toLowerCase();
  if (!buscado) return false;
  const nombre = producto.name || producto.nombre || '';
  const referencia = producto.reference || producto.referencia || producto.sku || '';
  const candidatos = [
    producto.slug,
    nombre ? generarSlugProducto(nombre, producto.id.slice(-4)) : undefined,
    nombre ? generarSlugProducto(nombre) : undefined,
    `matera-${producto.id}`,
    producto.id,
    referencia,
  ];
  return candidatos.some((c) => Boolean(c) && c!.trim().toLowerCase() === buscado);
}

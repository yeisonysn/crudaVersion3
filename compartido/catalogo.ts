import { TASA_IVA, UMBRAL_ENVIO_GRATIS_COP } from './constantes.js';

export type TallaProducto = 'S' | 'M' | 'L' | 'UNICA';
export const TALLAS_CON_ESCALA: readonly Exclude<TallaProducto, 'UNICA'>[] = ['S', 'M', 'L'];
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
  skuSuffix: TallaProducto;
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

export const MULTIPLICADORES_ESCALA: Record<TallaProducto, { dimensions: string; weight: string; multiplier: number }> = {
  S: { dimensions: 'Ø 18 × H 20 cm', weight: '3.5 kg', multiplier: 0.22 },
  M: { dimensions: 'Ø 26 × H 30 cm', weight: '8.2 kg', multiplier: 1.0 },
  L: { dimensions: 'Ø 34 × H 40 cm', weight: '14.5 kg', multiplier: 1.55 },
  UNICA: { dimensions: 'Ø 26 × H 30 cm', weight: '8.2 kg', multiplier: 1.0 },
};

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
      { size: 'S', label: 'Escala S — Mesa / Estudio', dimensions: 'Ø 18 × H 20 cm', weightKg: 3.4, priceCop: 8000, stock: 4, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Piso / Rincón', dimensions: 'Ø 28 × H 32 cm', weightKg: 7.8, priceCop: 35000, stock: 5, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Monumental', dimensions: 'Ø 42 × H 48 cm', weightKg: 18.5, priceCop: 60000, stock: 3, skuSuffix: 'L' },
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
      { size: 'S', label: 'Escala S — Consola', dimensions: 'Ø 20 × H 22 cm', weightKg: 4.1, priceCop: 9000, stock: 2, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Interior / Piso', dimensions: 'Ø 32 × H 36 cm', weightKg: 9.6, priceCop: 40000, stock: 3, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Galería', dimensions: 'Ø 46 × H 54 cm', weightKg: 22.0, priceCop: 65000, stock: 2, skuSuffix: 'L' },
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
      { size: 'S', label: 'Escala S — Sobremesa', dimensions: 'Ø 22 × H 24 cm', weightKg: 5.2, priceCop: 11000, stock: 0, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Sala / Lobby', dimensions: 'Ø 35 × H 40 cm', weightKg: 11.4, priceCop: 48000, stock: 0, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Atrio', dimensions: 'Ø 50 × H 58 cm', weightKg: 26.5, priceCop: 72000, stock: 0, skuSuffix: 'L' },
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
      { size: 'S', label: 'Escala S — Íntima', dimensions: 'Ø 20 × H 25 cm', weightKg: 4.5, priceCop: 10000, stock: 2, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Estándar', dimensions: 'Ø 34 × H 38 cm', weightKg: 10.2, priceCop: 42000, stock: 3, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Escultórica', dimensions: 'Ø 48 × H 52 cm', weightKg: 21.0, priceCop: 68000, stock: 0, skuSuffix: 'L' },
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
      { size: 'S', label: 'Escala S — Balcón 60 cm', dimensions: '60 × 22 × H 24 cm', weightKg: 14.0, priceCop: 12000, stock: 0, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Terraza 80 cm', dimensions: '80 × 28 × H 32 cm', weightKg: 24.5, priceCop: 55000, stock: 0, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Paisajismo 110 cm', dimensions: '110 × 35 × H 40 cm', weightKg: 42.0, priceCop: 80000, stock: 0, skuSuffix: 'L' },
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
      { size: 'S', label: 'Escala S — Galería', dimensions: 'Ø 24 × H 28 cm', weightKg: 6.8, priceCop: 11000, stock: 1, skuSuffix: 'S' },
      { size: 'M', label: 'Escala M — Pórtico', dimensions: 'Ø 36 × H 44 cm', weightKg: 14.2, priceCop: 50000, stock: 2, skuSuffix: 'M' },
      { size: 'L', label: 'Escala L — Museo', dimensions: 'Ø 52 × H 62 cm', weightKg: 31.0, priceCop: 76000, stock: 1, skuSuffix: 'L' },
    ],
  },
];

export function obtenerPrecioBaseCatalogo(skuOReferencia: string, talla: TallaProducto): number | null {
  const refMatch = skuOReferencia.match(/^(CR-\d{3})/i)?.[1]?.toUpperCase();
  if (!refMatch) return null;
  const producto = COLECCION_PERMANENTE.find((p) => p.reference === refMatch);
  const variante = producto?.variants.find((v) => v.size === talla);
  return variante ? variante.priceCop : null;
}

export function obtenerRecargoAcabado(nombreAcabado: string): number {
  const acabado = ACABADOS_COLORES.find((c) => c.name.toLowerCase() === nombreAcabado.trim().toLowerCase());
  return acabado ? acabado.surchargeCop : 0;
}

export function calcularPrecioStlPorEscala(precioBase: number, talla: TallaProducto, nombreAcabado?: string): number {
  const baseValida = precioBase > 0 ? precioBase : 45000;
  const escalado = Math.round((baseValida * MULTIPLICADORES_ESCALA[talla].multiplier) / 1000) * 1000;
  const recargo = nombreAcabado ? obtenerRecargoAcabado(nombreAcabado) : 0;
  return escalado + recargo;
}

export function obtenerStockVariante(
  variante?: OpcionVarianteProducto,
  stockRespaldo = 0
): number {
  if (variante && typeof variante.stock === 'number' && Number.isFinite(variante.stock)) {
    return Math.max(0, Math.floor(variante.stock));
  }
  return Math.max(0, Math.floor(Number(stockRespaldo) || 0));
}

export function calcularStockTotalVariantes(
  variantes?: readonly OpcionVarianteProducto[],
  stockRespaldo = 0
): number {
  if (!variantes || variantes.length === 0) {
    return Math.max(0, Math.floor(Number(stockRespaldo) || 0));
  }
  const algunaConStock = variantes.some(
    (v) => typeof v.stock === 'number' && Number.isFinite(v.stock)
  );
  if (!algunaConStock) {
    return Math.max(0, Math.floor(Number(stockRespaldo) || 0));
  }
  return variantes.reduce(
    (acc, v) => acc + (typeof v.stock === 'number' && Number.isFinite(v.stock) ? Math.max(0, Math.floor(v.stock)) : 0),
    0
  );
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
    (v) => typeof v.stock === 'number' && Number.isFinite(v.stock)
  );
  if (!algunaConStock) {
    return distribuirStockEnVariantes(variantes, stockTotalRespaldo);
  }
  return variantes.map((v) => ({
    ...v,
    stock:
      typeof v.stock === 'number' && Number.isFinite(v.stock)
        ? Math.max(0, Math.floor(v.stock))
        : 0,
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
  return Boolean(variantes && variantes.length === 1 && variantes[0].size === 'UNICA');
}

export function obtenerVariantePrincipal(
  variantes?: readonly OpcionVarianteProducto[]
): OpcionVarianteProducto | undefined {
  if (!variantes || variantes.length === 0) return undefined;
  return variantes.find((v) => v.size === 'M') || variantes[0];
}

export function obtenerPrimeraVarianteDisponible(
  variantes?: readonly OpcionVarianteProducto[]
): OpcionVarianteProducto | undefined {
  if (!variantes || variantes.length === 0) return undefined;
  const principal = variantes.find((v) => v.size === 'M');
  if (principal && obtenerStockVariante(principal, 1) > 0) return principal;
  const primeraDisponible = variantes.find((v) => obtenerStockVariante(v, 1) > 0);
  return primeraDisponible || obtenerVariantePrincipal(variantes);
}

export function formatearEtiquetaTalla(talla: TallaProducto): string {
  return talla === 'UNICA' ? 'Medida única' : `Talla ${talla}`;
}

export function normalizarVariantesPersonalizadas(
  variantes: unknown,
  precioRespaldo: number,
  dimensionesRespaldo?: string,
  pesoRespaldo?: number,
  stockRespaldo?: number
): OpcionVarianteProducto[] | null {
  if (!Array.isArray(variantes) || variantes.length === 0) return null;

  const tallasValidas = new Set<TallaProducto>(['S', 'M', 'L', 'UNICA']);
  const vistas = new Set<TallaProducto>();
  const resultado: OpcionVarianteProducto[] = [];

  for (const item of variantes) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawSize = String(obj.size || '').trim().toUpperCase() as TallaProducto;
    if (!tallasValidas.has(rawSize) || vistas.has(rawSize)) continue;

    vistas.add(rawSize);
    const precioRaw = Number(obj.priceCop);
    const precioValido =
      Number.isFinite(precioRaw) && precioRaw >= 0
        ? Math.round(precioRaw)
        : Math.max(0, Math.round(precioRespaldo));

    const dimRaw = typeof obj.dimensions === 'string' ? obj.dimensions.trim() : '';
    const dimensions =
      dimRaw || dimensionesRespaldo?.trim() || MULTIPLICADORES_ESCALA[rawSize].dimensions;

    const pesoRaw = Number(obj.weightKg);
    const weightKg =
      Number.isFinite(pesoRaw) && pesoRaw > 0
        ? Math.round(pesoRaw * 10) / 10
        : pesoRespaldo && pesoRespaldo > 0
          ? pesoRespaldo
          : parseFloat(MULTIPLICADORES_ESCALA[rawSize].weight);

    const stockRaw = obj.stock !== undefined && obj.stock !== '' ? Number(obj.stock) : NaN;
    const tieneStockExplicito = Number.isFinite(stockRaw) && stockRaw >= 0;

    const labelRaw = typeof obj.label === 'string' ? obj.label.trim() : '';
    const label = rawSize === 'UNICA' ? 'Medida única' : labelRaw || `Escala ${rawSize}`;

    resultado.push({
      size: rawSize,
      label,
      dimensions,
      weightKg,
      priceCop: precioValido,
      ...(tieneStockExplicito ? { stock: Math.floor(stockRaw) } : {}),
      skuSuffix: rawSize,
    });
  }

  if (resultado.length === 0) return null;
  const unica = resultado.find((v) => v.size === 'UNICA');
  const orden: Record<TallaProducto, number> = { S: 0, M: 1, L: 2, UNICA: 3 };
  const ordenadas = unica ? [unica] : resultado.sort((a, b) => orden[a.size] - orden[b.size]);
  return stockRespaldo !== undefined || ordenadas.some((v) => typeof v.stock === 'number')
    ? asegurarStockEnVariantes(ordenadas, stockRespaldo ?? 0)
    : ordenadas;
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

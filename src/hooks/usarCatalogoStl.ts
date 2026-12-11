import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  COLECCION_PERMANENTE,
  asegurarStockEnVariantes,
  asegurarStockPorColorEnVariantes,
  calcularStockTotalVariantes,
  construirVariantesDesdePrecioBase,
  derivarColoresDesdeVariantes,
  generarSlugProducto,
  normalizarPorcentajeDescuento,
  obtenerAcabadoInicial,
  obtenerAcabadoPorHex,
  obtenerAcabadosDisponibles,
  resumirDescuentoProducto,
  tieneDescuentoActivo,
  type ColeccionProducto,
  type ProductoCatalogo,
} from '../../compartido/catalogo';
import { obtenerMateras } from '../servicios/materasServicio';
import type { MateraStlServidor } from '../tipos/tienda';

const COLECCIONES_VALIDAS = new Set<ColeccionProducto>([
  'Serie Monolítica',
  'Serie Facetada',
  'Terrazo Andino',
  'Serie Biomórfica',
  'Personalizados STL',
]);

function mapearMateraAProducto(m: MateraStlServidor): ProductoCatalogo {
  const precioBase = m.precio > 0 ? m.precio : 45000;
  const tieneStl = Boolean(m.archivoUrl);
  const geometryType = m.geometryType || (tieneStl ? 'stl' : 'cylinder');
  const reference =
    m.referencia ||
    m.sku ||
    (tieneStl ? `STL-${m.id.slice(-4).toUpperCase()}` : m.id.toUpperCase());

  const imageUrls =
    Array.isArray(m.imagenesUrls) && m.imagenesUrls.length > 0
      ? m.imagenesUrls
      : m.imagenUrl
        ? [m.imagenUrl]
        : [];

  const coleccion: ColeccionProducto =
    m.categoria && COLECCIONES_VALIDAS.has(m.categoria as ColeccionProducto)
      ? (m.categoria as ColeccionProducto)
      : tieneStl
        ? 'Personalizados STL'
        : 'Serie Monolítica';

  const stockFallback = Math.max(0, Math.floor(Number(m.stock ?? 0)));
  const variantesRaw =
    Array.isArray(m.variantes) && m.variantes.length > 0
      ? m.variantes
      : construirVariantesDesdePrecioBase(precioBase, undefined, stockFallback);

  const tieneStockPorColor = variantesRaw.some(
    (v) => v.stockByColor && Object.keys(v.stockByColor).length > 0
  );
  const availableColorIds = tieneStockPorColor
    ? derivarColoresDesdeVariantes(variantesRaw, m.color)
    : obtenerAcabadosDisponibles(m.coloresDisponibles, m.color).map((c) => c.id);
  const defaultColorHex = obtenerAcabadoInicial(availableColorIds, m.color).hex;
  const colorInicialId = obtenerAcabadoPorHex(defaultColorHex).id;

  const variantes = asegurarStockPorColorEnVariantes(
    asegurarStockEnVariantes(variantesRaw, stockFallback),
    availableColorIds,
    colorInicialId
  );
  const stockReal = calcularStockTotalVariantes(variantes, stockFallback);
  const resumenDesc = resumirDescuentoProducto(
    variantes,
    tieneDescuentoActivo(m.descuentoActivo, normalizarPorcentajeDescuento(m.porcentajeDescuento)),
    normalizarPorcentajeDescuento(m.porcentajeDescuento)
  );

  return {
    id: m.id,
    reference,
    slug: m.slug || generarSlugProducto(m.nombre, m.id.slice(-4)),
    name: m.nombre,
    subtitle:
      m.subtitulo ||
      (tieneStl
        ? 'Modelo tridimensional interactivo en concreto UHPC'
        : 'Matera vaciada en concreto UHPC'),
    collection: coleccion,
    description:
      m.descripcion ||
      'Pieza escultórica moldeada en concreto UHPC de ultra-alto desempeño con sellado hidrófugo mate.',
    architecturalNotes:
      m.notasArquitectonicas ||
      'Matriz parametrizada fabricada bajo tolerancia de 0.5 mm en concreto UHPC sellado.',
    basePriceCop: precioBase,
    discountActive: resumenDesc.discountActive,
    discountPercent: resumenDesc.discountPercent,
    inStock: stockReal > 0,
    stockCount: stockReal,
    madeToOrder: false,
    leadTimeDays: m.tiempoFabricacionDias ?? 3,
    geometryType,
    stlUrl: m.archivoUrl || undefined,
    imageUrl: imageUrls[0],
    imageUrls,
    defaultColorHex,
    availableColorIds,
    drainageIncluded: true,
    indoorOutdoor: 'Todo Clima (Sellado Hidrófugo)',
    variants: variantes,
  };
}

export function usarCatalogoStl() {
  const [materasServidor, setMaterasServidor] = useState<MateraStlServidor[]>([]);
  const [cargadoDesdeServidor, setCargadoDesdeServidor] = useState<boolean>(false);
  const [urlStlSeleccionado, setUrlStlSeleccionado] = useState<string>('');

  const recargarMateras = useCallback(async () => {
    try {
      const datos = await obtenerMateras();
      setMaterasServidor(datos);
      setCargadoDesdeServidor(true);
      const stls = datos.filter((m) => Boolean(m.archivoUrl));
      setUrlStlSeleccionado((actual) => {
        if (actual && stls.some((s) => s.archivoUrl === actual)) return actual;
        return stls[0]?.archivoUrl || '';
      });
    } catch (e) {
      console.warn('Backend API no disponible en este momento:', e);
    }
  }, []);

  useEffect(() => {
    recargarMateras();
  }, [recargarMateras]);

  const materasStl = useMemo(
    () => materasServidor.filter((m) => Boolean(m.archivoUrl)),
    [materasServidor]
  );

  const agregarMateraLocal = useCallback((matera: MateraStlServidor) => {
    setMaterasServidor((prev) => {
      const existe = prev.some((m) => m.id === matera.id);
      if (existe) {
        return prev.map((m) => (m.id === matera.id ? matera : m));
      }
      return matera.esBaseCatalogo ? [matera, ...prev] : [...prev, matera];
    });
    if (matera.archivoUrl) {
      setUrlStlSeleccionado((actual) => actual || matera.archivoUrl || '');
    }
  }, []);

  const actualizarMateraLocal = useCallback((matera: MateraStlServidor) => {
    setMaterasServidor((prev) => prev.map((m) => (m.id === matera.id ? matera : m)));
    if (matera.archivoUrl) {
      setUrlStlSeleccionado((actual) => actual || matera.archivoUrl || '');
    }
  }, []);

  const eliminarMateraLocal = useCallback((id: string) => {
    setMaterasServidor((prev) => {
      const eliminada = prev.find((m) => m.id === id);
      const restantes = prev.filter((m) => m.id !== id);
      if (eliminada?.archivoUrl) {
        setUrlStlSeleccionado((actual) => {
          if (actual !== eliminada.archivoUrl) return actual;
          const siguienteStl = restantes.find((m) => Boolean(m.archivoUrl));
          return siguienteStl?.archivoUrl || '';
        });
      }
      return restantes;
    });
  }, []);

  const vaciarMaterasLocal = useCallback(() => {
    setMaterasServidor((prev) => prev.filter((m) => m.esBaseCatalogo));
    setUrlStlSeleccionado('');
  }, []);

  const todosLosProductos: ProductoCatalogo[] = useMemo(() => {
    if (!cargadoDesdeServidor && materasServidor.length === 0) {
      return [...COLECCION_PERMANENTE];
    }
    return materasServidor.map(mapearMateraAProducto);
  }, [cargadoDesdeServidor, materasServidor]);

  return {
    materasStl,
    materasServidor,
    cargadoDesdeServidor,
    urlStlSeleccionado,
    setUrlStlSeleccionado,
    todosLosProductos,
    recargarMateras,
    agregarMateraLocal,
    actualizarMateraLocal,
    eliminarMateraLocal,
    vaciarMaterasLocal,
  };
}

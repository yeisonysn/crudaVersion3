export const RUTAS_MAPA = new Set(['/mapa', '/arquitectura', '/sistema', '/ecosistema']);
export const RUTAS_OFICINA_IA = new Set(['/oficina-ia', '/admin/oficina-ia']);
const PARAMETROS_ATRIBUCION = ['ref', 'utm_source', 'utm_content'] as const;

export function esRutaMapa(pathname: string): boolean {
  const normalizada = pathname.replace(/\/+$/, '') || '/';
  return RUTAS_MAPA.has(normalizada);
}

export function esRutaOficinaIa(pathname: string): boolean {
  const normalizada = pathname.replace(/\/+$/, '') || '/';
  return RUTAS_OFICINA_IA.has(normalizada);
}

export function navegarA(ruta: string): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname === ruta) return;
  window.history.pushState({}, '', ruta);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export function extraerProductoDesdeUrl(
  pathname?: string,
  search?: string
): { slug: string | null; talla?: string; color?: string; vistaCompra: boolean } {
  const pathActual =
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const searchActual =
    search ?? (typeof window !== 'undefined' ? window.location.search : '');

  const params = new URLSearchParams(searchActual);
  const talla = params.get('talla')?.trim() || undefined;
  const color = params.get('color')?.trim() || undefined;
  const esVistaCompraExplicita = params.get('vista')?.trim().toLowerCase() === 'compra';

  const matchRuta = pathActual.match(/^\/producto\/([^/?#]+)\/?$/i);
  if (matchRuta && matchRuta[1]) {
    let slugResuelto: string | null = null;
    try {
      slugResuelto = decodeURIComponent(matchRuta[1]).trim() || null;
    } catch {
      slugResuelto = matchRuta[1].trim() || null;
    }
    return {
      slug: slugResuelto,
      talla,
      color,
      vistaCompra: Boolean(slugResuelto && (esVistaCompraExplicita || true)),
    };
  }

  const slugQuery = params.get('producto')?.trim() || null;
  return {
    slug: slugQuery,
    talla: slugQuery ? talla : undefined,
    color: slugQuery ? color : undefined,
    vistaCompra: Boolean(slugQuery),
  };
}

export function construirRutaProducto(
  slug: string,
  opciones?: { talla?: string; color?: string; preservarAtribucion?: boolean; vistaCompra?: boolean }
): string {
  const params = new URLSearchParams();

  if (opciones?.preservarAtribucion && typeof window !== 'undefined') {
    const actuales = new URLSearchParams(window.location.search);
    for (const clave of PARAMETROS_ATRIBUCION) {
      const val = actuales.get(clave)?.trim();
      if (val) params.set(clave, val);
    }
  }

  if (opciones?.talla?.trim()) {
    params.set('talla', opciones.talla.trim());
  }
  if (opciones?.color?.trim()) {
    params.set('color', opciones.color.trim());
  }
  if (opciones?.vistaCompra) {
    params.set('vista', 'compra');
  }

  const qs = params.toString();
  return `/producto/${encodeURIComponent(slug)}${qs ? `?${qs}` : ''}`;
}

export function construirUrlPublicaProducto(
  slug: string,
  opciones?: { talla?: string; color?: string }
): string {
  const origen =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://cruda-kappa.vercel.app';
  return `${origen}${construirRutaProducto(slug, {
    talla: opciones?.talla,
    color: opciones?.color,
    preservarAtribucion: false,
  })}`;
}

export function sincronizarUrlProducto(
  slug: string | null,
  opciones?: { talla?: string; color?: string; reemplazar?: boolean; vistaCompra?: boolean }
): void {
  if (typeof window === 'undefined') return;
  const actual = `${window.location.pathname}${window.location.search}`;

  if (slug) {
    const destino = construirRutaProducto(slug, {
      talla: opciones?.talla,
      color: opciones?.color,
      preservarAtribucion: true,
      vistaCompra: opciones?.vistaCompra,
    });
    if (actual === destino) return;
    if (opciones?.reemplazar) {
      window.history.replaceState({}, '', destino);
    } else {
      window.history.pushState({}, '', destino);
    }
    return;
  }

  const params = new URLSearchParams(window.location.search);
  params.delete('producto');
  params.delete('talla');
  params.delete('color');
  params.delete('vista');
  const qs = params.toString();
  const basePath = /^\/producto\//i.test(window.location.pathname)
    ? '/'
    : window.location.pathname || '/';
  const destino = `${basePath}${qs ? `?${qs}` : ''}`;
  if (actual === destino) return;
  window.history.replaceState({}, '', destino);
}

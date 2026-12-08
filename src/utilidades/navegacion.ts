export const RUTAS_MAPA = new Set(['/mapa', '/arquitectura', '/sistema', '/ecosistema']);

export function esRutaMapa(pathname: string): boolean {
  const normalizada = pathname.replace(/\/+$/, '') || '/';
  return RUTAS_MAPA.has(normalizada);
}

export function navegarA(ruta: string): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname === ruta) return;
  window.history.pushState({}, '', ruta);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'auto' });
}

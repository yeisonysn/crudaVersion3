function copiaLegacy(texto: string): boolean {
  if (typeof document === 'undefined') return false;
  const focoPrevio = document.activeElement as HTMLElement | null;
  const campo = document.createElement('textarea');
  campo.value = texto;
  campo.setAttribute('readonly', '');
  campo.style.cssText = 'position:fixed;inset-block-start:0;opacity:0;pointer-events:none';
  document.body.append(campo);
  campo.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    campo.remove();
    focoPrevio?.focus?.({ preventScroll: true });
  }
}

export async function copiarTextoAlPortapapeles(texto: string): Promise<boolean> {
  if (!texto) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Fallback controlado si el contexto o permiso bloquea Async Clipboard
  }
  return copiaLegacy(texto);
}

export function soportaCompartirNativo(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export function esDispositivoMovilTactil(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const punteroGrueso = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const uaMovil = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  return punteroGrueso || uaMovil;
}

export function debeUsarHojaNativaCompartir(): boolean {
  return soportaCompartirNativo() && esDispositivoMovilTactil();
}

export function construirUrlCompartirWhatsapp(texto: string, url: string): string {
  const cuerpo = texto.trim() ? `${texto.trim()}\n${url}` : url;
  return `https://wa.me/?text=${encodeURIComponent(cuerpo)}`;
}

export function construirUrlCompartirFacebook(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}

export async function compartirEnlaceProducto(params: {
  url: string;
  titulo: string;
  texto: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (soportaCompartirNativo()) {
    try {
      await navigator.share({
        title: params.titulo,
        text: params.texto,
        url: params.url,
      });
      return 'shared';
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Si navigator.share falla por soporte parcial en escritorio, caer a copiar enlace
    }
  }

  const copiado = await copiarTextoAlPortapapeles(params.url);
  return copiado ? 'copied' : 'failed';
}

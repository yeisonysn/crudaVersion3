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

export async function compartirEnlaceProducto(params: {
  url: string;
  titulo: string;
  texto: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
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

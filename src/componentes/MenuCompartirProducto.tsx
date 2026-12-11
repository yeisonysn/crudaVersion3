import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ExternalLink, Link2, MessageSquare, Share2 } from 'lucide-react';
import {
  construirUrlCompartirFacebook,
  construirUrlCompartirWhatsapp,
  copiarTextoAlPortapapeles,
  debeUsarHojaNativaCompartir,
  soportaCompartirNativo,
} from '../utilidades/compartir';
import { IconoFacebook, IconoInstagram } from './IconosRedes';

export interface PropiedadesMenuCompartirProducto {
  url: string;
  titulo: string;
  texto: string;
  nombreProducto: string;
  variante?: 'boton' | 'icono';
  tema?: 'claro' | 'oscuro';
  usarPortal?: boolean;
  notificar?: (mensaje: string) => void;
}

export const MenuCompartirProducto: React.FC<PropiedadesMenuCompartirProducto> = ({
  url,
  titulo,
  texto,
  nombreProducto,
  variante = 'boton',
  tema = 'claro',
  usarPortal = false,
  notificar,
}) => {
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const timerFeedbackRef = useRef<number | null>(null);
  const ultimoAnuncioRef = useRef<string>('');

  const [abierto, setAbierto] = useState<boolean>(false);
  const [copiadoOk, setCopiadoOk] = useState<boolean>(false);
  const [anuncioEstado, setAnuncioEstado] = useState<string>('');
  const [coordsPortal, setCoordsPortal] = useState<{
    top: number;
    left: number;
    abrirArriba: boolean;
  } | null>(null);

  const esClaro = tema === 'claro';
  const tieneNativo = soportaCompartirNativo();
  const soloNativoMovil = debeUsarHojaNativaCompartir();

  useEffect(() => {
    return () => {
      if (timerFeedbackRef.current) window.clearTimeout(timerFeedbackRef.current);
    };
  }, []);

  useEffect(() => {
    setAbierto(false);
    setCopiadoOk(false);
    setAnuncioEstado('');
  }, [url]);

  const anunciarResultado = (esExito: boolean, mensaje: string, toastMensaje?: string) => {
    if (timerFeedbackRef.current) window.clearTimeout(timerFeedbackRef.current);
    const anuncio = mensaje === ultimoAnuncioRef.current ? `${mensaje}\u00A0` : mensaje;
    ultimoAnuncioRef.current = mensaje;
    setCopiadoOk(esExito);
    setAnuncioEstado(anuncio);
    notificar?.(toastMensaje || mensaje);
    timerFeedbackRef.current = window.setTimeout(() => {
      setCopiadoOk(false);
      setAnuncioEstado('');
    }, 2200);
  };

  const abrirMenuDesplegable = () => {
    if (usarPortal && triggerRef.current && typeof window !== 'undefined') {
      const rect = triggerRef.current.getBoundingClientRect();
      const anchoMenu = 240;
      const altoEstimado = 250;
      const espacioAbajo = window.innerHeight - rect.bottom;
      const abrirArriba = espacioAbajo < altoEstimado && rect.top > altoEstimado;
      const leftRaw = rect.right - anchoMenu;
      const left = Math.max(8, Math.min(leftRaw, window.innerWidth - anchoMenu - 8));
      const top = abrirArriba ? Math.max(8, rect.top - 6) : Math.min(window.innerHeight - 8, rect.bottom + 6);
      setCoordsPortal({ top, left, abrirArriba });
    }
    setAbierto(true);
  };

  const cerrarMenu = (devolverFoco = false) => {
    setAbierto(false);
    if (devolverFoco) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!abierto) return;

    const manejarPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setAbierto(false);
    };

    const manejarKeyDownCaptura = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cerrarMenu(true);
      }
    };

    const cerrarPorMovimiento = () => {
      setAbierto(false);
    };

    document.addEventListener('pointerdown', manejarPointerDown);
    window.addEventListener('keydown', manejarKeyDownCaptura, true);
    if (usarPortal) {
      window.addEventListener('scroll', cerrarPorMovimiento, true);
      window.addEventListener('resize', cerrarPorMovimiento);
    }

    return () => {
      document.removeEventListener('pointerdown', manejarPointerDown);
      window.removeEventListener('keydown', manejarKeyDownCaptura, true);
      if (usarPortal) {
        window.removeEventListener('scroll', cerrarPorMovimiento, true);
        window.removeEventListener('resize', cerrarPorMovimiento);
      }
    };
  }, [abierto, usarPortal]);

  const manejarKeyDownMenu = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[data-share-item]') || []
    );
    if (items.length === 0) return;

    const actualIdx = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(actualIdx + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(actualIdx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      setAbierto(false);
    }
  };

  const dispararHojaNativa = async (): Promise<'shared' | 'cancelled' | 'error'> => {
    if (!tieneNativo) return 'error';
    try {
      await navigator.share({ title: titulo, text: texto, url });
      return 'shared';
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      return 'error';
    }
  };

  const manejarClickTrigger = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (soloNativoMovil) {
      const res = await dispararHojaNativa();
      if (res === 'shared') {
        anunciarResultado(true, 'Enlace compartido');
        return;
      }
      if (res === 'cancelled') return;
    }

    if (abierto) {
      cerrarMenu(false);
    } else {
      abrirMenuDesplegable();
    }
  };

  const manejarCopiarEnlace = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const ok = await copiarTextoAlPortapapeles(url);
    cerrarMenu(true);
    if (ok) {
      anunciarResultado(
        true,
        'Enlace copiado',
        `Enlace de "${nombreProducto}" copiado al portapapeles.`
      );
    } else {
      anunciarResultado(false, 'No se pudo copiar');
    }
  };

  const manejarInstagram = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const ok = await copiarTextoAlPortapapeles(url);
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
    cerrarMenu(true);
    if (ok) {
      anunciarResultado(
        true,
        'Copiado para Instagram',
        'Enlace copiado — pégalo en tu DM o Historia de Instagram.'
      );
    } else {
      anunciarResultado(false, 'No se pudo copiar');
    }
  };

  const manejarMasOpcionesNativas = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    cerrarMenu(false);
    const res = await dispararHojaNativa();
    if (res === 'shared') {
      anunciarResultado(true, 'Enlace compartido');
    }
  };

  const clasePanel = esClaro
    ? 'bg-[#FDFCFA] border-[#111313] text-[#191B1B] shadow-2xl'
    : 'bg-[#141718] border-[#B6A17E]/50 text-[#F1F0EB] shadow-2xl';
  const claseItem = esClaro
    ? 'hover:bg-[#EAE5DC]/70 focus-visible:bg-[#EAE5DC] text-[#191B1B]'
    : 'hover:bg-[#1E2223] focus-visible:bg-[#1E2223] text-[#F1F0EB]';
  const claseSubtitulo = esClaro ? 'text-[#706F6A]' : 'text-[#A7A7A2]';
  const claseBorde = esClaro ? 'border-[#EAE5DC]' : 'border-[#2A2E30]';

  const contenidoMenu = abierto ? (
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      aria-label={`Opciones para compartir ${nombreProducto}`}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={manejarKeyDownMenu}
      style={
        usarPortal && coordsPortal
          ? {
              position: 'fixed',
              top: coordsPortal.top,
              left: coordsPortal.left,
              transform: coordsPortal.abrirArriba ? 'translateY(-100%)' : undefined,
              zIndex: 60,
            }
          : undefined
      }
      className={`${
        usarPortal ? 'w-60' : 'absolute left-0 top-full mt-1.5 z-40 w-60'
      } border ${clasePanel} p-1.5 font-sans`}
    >
      <div className={`px-2.5 py-1.5 border-b ${claseBorde} mb-1 flex items-center justify-between`}>
        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#B6A17E] font-semibold">
          Compartir pieza
        </span>
        <span className={`font-mono text-[9px] truncate max-w-[110px] ${claseSubtitulo}`}>
          {nombreProducto}
        </span>
      </div>

      <a
        href={construirUrlCompartirWhatsapp(texto, url)}
        target="_blank"
        rel="noopener noreferrer"
        role="menuitem"
        data-share-item
        onClick={() => cerrarMenu(false)}
        className={`w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors outline-none ${claseItem}`}
      >
        <span className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-full bg-[#25D366]/15 border border-[#25D366]/40 flex items-center justify-center shrink-0">
            <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" aria-hidden="true" />
          </span>
          <span className="font-medium">WhatsApp</span>
        </span>
        <ExternalLink className={`w-3 h-3 ${claseSubtitulo}`} aria-hidden="true" />
      </a>

      <a
        href={construirUrlCompartirFacebook(url)}
        target="_blank"
        rel="noopener noreferrer"
        role="menuitem"
        data-share-item
        onClick={() => cerrarMenu(false)}
        className={`w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors outline-none ${claseItem}`}
      >
        <span className="flex items-center gap-2.5">
          <span className="w-6 h-6 flex items-center justify-center shrink-0">
            <IconoFacebook className="w-5 h-5" />
          </span>
          <span className="font-medium">Facebook</span>
        </span>
        <ExternalLink className={`w-3 h-3 ${claseSubtitulo}`} aria-hidden="true" />
      </a>

      <button
        type="button"
        role="menuitem"
        data-share-item
        onClick={manejarInstagram}
        className={`w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors outline-none ${claseItem}`}
      >
        <span className="flex items-center gap-2.5">
          <span className="w-6 h-6 flex items-center justify-center shrink-0">
            <IconoInstagram className="w-5 h-5" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-medium">Instagram</span>
            <span className={`font-mono text-[9px] ${claseSubtitulo}`}>
              Copia link para DM / Story
            </span>
          </span>
        </span>
        <ExternalLink className={`w-3 h-3 shrink-0 ${claseSubtitulo}`} aria-hidden="true" />
      </button>

      <hr className={`my-1 border-0 border-t ${claseBorde}`} aria-hidden="true" />

      <button
        type="button"
        role="menuitem"
        data-share-item
        onClick={manejarCopiarEnlace}
        className={`w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors outline-none ${claseItem}`}
      >
        <span className="flex items-center gap-2.5">
          <span
            className={`w-6 h-6 border ${claseBorde} flex items-center justify-center shrink-0`}
          >
            {copiadoOk ? (
              <Check className="w-3.5 h-3.5 text-[#B6A17E]" aria-hidden="true" />
            ) : (
              <Link2 className="w-3.5 h-3.5 text-[#B6A17E]" aria-hidden="true" />
            )}
          </span>
          <span className="font-medium">{copiadoOk ? 'Enlace copiado' : 'Copiar enlace'}</span>
        </span>
      </button>

      {tieneNativo && !soloNativoMovil && (
        <button
          type="button"
          role="menuitem"
          data-share-item
          onClick={manejarMasOpcionesNativas}
          className={`w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors outline-none ${claseItem}`}
        >
          <span className="flex items-center gap-2.5">
            <span
              className={`w-6 h-6 border ${claseBorde} flex items-center justify-center shrink-0`}
            >
              <Share2 className="w-3.5 h-3.5 text-[#8C7A5E]" aria-hidden="true" />
            </span>
            <span className="font-medium">Más opciones del dispositivo…</span>
          </span>
        </button>
      )}
    </div>
  ) : null;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="relative inline-flex items-center gap-2"
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={manejarClickTrigger}
        aria-haspopup={soloNativoMovil ? undefined : 'menu'}
        aria-expanded={soloNativoMovil ? undefined : abierto}
        aria-controls={soloNativoMovil || !abierto ? undefined : menuId}
        aria-label={variante === 'icono' ? `Compartir ${nombreProducto}` : undefined}
        title={`Compartir ${nombreProducto}`}
        className={
          variante === 'boton'
            ? `min-h-[32px] px-3 py-1.5 border font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors ${
                abierto || copiadoOk
                  ? 'border-[#111313] bg-[#111313] text-[#FDFCFA]'
                  : 'border-[#EAE5DC] bg-[#FAF8F5] hover:border-[#111313] text-[#191B1B]'
              }`
            : `min-w-[28px] min-h-[28px] p-1.5 border transition-colors ${
                abierto || copiadoOk
                  ? 'border-[#B6A17E] bg-[#B6A17E]/20 text-[#B6A17E]'
                  : 'border-[#2A2E30] hover:border-[#B6A17E] text-[#A7A7A2] hover:text-[#B6A17E]'
              }`
        }
      >
        {copiadoOk ? (
          <Check className="w-3.5 h-3.5 text-[#B6A17E]" aria-hidden="true" />
        ) : (
          <Share2
            className={`w-3.5 h-3.5 ${variante === 'boton' ? (abierto ? 'text-[#B6A17E]' : 'text-[#8C7A5E]') : ''}`}
            aria-hidden="true"
          />
        )}
        {variante === 'boton' && (
          <>
            <span>{copiadoOk ? 'Enlace listo' : 'Compartir'}</span>
            {!soloNativoMovil && (
              <ChevronDown
                className={`w-3 h-3 transition-transform ${abierto ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            )}
          </>
        )}
      </button>

      <span
        role="status"
        className={
          variante === 'boton'
            ? 'font-mono text-[10px] text-[#8C7A5E] min-h-[16px]'
            : 'sr-only'
        }
      >
        {anuncioEstado}
      </span>

      {contenidoMenu &&
        (usarPortal && typeof document !== 'undefined'
          ? createPortal(contenidoMenu, document.body)
          : contenidoMenu)}
    </div>
  );
};

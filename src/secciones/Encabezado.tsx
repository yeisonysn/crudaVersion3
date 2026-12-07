import React, { useState } from 'react';
import { Menu, MessageSquare, ShoppingBag, Sparkles, X } from 'lucide-react';
import {
  FACEBOOK_NOMBRE,
  FACEBOOK_URL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
} from '../../compartido/constantes';
import { IconoFacebook, IconoInstagram } from '../componentes/IconosRedes';
import { construirEnlaceWhatsapp } from '../utilidades/formato';

interface PropiedadesEncabezado {
  cantidadCarrito: number;
  alAbrirChatIa: () => void;
  alAbrirCarrito: () => void;
}

export const Encabezado: React.FC<PropiedadesEncabezado> = ({
  cantidadCarrito,
  alAbrirChatIa,
  alAbrirCarrito,
}) => {
  const [menuMovilAbierto, setMenuMovilAbierto] = useState<boolean>(false);

  return (
    <header className="sticky top-0 z-40 bg-[#111313]/90 backdrop-blur-md border-b border-[#292B2B]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between">
        <a href="#" className="flex items-center gap-3.5 group">
          <span className="font-sans text-lg sm:text-[19px] tracking-[0.34em] font-semibold uppercase text-[#F1F0EB] group-hover:text-[#B6A17E] transition-colors">
            CRUDA
          </span>
          <span className="hidden sm:inline-block font-mono text-[10px] uppercase tracking-[0.18em] text-[#A7A7A2] pl-3.5 border-l border-[#292B2B]">
            Objetos en Concreto
          </span>
        </a>

        <nav className="hidden md:flex items-center space-x-8 font-sans text-[12px] font-medium uppercase tracking-[0.12em] text-[#A7A7A2]">
          <a
            href="#visualizador-3d"
            className="hover:text-white transition-colors flex items-center gap-1.5 text-[#B6A17E]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Explorar 3D</span>
          </a>
          <a href="#coleccion" className="hover:text-white transition-colors">
            Catálogo
          </a>
          <a href="#fabricacion" className="hover:text-white transition-colors">
            Fabricación
          </a>
          <a href="#contacto" className="hover:text-white transition-colors">
            Contacto
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <div className="hidden lg:flex items-center gap-1.5 mr-1">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Instagram oficial ${INSTAGRAM_HANDLE}`}
              title={`Instagram ${INSTAGRAM_HANDLE}`}
              className="group w-8 h-8 border border-[#292B2B] bg-[#141718] flex items-center justify-center brand-glow-instagram"
            >
              <IconoInstagram className="w-4 h-4 transition-transform duration-300 group-hover:scale-105" />
            </a>
            <a
              href={FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Facebook oficial ${FACEBOOK_NOMBRE}`}
              title={`Facebook ${FACEBOOK_NOMBRE}`}
              className="group w-8 h-8 border border-[#292B2B] bg-[#141718] flex items-center justify-center brand-glow-facebook"
            >
              <IconoFacebook className="w-4 h-4 transition-transform duration-300 group-hover:scale-105" />
            </a>
          </div>

          <button
            type="button"
            onClick={alAbrirChatIa}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#3A3D3D] bg-[#1A1D1D] text-[#F1F0EB] hover:bg-[#B6A17E] hover:text-[#111313] font-sans text-[11px] font-medium uppercase tracking-[0.1em] transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#B6A17E]" />
            <span className="hidden sm:inline">Asesor IA</span>
          </button>

          <a
            href={construirEnlaceWhatsapp('Hola CRUDA, deseo información sobre sus materas de concreto.')}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#292B2B] hover:border-[#B6A17E] text-[#F1F0EB] font-sans text-[11px] font-medium uppercase tracking-[0.1em] transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" />
            <span>WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={alAbrirCarrito}
            className="relative p-2.5 border border-[#B6A17E] bg-[#B6A17E] text-[#111313] hover:bg-[#C7B390] transition-colors"
            aria-label="Abrir carrito de compras"
          >
            <ShoppingBag className="w-4 h-4" />
            {cantidadCarrito > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-[#D95D24] text-white font-mono text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {cantidadCarrito}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMenuMovilAbierto((prev) => !prev)}
            aria-expanded={menuMovilAbierto}
            aria-label={menuMovilAbierto ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
            className="md:hidden p-2 border border-[#292B2B] hover:border-[#B6A17E] bg-[#141718] text-[#F1F0EB] transition-colors"
          >
            {menuMovilAbierto ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {menuMovilAbierto && (
        <div className="md:hidden border-t border-[#292B2B] bg-[#141718] px-4 py-4 space-y-4">
          <nav className="flex flex-col space-y-2.5 font-sans text-xs font-medium uppercase tracking-[0.12em] text-[#A7A7A2]">
            <a
              href="#visualizador-3d"
              onClick={() => setMenuMovilAbierto(false)}
              className="py-1.5 text-[#B6A17E] hover:text-white flex items-center gap-2 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Explorar 3D</span>
            </a>
            <a
              href="#coleccion"
              onClick={() => setMenuMovilAbierto(false)}
              className="py-1.5 hover:text-white transition-colors"
            >
              Catálogo
            </a>
            <a
              href="#fabricacion"
              onClick={() => setMenuMovilAbierto(false)}
              className="py-1.5 hover:text-white transition-colors"
            >
              Fabricación
            </a>
            <a
              href="#contacto"
              onClick={() => setMenuMovilAbierto(false)}
              className="py-1.5 hover:text-white transition-colors"
            >
              Contacto
            </a>
          </nav>

          <div className="pt-3 border-t border-[#292B2B] flex items-center justify-between gap-3">
            <a
              href={construirEnlaceWhatsapp('Hola CRUDA, deseo información sobre sus materas de concreto.')}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuMovilAbierto(false)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 border border-[#25D366]/50 bg-[#25D366]/10 text-[#F1F0EB] font-sans text-[11px] font-medium uppercase tracking-[0.1em]"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#25D366]" />
              <span>WhatsApp</span>
            </a>

            <div className="flex items-center gap-2">
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram oficial ${INSTAGRAM_HANDLE}`}
                className="group w-9 h-9 border border-[#292B2B] bg-[#111313] flex items-center justify-center brand-glow-instagram"
              >
                <IconoInstagram className="w-[18px] h-[18px] transition-transform duration-300 group-hover:scale-105" />
              </a>
              <a
                href={FACEBOOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Facebook oficial ${FACEBOOK_NOMBRE}`}
                className="group w-9 h-9 border border-[#292B2B] bg-[#111313] flex items-center justify-center brand-glow-facebook"
              >
                <IconoFacebook className="w-[18px] h-[18px] transition-transform duration-300 group-hover:scale-105" />
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

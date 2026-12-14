import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, MessageSquare, Search, ShoppingBag, Sparkles, X } from 'lucide-react';
import {
  FACEBOOK_NOMBRE,
  FACEBOOK_URL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
} from '../../compartido/constantes';
import { IconoFacebook, IconoInstagram } from '../componentes/IconosRedes';
import { construirEnlaceWhatsapp } from '../utilidades/formato';

const COLECCIONES_MENU = [
  'Serie Monolítica',
  'Serie Facetada',
  'Terrazo Andino',
  'Serie Biomórfica',
] as const;

interface PropiedadesEncabezado {
  cantidadCarrito: number;
  busquedaCatalogo: string;
  alCambiarBusqueda: (valor: string) => void;
  alSeleccionarColeccion: (coleccion: string) => void;
  alAbrirChatIa: () => void;
  alAbrirCarrito: () => void;
}

export const Encabezado: React.FC<PropiedadesEncabezado> = ({
  cantidadCarrito,
  busquedaCatalogo,
  alCambiarBusqueda,
  alSeleccionarColeccion,
  alAbrirChatIa,
  alAbrirCarrito,
}) => {
  const [menuMovilAbierto, setMenuMovilAbierto] = useState<boolean>(false);
  const [buscadorAbierto, setBuscadorAbierto] = useState<boolean>(false);
  const [dropdownColecciones, setDropdownColecciones] = useState<boolean>(false);
  const inputBuscadorRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (buscadorAbierto) {
      inputBuscadorRef.current?.focus();
    }
  }, [buscadorAbierto]);

  useEffect(() => {
    const cerrarAlClickFuera = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownColecciones(false);
      }
    };
    document.addEventListener('mousedown', cerrarAlClickFuera);
    return () => document.removeEventListener('mousedown', cerrarAlClickFuera);
  }, []);

  const irACatalogoConBusqueda = (e: React.FormEvent) => {
    e.preventDefault();
    const sec = document.getElementById('coleccion');
    sec?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-[#111110]/92 backdrop-blur-md border-b border-[#262421]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        <a href="#" className="flex items-center gap-3 group shrink-0">
          <span className="font-sans text-lg sm:text-[19px] tracking-[0.38em] font-medium uppercase text-[#F3F0EA] group-hover:text-[#D2BC9B] transition-colors">
            CRUDA
          </span>
        </a>

        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center space-x-8 font-sans text-[11px] font-medium uppercase tracking-[0.16em] text-[#A8A298]"
        >
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setDropdownColecciones((prev) => !prev)}
              aria-expanded={dropdownColecciones}
              className="inline-flex items-center gap-1 hover:text-[#F3F0EA] transition-colors py-2 uppercase tracking-[0.16em]"
            >
              <span>Colecciones</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${dropdownColecciones ? 'rotate-180 text-[#D2BC9B]' : ''}`} />
            </button>

            {dropdownColecciones && (
              <div className="absolute left-0 top-full mt-1 w-56 bg-[#191919] border border-[#2D2A26] shadow-2xl py-2 z-50">
                <a
                  href="#colecciones"
                  onClick={() => setDropdownColecciones(false)}
                  className="block px-4 py-2 text-[11px] uppercase tracking-[0.12em] text-[#D2BC9B] hover:bg-[#22211E] transition-colors border-b border-[#262421]"
                >
                  Ver todas las colecciones
                </a>
                {COLECCIONES_MENU.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => {
                      alSeleccionarColeccion(col);
                      setDropdownColecciones(false);
                    }}
                    className="w-full text-left px-4 py-2 text-[11px] normal-case tracking-wide text-[#E5E0D6] hover:bg-[#22211E] hover:text-[#D2BC9B] transition-colors"
                  >
                    {col}
                  </button>
                ))}
              </div>
            )}
          </div>

          <a href="#coleccion" className="hover:text-[#F3F0EA] transition-colors">
            Catálogo
          </a>

          <a
            href="#visualizador-3d"
            className="hover:text-[#D2BC9B] transition-colors flex items-center gap-1.5 text-[#D2BC9B]"
          >
            <span>Visor 3D</span>
          </a>

          <a href="#contacto" className="hover:text-[#F3F0EA] transition-colors">
            Contacto
          </a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Buscador compacto */}
          <div className="hidden sm:flex items-center">
            {buscadorAbierto ? (
              <form onSubmit={irACatalogoConBusqueda} className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-[#A8A298] absolute left-2.5 pointer-events-none" />
                <input
                  ref={inputBuscadorRef}
                  type="search"
                  value={busquedaCatalogo}
                  onChange={(e) => {
                    alCambiarBusqueda(e.target.value);
                  }}
                  placeholder="Buscar matera..."
                  aria-label="Buscar materas en el catálogo"
                  className="w-40 lg:w-52 bg-[#191919] border border-[#33302B] focus:border-[#D2BC9B] text-[#F3F0EA] placeholder-[#78736A] text-xs pl-8 pr-7 py-1.5 rounded-[3px] outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => {
                    alCambiarBusqueda('');
                    setBuscadorAbierto(false);
                  }}
                  aria-label="Cerrar buscador"
                  className="absolute right-2 text-[#78736A] hover:text-[#F3F0EA]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setBuscadorAbierto(true)}
                aria-label="Abrir buscador"
                title="Buscar en el catálogo"
                className="w-9 h-9 flex items-center justify-center text-[#C8C2B8] hover:text-[#D2BC9B] transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={alAbrirChatIa}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 border border-[#2D2A26] bg-[#191919] text-[#E5E0D6] hover:border-[#D2BC9B] hover:text-[#D2BC9B] font-sans text-[11px] font-medium tracking-[0.08em] uppercase rounded-[3px] transition-colors"
            title="Asesoría inteligente CRUDA"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D2BC9B]" />
            <span className="hidden lg:inline">Asesoría</span>
          </button>

          <button
            type="button"
            onClick={alAbrirCarrito}
            className="relative w-9 h-9 flex items-center justify-center text-[#F3F0EA] hover:text-[#D2BC9B] transition-colors"
            aria-label="Abrir carrito de compras"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            {cantidadCarrito > 0 && (
              <span className="absolute top-0.5 right-0 bg-[#D2BC9B] text-[#111110] font-mono text-[10px] font-bold min-w-[17px] h-[17px] px-1 rounded-full flex items-center justify-center">
                {cantidadCarrito}
              </span>
            )}
          </button>

          <a
            href={construirEnlaceWhatsapp('Hola CRUDA, deseo información sobre sus materas de concreto.')}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 border border-[#33302B] bg-[#191919] hover:border-[#D2BC9B] text-[#F3F0EA] font-sans text-[11px] font-medium tracking-[0.06em] rounded-[3px] transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#D2BC9B]" />
            <span>WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => setMenuMovilAbierto((prev) => !prev)}
            aria-expanded={menuMovilAbierto}
            aria-label={menuMovilAbierto ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
            className="md:hidden p-2 border border-[#2D2A26] hover:border-[#D2BC9B] bg-[#191919] text-[#F3F0EA] rounded-[3px] transition-colors"
          >
            {menuMovilAbierto ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {menuMovilAbierto && (
        <div className="md:hidden border-t border-[#262421] bg-[#161614] px-4 py-4 space-y-4">
          <form onSubmit={irACatalogoConBusqueda} className="relative">
            <Search className="w-3.5 h-3.5 text-[#A8A298] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={busquedaCatalogo}
              onChange={(e) => alCambiarBusqueda(e.target.value)}
              placeholder="Buscar matera o colección..."
              aria-label="Buscar materas en el catálogo"
              className="w-full bg-[#111110] border border-[#2D2A26] focus:border-[#D2BC9B] text-[#F3F0EA] placeholder-[#78736A] text-xs pl-9 pr-3 py-2.5 rounded-[3px] outline-none"
            />
          </form>

          <nav className="flex flex-col space-y-2.5 font-sans text-xs font-medium uppercase tracking-[0.14em] text-[#A8A298]">
            <a
              href="#colecciones"
              onClick={() => setMenuMovilAbierto(false)}
              className="py-1.5 hover:text-[#F3F0EA] transition-colors"
            >
              Colecciones
            </a>
            <a
              href="#coleccion"
              onClick={() => setMenuMovilAbierto(false)}
              className="py-1.5 hover:text-[#F3F0EA] transition-colors"
            >
              Catálogo
            </a>
            <a
              href="#visualizador-3d"
              onClick={() => setMenuMovilAbierto(false)}
              className="py-1.5 text-[#D2BC9B] hover:text-[#F3F0EA] flex items-center gap-2 transition-colors"
            >
              <span>Visor 3D &amp; AR</span>
            </a>
            <a
              href="#contacto"
              onClick={() => setMenuMovilAbierto(false)}
              className="py-1.5 hover:text-[#F3F0EA] transition-colors"
            >
              Contacto
            </a>
          </nav>

          <div className="pt-3 border-t border-[#262421] flex items-center justify-between gap-3">
            <a
              href={construirEnlaceWhatsapp('Hola CRUDA, deseo información sobre sus materas de concreto.')}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuMovilAbierto(false)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 border border-[#D2BC9B]/50 bg-[#D2BC9B]/10 text-[#F3F0EA] font-sans text-[11px] font-medium uppercase tracking-[0.1em] rounded-[3px]"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#D2BC9B]" />
              <span>WhatsApp</span>
            </a>

            <div className="flex items-center gap-2">
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram oficial ${INSTAGRAM_HANDLE}`}
                className="group w-9 h-9 border border-[#2D2A26] bg-[#111110] flex items-center justify-center rounded-[3px]"
              >
                <IconoInstagram className="w-[18px] h-[18px]" />
              </a>
              <a
                href={FACEBOOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Facebook oficial ${FACEBOOK_NOMBRE}`}
                className="group w-9 h-9 border border-[#2D2A26] bg-[#111110] flex items-center justify-center rounded-[3px]"
              >
                <IconoFacebook className="w-[18px] h-[18px]" />
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

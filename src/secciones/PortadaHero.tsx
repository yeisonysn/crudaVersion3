import React, { useRef } from 'react';
import { ArrowRight, Box, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { usarZoomHero } from '../hooks/usarZoomHero';

export const PortadaHero: React.FC = () => {
  const seccionRef = useRef<HTMLElement>(null);
  const imagenFondoRef = useRef<HTMLImageElement>(null);

  usarZoomHero(seccionRef, imagenFondoRef);

  return (
    <section
      ref={seccionRef}
      className="relative min-h-[580px] sm:min-h-[650px] flex items-center bg-[#172A38] text-[#FDFCFA] overflow-hidden border-b border-[#2C3B42]"
    >
      <img
        ref={imagenFondoRef}
        src="/hero-materas.jpg"
        alt="Colección de materas en concreto pigmentado CRUDA"
        className="absolute inset-0 w-full h-full object-cover object-right opacity-90 will-change-transform origin-[70%_50%]"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#172A38] via-[#172A38]/90 lg:via-[#172A38]/75 to-transparent"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#11161A]/80 via-transparent to-[#172A38]/40"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 w-full">
        <div className="max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-sm border border-white/20 text-[#D5DFE5] font-mono text-[10px] uppercase tracking-[0.2em]">
            <span>Concreto UHPC &amp; Diseño de Materas</span>
          </div>

          <h1 className="font-serif text-[44px] sm:text-6xl lg:text-[74px] leading-[0.98] tracking-[-0.025em] font-normal text-white">
            Materas de concreto para <em className="italic">habitar el espacio.</em>
          </h1>

          <p className="font-sans text-[15px] sm:text-[17px] text-[#D5DFE5] max-w-xl font-normal leading-[1.65] tracking-[-0.005em]">
            Materas de ultra alto rendimiento moldeadas con pureza geométrica, textura pétrea mate y sellado hidrófugo integral. Diseñadas y fabricadas en Colombia.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <a
              href="#visualizador-3d"
              className="px-7 py-3.5 bg-[#D95D24] hover:bg-[#BF4E1B] text-white font-sans text-[12px] uppercase tracking-[0.12em] font-semibold transition-colors flex items-center gap-2 shadow-lg"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Explorar en 3D / STL</span>
            </a>

            <a
              href="#coleccion"
              className="px-6 py-3.5 border border-white/35 hover:bg-white hover:text-[#172A38] font-sans text-[12px] uppercase tracking-[0.12em] font-medium transition-colors flex items-center gap-2 text-white backdrop-blur-sm"
            >
              <span>Ver Colección</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="pt-8 grid grid-cols-1 sm:grid-cols-3 gap-5 border-t border-white/15 max-w-xl">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#B6A17E] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <span className="block text-white font-semibold text-xs tracking-wide">Alta Resistencia UHPC</span>
                <span className="text-[11px] text-[#A8B8C2]">&gt; 65 MPa · Uso interior y exterior</span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Box className="w-5 h-5 text-[#B6A17E] shrink-0 mt-0.5 icono-3d-giro" aria-hidden="true" />
              <div>
                <span className="block text-white font-semibold text-xs tracking-wide">Modelos .STL en Vivo</span>
                <span className="text-[11px] text-[#A8B8C2]">Rotación 360° y Realidad Aumentada</span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Truck className="w-5 h-5 text-[#B6A17E] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <span className="block text-white font-semibold text-xs tracking-wide">Diseño Colombiano</span>
                <span className="text-[11px] text-[#A8B8C2]">Envíos asegurados a todo el país</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

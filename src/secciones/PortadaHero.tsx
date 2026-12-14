import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Box, Gem, Truck } from 'lucide-react';
import { usarZoomHero } from '../hooks/usarZoomHero';

const DIAPOSITIVAS_HERO = [
  {
    src: '/hero-materas.jpg',
    alt: 'Matera de concreto CRUDA en ambiente arquitectónico con iluminación cálida',
  },
  {
    src: '/demo-matera-ambiente.jpg',
    alt: 'Matera escultórica CRUDA sobre pedestal de concreto en interior minimalista',
  },
  {
    src: '/bg-interior-warm.jpg',
    alt: 'Colección de materas en concreto UHPC integradas a espacio contemporáneo',
  },
] as const;

export const PortadaHero: React.FC = () => {
  const seccionRef = useRef<HTMLElement>(null);
  const imagenFondoRef = useRef<HTMLImageElement>(null);
  const [indiceSlide, setIndiceSlide] = useState<number>(0);

  usarZoomHero(seccionRef, imagenFondoRef);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndiceSlide((prev) => (prev + 1) % DIAPOSITIVAS_HERO.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);

  const slideActual = DIAPOSITIVAS_HERO[indiceSlide];

  return (
    <section
      ref={seccionRef}
      className="relative min-h-[600px] sm:min-h-[650px] lg:min-h-[700px] flex items-center bg-[#111110] text-[#F3F0EA] overflow-hidden border-b border-[#24221F]"
    >
      <img
        ref={imagenFondoRef}
        src={slideActual.src}
        alt={slideActual.alt}
        className="absolute inset-0 w-full h-full object-cover object-center lg:object-right opacity-80 will-change-transform origin-[68%_50%] transition-opacity duration-700"
      />

      {/* Viñeta editorial cálida y profunda */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#111110] via-[#111110]/85 lg:via-[#111110]/68 to-[#111110]/25"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#111110] via-transparent to-[#111110]/55"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 lg:py-24 w-full">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-12">
          {/* Columna editorial izquierda */}
          <div className="max-w-xl border-l border-[#D2BC9B]/30 pl-5 sm:pl-8 space-y-6">
            <h1 className="font-serif text-[42px] sm:text-[58px] lg:text-[68px] leading-[1.02] tracking-[-0.02em] font-normal text-[#F3F0EA]">
              Diseño <em className="italic font-normal text-[#D2BC9B]">que</em>
              <br />
              da vida a tus
              <br />
              <em className="italic font-normal text-[#D2BC9B]">espacios</em>
            </h1>

            <p className="font-sans text-[15px] sm:text-[17px] text-[#CFC9BE] max-w-md font-light leading-[1.65]">
              Materas de concreto premium, con diseño atemporal.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <a
                href="#coleccion"
                className="px-7 py-3.5 bg-[#D2BC9B] hover:bg-[#E2D0B4] text-[#111110] font-sans text-[12px] tracking-[0.06em] font-semibold rounded-[4px] transition-colors inline-flex items-center gap-2.5 shadow-lg"
              >
                <span>Explorar colección</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <a
                href="#visualizador-3d"
                className="px-6 py-3.5 border border-[#F3F0EA]/25 hover:border-[#D2BC9B] hover:text-[#D2BC9B] text-[#F3F0EA] font-sans text-[12px] tracking-[0.06em] font-medium rounded-[4px] transition-colors inline-flex items-center gap-2 bg-[#111110]/40 backdrop-blur-sm"
              >
                <span>Ver en 3D / AR</span>
              </a>
            </div>

            {/* Indicador de diapositivas */}
            <div className="pt-4 flex items-center gap-4">
              <div className="flex items-center gap-2.5 font-mono text-[11px] text-[#A8A298]">
                <span className="text-[#F3F0EA] font-medium">
                  0{indiceSlide + 1}
                </span>
                <div className="w-20 h-[1px] bg-[#33302B] relative overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 bg-[#D2BC9B] transition-all duration-500"
                    style={{ width: `${((indiceSlide + 1) / DIAPOSITIVAS_HERO.length) * 100}%` }}
                  />
                </div>
                <span>0{DIAPOSITIVAS_HERO.length}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setIndiceSlide((prev) =>
                      (prev - 1 + DIAPOSITIVAS_HERO.length) % DIAPOSITIVAS_HERO.length
                    )
                  }
                  aria-label="Imagen anterior"
                  className="w-7 h-7 rounded-full border border-[#33302B] hover:border-[#D2BC9B] text-[#A8A298] hover:text-[#F3F0EA] flex items-center justify-center transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setIndiceSlide((prev) => (prev + 1) % DIAPOSITIVAS_HERO.length)
                  }
                  aria-label="Siguiente imagen"
                  className="w-7 h-7 rounded-full border border-[#33302B] hover:border-[#D2BC9B] text-[#A8A298] hover:text-[#F3F0EA] flex items-center justify-center transition-colors"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Indicadores discretos de ventajas (columna derecha) */}
          <div className="grid grid-cols-3 lg:grid-cols-1 gap-4 lg:gap-7 lg:text-right border-t lg:border-t-0 border-[#262421] pt-6 lg:pt-0 lg:pr-2">
            <a
              href="#visualizador-3d"
              className="group flex flex-col lg:flex-row-reverse items-start lg:items-center gap-3 text-left lg:text-right"
            >
              <span className="w-10 h-10 rounded-full border border-[#D2BC9B]/30 bg-[#191919]/80 flex items-center justify-center text-[#D2BC9B] group-hover:border-[#D2BC9B] transition-colors shrink-0">
                <Box className="w-4 h-4 icono-3d-giro" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-sans text-xs sm:text-[13px] text-[#F3F0EA] font-medium">
                  Modelo 3D
                </span>
                <span className="block font-sans text-[11px] text-[#A8A298]">
                  interactivo y AR
                </span>
              </div>
            </a>

            <div className="flex flex-col lg:flex-row-reverse items-start lg:items-center gap-3 text-left lg:text-right border-t-0 lg:border-t lg:border-[#262421] lg:pt-6">
              <span className="w-10 h-10 rounded-full border border-[#D2BC9B]/30 bg-[#191919]/80 flex items-center justify-center text-[#D2BC9B] shrink-0">
                <Gem className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-sans text-xs sm:text-[13px] text-[#F3F0EA] font-medium">
                  Acabados
                </span>
                <span className="block font-sans text-[11px] text-[#A8A298]">
                  premium UHPC
                </span>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row-reverse items-start lg:items-center gap-3 text-left lg:text-right border-t-0 lg:border-t lg:border-[#262421] lg:pt-6">
              <span className="w-10 h-10 rounded-full border border-[#D2BC9B]/30 bg-[#191919]/80 flex items-center justify-center text-[#D2BC9B] shrink-0">
                <Truck className="w-4 h-4" aria-hidden="true" />
              </span>
              <div>
                <span className="block font-sans text-xs sm:text-[13px] text-[#F3F0EA] font-medium">
                  Envíos a
                </span>
                <span className="block font-sans text-[11px] text-[#A8A298]">
                  todo Colombia
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

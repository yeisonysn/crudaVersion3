import React from 'react';
import { ArrowRight, Compass, Gem, MessageSquare, ShieldCheck, Truck } from 'lucide-react';
import { construirEnlaceWhatsapp } from '../utilidades/formato';

const PILARES_CONFIANZA = [
  {
    icono: ShieldCheck,
    titulo: 'Compra segura',
    subtitulo: 'Tus datos protegidos',
  },
  {
    icono: Gem,
    titulo: 'Materiales de alta calidad',
    subtitulo: 'Concreto UHPC premium',
  },
  {
    icono: Compass,
    titulo: 'Diseño contemporáneo',
    subtitulo: 'Artesanía arquitectónica',
  },
  {
    icono: Truck,
    titulo: 'Envíos a Colombia',
    subtitulo: 'Huacal asegurado a todo el país',
  },
] as const;

export const ConfianzaSeccion: React.FC = () => {
  return (
    <section
      aria-label="Garantías y asesoría CRUDA"
      className="bg-[#161614] border-y border-[#262421] text-[#F3F0EA]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-0">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-6 lg:gap-0">
          <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-4 gap-6 py-2 lg:py-8 lg:pr-8">
            {PILARES_CONFIANZA.map(({ icono: Icono, titulo, subtitulo }) => (
              <div key={titulo} className="flex items-start gap-3">
                <span className="w-9 h-9 rounded-full border border-[#D2BC9B]/25 bg-[#191919] flex items-center justify-center text-[#D2BC9B] shrink-0 mt-0.5">
                  <Icono className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-sans text-xs sm:text-[13px] font-medium text-[#F3F0EA] leading-snug">
                    {titulo}
                  </h3>
                  <p className="font-sans text-[11px] text-[#9A948A] mt-0.5 leading-snug">
                    {subtitulo}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <a
            href={construirEnlaceWhatsapp('Hola CRUDA, necesito asesoría para elegir una matera.')}
            target="_blank"
            rel="noopener noreferrer"
            className="lg:col-span-3 bg-[#D2BC9B] hover:bg-[#DFCCA9] text-[#111110] p-6 lg:px-7 lg:py-7 flex items-center justify-between gap-4 rounded-[6px] lg:rounded-none transition-colors group"
          >
            <div>
              <span className="block font-serif text-lg sm:text-xl leading-tight font-normal text-[#111110]">
                ¿Necesitas ayuda?
              </span>
              <span className="mt-1.5 inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-[#111110]/85 group-hover:translate-x-0.5 transition-transform">
                <span>Escríbenos por WhatsApp</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <span className="w-10 h-10 rounded-full bg-[#111110] text-[#D2BC9B] flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
};

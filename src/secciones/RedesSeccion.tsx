import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  FACEBOOK_NOMBRE,
  FACEBOOK_URL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
} from '../../compartido/constantes';
import { IconoFacebook, IconoInstagram } from '../componentes/IconosRedes';

interface TarjetaRed {
  red: 'instagram' | 'facebook';
  indice: string;
  plataforma: string;
  titulo: string;
  descripcion: string;
  meta: string;
  accion: string;
  href: string;
  Icono: React.FC<{ className?: string }>;
}

const TARJETAS_REDES: readonly TarjetaRed[] = [
  {
    red: 'instagram',
    indice: '01 · Bitácora Visual',
    plataforma: 'Instagram Oficial',
    titulo: INSTAGRAM_HANDLE,
    descripcion:
      'Desmoldes de concreto UHPC, texturas minerales bajo luz natural, reels de taller y avances del laboratorio 3D.',
    meta: 'Bogotá · Taller CRUDA',
    accion: 'Seguir en Instagram',
    href: INSTAGRAM_URL,
    Icono: IconoInstagram,
  },
  {
    red: 'facebook',
    indice: '02 · Comunidad & Proyectos',
    plataforma: 'Facebook Oficial',
    titulo: FACEBOOK_NOMBRE,
    descripcion:
      'Lanzamientos de colección, visitas a taller en Bogotá, entregas especiales y alianzas con arquitectos e interioristas.',
    meta: 'Proyectos · Catálogo & Eventos',
    accion: 'Visitar página',
    href: FACEBOOK_URL,
    Icono: IconoFacebook,
  },
];

/**
 * Sección editorial brutalista que enlaza los canales oficiales de Instagram y Facebook de CRUDA.
 */
export const RedesSeccion: React.FC = () => {
  return (
    <section
      id="comunidad"
      className="relative overflow-hidden py-20 bg-[#141718] border-b border-[#292B2B] text-[#F1F0EB]"
    >
      <div className="pointer-events-none absolute inset-0 arch-grid-lines opacity-15" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 80% 20%, rgba(182, 161, 126, 0.08), transparent 55%)',
        }}
        aria-hidden="true"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#B6A17E] block mb-1.5">
              Archivo &amp; Comunidad
            </span>
            <h2 className="font-serif text-4xl sm:text-[48px] leading-[1.06] tracking-[-0.02em] font-normal text-[#F1F0EB]">
              Sigue el concreto en <em className="italic text-[#B6A17E]">tiempo real</em>
            </h2>
          </div>

          <p className="max-w-md font-sans text-[14px] text-[#A7A7A2] leading-[1.68]">
            Desmoldes de concreto UHPC, piezas recién salidas del taller en Bogotá y proyectos arquitectónicos en evolución.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TARJETAS_REDES.map(({ red, indice, plataforma, titulo, descripcion, meta, accion, href, Icono }) => (
            <a
              key={plataforma}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`group relative flex flex-col justify-between p-7 sm:p-8 bg-[#181B1C] border border-[#2A2E30] overflow-hidden ${
                red === 'instagram' ? 'brand-card-instagram' : 'brand-card-facebook'
              }`}
            >
              <span
                className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 ${
                  red === 'instagram'
                    ? 'bg-gradient-to-r from-[#FD5949]/0 via-[#D6249F]/85 to-[#285AEB]/0'
                    : 'bg-gradient-to-r from-transparent via-[#1877F2]/90 to-transparent'
                }`}
                aria-hidden="true"
              />
              <span
                className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{
                  background:
                    red === 'instagram'
                      ? 'radial-gradient(circle at 92% 14%, rgba(225, 48, 108, 0.08), transparent 55%)'
                      : 'radial-gradient(circle at 92% 14%, rgba(24, 119, 242, 0.09), transparent 55%)',
                }}
                aria-hidden="true"
              />

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A7A7A2]">
                    {indice}
                  </span>
                  <div
                    className={`w-11 h-11 bg-[#111313] border border-[#2E3335] flex items-center justify-center ${
                      red === 'instagram' ? 'brand-glow-instagram' : 'brand-glow-facebook'
                    }`}
                  >
                    <Icono className="w-6 h-6 transition-transform duration-300 group-hover:scale-105" />
                  </div>
                </div>

                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#B6A17E] block mb-1">
                  {plataforma}
                </span>
                <h3 className="font-serif text-3xl sm:text-[34px] leading-[1.12] tracking-[-0.015em] font-normal text-[#F1F0EB] group-hover:text-[#B6A17E] transition-colors mb-3">
                  {titulo}
                </h3>
                <p className="font-sans text-[14px] text-[#A7A7A2] leading-[1.68]">
                  {descripcion}
                </p>
              </div>

              <div className="relative z-10 border-t border-[#26292B] pt-5 mt-8 flex items-center justify-between gap-4">
                <span className="font-mono text-[11px] text-[#A7A7A2] tracking-[0.04em]">
                  {meta}
                </span>
                <div className="inline-flex items-center gap-2.5">
                  <span className="font-sans text-[11px] uppercase tracking-[0.12em] font-medium text-[#F1F0EB] group-hover:text-[#B6A17E] transition-colors">
                    {accion}
                  </span>
                  <span className="w-8 h-8 border border-[#2E3335] group-hover:border-[#B6A17E] group-hover:bg-[#B6A17E] group-hover:text-[#111313] text-[#F1F0EB] flex items-center justify-center transition-colors">
                    <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};

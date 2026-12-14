import React from 'react';
import { ArrowRight } from 'lucide-react';

interface ColeccionCard {
  id: string;
  titulo: string;
  subtitulo: string;
  imagen: string;
  alt: string;
}

const COLECCIONES: readonly ColeccionCard[] = [
  {
    id: 'Serie Monolítica',
    titulo: 'Serie Monolítica',
    subtitulo: 'Minimalismo en su forma',
    imagen: '/demo-matera-estudio.jpg',
    alt: 'Matera de concreto Serie Monolítica con líneas puras',
  },
  {
    id: 'Serie Facetada',
    titulo: 'Serie Facetada',
    subtitulo: 'Geometría atemporal',
    imagen: '/bg-studio-dark.jpg',
    alt: 'Matera geométrica Serie Facetada en estudio oscuro',
  },
  {
    id: 'Terrazo Andino',
    titulo: 'Terrazo Andino',
    subtitulo: 'Texturas de nuestra tierra',
    imagen: '/bg-interior-warm.jpg',
    alt: 'Matera Terrazo Andino con agregado mineral expuesto',
  },
  {
    id: 'Serie Biomórfica',
    titulo: 'Serie Biomórfica',
    subtitulo: 'Formas que inspiran',
    imagen: '/bg-terrace-garden.jpg',
    alt: 'Matera orgánica Serie Biomórfica en terraza arquitectónica',
  },
];

interface PropiedadesColeccionesSeccion {
  coleccionActiva: string;
  alSeleccionarColeccion: (coleccion: string) => void;
}

export const ColeccionesSeccion: React.FC<PropiedadesColeccionesSeccion> = ({
  coleccionActiva,
  alSeleccionarColeccion,
}) => {
  return (
    <section
      id="colecciones"
      className="py-16 sm:py-20 bg-[#111110] text-[#F3F0EA] border-b border-[#24221F]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-serif text-3xl sm:text-[42px] leading-[1.08] tracking-[-0.02em] font-normal text-[#F3F0EA]">
              Nuestras
              <br />
              <em className="italic text-[#D2BC9B]">Colecciones</em>
            </h2>
          </div>

          <a
            href="#coleccion"
            onClick={(e) => {
              e.preventDefault();
              alSeleccionarColeccion('Todas');
            }}
            className="inline-flex items-center gap-2 font-sans text-xs sm:text-[13px] text-[#CFC9BE] hover:text-[#D2BC9B] transition-colors group"
          >
            <span>Descubre el equilibrio perfecto entre diseño y naturaleza</span>
            <ArrowRight className="w-4 h-4 text-[#D2BC9B] group-hover:translate-x-1 transition-transform" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {COLECCIONES.map((col) => {
            const activa = coleccionActiva === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => alSeleccionarColeccion(col.id)}
                className={`group relative aspect-[16/10] sm:aspect-[4/3] lg:aspect-[16/11] overflow-hidden rounded-[6px] border text-left transition-all duration-300 ${
                  activa
                    ? 'border-[#D2BC9B] ring-1 ring-[#D2BC9B]/60'
                    : 'border-[#2A2825] hover:border-[#D2BC9B]/60'
                }`}
              >
                <img
                  src={col.imagen}
                  alt={col.alt}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#111110]/95 via-[#111110]/40 to-[#111110]/15 group-hover:via-[#111110]/30 transition-colors"
                  aria-hidden="true"
                />
                <div className="relative z-10 h-full p-5 flex flex-col justify-end">
                  <h3 className="font-serif text-[19px] leading-snug text-[#F3F0EA] group-hover:text-[#D2BC9B] transition-colors">
                    {col.titulo}
                  </h3>
                  <p className="font-sans text-xs text-[#C8C2B8] mt-0.5">
                    {col.subtitulo}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

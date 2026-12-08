import React, { useMemo, useState } from 'react';
import { ArrowRight, Box, History, Pause, Play, Sparkles, Tag } from 'lucide-react';
import {
  formatearEtiquetaTalla,
  obtenerOfertasVariantesActivas,
  type OfertaVarianteActiva,
  type ProductoCatalogo,
  type TallaProducto,
} from '../../compartido/catalogo';
import { formatearPrecioCop } from '../utilidades/formato';

interface PropiedadesVitrinaPromociones {
  productos: ProductoCatalogo[];
  alVerOfertas: () => void;
  alSeleccionarOferta: (
    producto: ProductoCatalogo,
    tallaInicial: TallaProducto,
    acabadoInicialId: string
  ) => void;
  alCambiarModo?: (modo: 'dinamico' | 'clasico') => void;
}

export const VitrinaPromocionesDinamica: React.FC<PropiedadesVitrinaPromociones> = ({
  productos,
  alVerOfertas,
  alSeleccionarOferta,
  alCambiarModo,
}) => {
  const [pausado, setPausado] = useState<boolean>(false);

  const ofertas = useMemo(
    () => obtenerOfertasVariantesActivas(productos),
    [productos]
  );

  const basePista = useMemo<OfertaVarianteActiva[]>(() => {
    if (ofertas.length === 0) return [];
    const resultado: OfertaVarianteActiva[] = [...ofertas];
    while (resultado.length < 4) {
      resultado.push(...ofertas);
    }
    return resultado;
  }, [ofertas]);

  if (ofertas.length === 0) {
    return null;
  }

  const maxPct = Math.max(...ofertas.map((o) => o.porcentaje));
  const duracionSegundos = Math.max(20, basePista.length * 6);

  return (
    <section
      aria-label="Vitrina dinámica de promociones CRUDA"
      className="relative bg-gradient-to-b from-[#161310] via-[#121415] to-[#111313] border-y border-[#B6A17E]/30 overflow-hidden"
    >
      {/* Barra de cabecera */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3.5 pb-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#D95D24] text-[#FDFCFA] font-mono text-[10px] font-bold uppercase tracking-wider shadow-sm">
            <Tag className="w-3 h-3" />
            <span>Ofertas hasta -{maxPct}%</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#B6A17E]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {ofertas.length}{' '}
              {ofertas.length === 1 ? 'tamaño en promoción' : 'tamaños en promoción'} · Stock
              inmediato
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={() => setPausado((p) => !p)}
            className="inline-flex items-center gap-1 px-2 py-1 border border-[#2A2E30] bg-[#181B1C] hover:border-[#B6A17E]/60 text-[#A7A7A2] hover:text-[#F1F0EB] font-mono text-[10px] uppercase transition-colors"
            title={pausado ? 'Reanudar movimiento' : 'Pausar movimiento'}
          >
            {pausado ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            <span className="hidden sm:inline">{pausado ? 'Reanudar' : 'Pausar'}</span>
          </button>

          {alCambiarModo && (
            <button
              type="button"
              onClick={() => alCambiarModo('clasico')}
              className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#2A2E30] bg-[#181B1C] hover:border-[#B6A17E] text-[#A7A7A2] hover:text-[#F1F0EB] font-mono text-[10px] uppercase transition-colors"
              title="Cambiar a la barra superior clásica anterior"
            >
              <History className="w-3 h-3 text-[#B6A17E]" />
              <span>Barra clásica</span>
            </button>
          )}

          <button
            type="button"
            onClick={alVerOfertas}
            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#B6A17E]/60 hover:bg-[#B6A17E] text-[#B6A17E] hover:text-[#111313] font-mono text-[10px] uppercase font-semibold transition-colors"
          >
            <span>Ver en catálogo</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Pista en movimiento continuo */}
      <div className="relative pb-4 pt-1">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 z-10 bg-gradient-to-r from-[#131313] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 z-10 bg-gradient-to-l from-[#131313] to-transparent"
        />

        <div
          className={`cruda-promo-track flex w-max gap-3 px-4 ${
            pausado ? 'cruda-promo-track--paused' : ''
          }`}
          style={{ animationDuration: `${duracionSegundos}s` }}
        >
          {[0, 1].map((copiaIdx) => (
            <div
              key={copiaIdx}
              aria-hidden={copiaIdx === 1}
              className="flex shrink-0 items-stretch gap-3"
            >
              {basePista.map((oferta, itemIdx) => (
                <button
                  key={`${copiaIdx}-${oferta.id}-${itemIdx}`}
                  type="button"
                  tabIndex={copiaIdx === 1 ? -1 : 0}
                  onClick={() =>
                    alSeleccionarOferta(
                      oferta.producto,
                      oferta.variante.size,
                      oferta.acabadoInicial.id
                    )
                  }
                  className="group w-[290px] sm:w-[320px] shrink-0 text-left bg-[#181B1C]/95 hover:bg-[#1E2223] border border-[#2A2E30] hover:border-[#D95D24]/80 p-2.5 flex items-center gap-3 transition-all shadow-lg"
                >
                  <div className="relative w-16 h-16 shrink-0 bg-[#111313] border border-[#2A2E30] overflow-hidden flex items-center justify-center">
                    {oferta.producto.imageUrl ? (
                      <img
                        src={oferta.producto.imageUrl}
                        alt={oferta.producto.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <Box className="w-6 h-6 text-[#B6A17E]" />
                    )}
                    <span className="absolute top-0 left-0 px-1.5 py-0.5 bg-[#D95D24] text-white font-mono text-[9px] font-bold">
                      -{oferta.porcentaje}%
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1 font-mono text-[9px] uppercase">
                      <span className="text-[#B6A17E] font-bold">
                        {oferta.producto.reference}
                      </span>
                      <span className="px-1.5 py-0.5 bg-[#111313] border border-[#B6A17E]/45 text-[#F1F0EB] font-bold truncate max-w-[140px]">
                        {formatearEtiquetaTalla(oferta.variante.size)}
                      </span>
                    </div>

                    <h3 className="font-serif text-sm text-[#F1F0EB] group-hover:text-[#B6A17E] truncate transition-colors">
                      {oferta.producto.name}
                    </h3>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-1.5 font-mono">
                        <span className="text-[10px] text-[#8C8C87] line-through decoration-[#D95D24]">
                          ${formatearPrecioCop(oferta.precioOriginal)}
                        </span>
                        <span className="text-xs font-bold text-[#F38C5C]">
                          ${formatearPrecioCop(oferta.precioPromo)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 font-mono text-[9px] text-[#A7A7A2]">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/30"
                          style={{ backgroundColor: oferta.acabadoInicial.hex }}
                          title={oferta.acabadoInicial.name}
                        />
                        <span className="text-emerald-300/90">{oferta.stockVariante} disp.</span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

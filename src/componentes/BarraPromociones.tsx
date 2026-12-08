import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Sparkles, Tag, X } from 'lucide-react';
import {
  formatearEtiquetaTalla,
  obtenerOfertasVariantesActivas,
  type ProductoCatalogo,
  type TallaProducto,
} from '../../compartido/catalogo';
import { formatearPrecioCop } from '../utilidades/formato';

interface PropiedadesBarraPromociones {
  productos: ProductoCatalogo[];
  alVerOfertas: () => void;
  alSeleccionarProducto: (
    producto: ProductoCatalogo,
    tallaInicial?: TallaProducto,
    acabadoInicialId?: string
  ) => void;
  alCambiarModo?: (modo: 'dinamico' | 'clasico') => void;
}

export const BarraPromociones: React.FC<PropiedadesBarraPromociones> = ({
  productos,
  alVerOfertas,
  alSeleccionarProducto,
  alCambiarModo,
}) => {
  const [oculta, setOculta] = useState<boolean>(false);
  const [indice, setIndice] = useState<number>(0);

  const ofertas = useMemo(
    () => obtenerOfertasVariantesActivas(productos),
    [productos]
  );

  useEffect(() => {
    if (ofertas.length <= 1) {
      setIndice(0);
      return;
    }
    const timer = window.setInterval(() => {
      setIndice((prev) => (prev + 1) % ofertas.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [ofertas.length]);

  useEffect(() => {
    if (indice >= ofertas.length && ofertas.length > 0) {
      setIndice(0);
    }
  }, [indice, ofertas.length]);

  if (oculta || ofertas.length === 0) {
    return null;
  }

  const ofertaActual = ofertas[indice] || ofertas[0];
  const maxPct = Math.max(...ofertas.map((o) => o.porcentaje));

  return (
    <div
      role="region"
      aria-label="Promociones activas CRUDA"
      className="relative z-50 bg-gradient-to-r from-[#141210] via-[#1C1814] to-[#141210] border-b border-[#B6A17E]/45 text-[#F1F0EB]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#D95D24] text-[#FDFCFA] font-mono text-[10px] font-bold uppercase tracking-wider shadow-sm shrink-0">
            <Tag className="w-3 h-3" />
            <span>-{ofertaActual.porcentaje}% OFF</span>
          </span>

          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs min-w-0">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#B6A17E]">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>{ofertas.length > 1 ? `Hasta -${maxPct}% en stock:` : 'Oferta en stock:'}</span>
            </span>

            <button
              type="button"
              onClick={() =>
                alSeleccionarProducto(
                  ofertaActual.producto,
                  ofertaActual.variante.size,
                  ofertaActual.acabadoInicial.id
                )
              }
              className="font-serif text-sm sm:text-[15px] text-[#F1F0EB] hover:text-[#B6A17E] underline-offset-4 hover:underline transition-colors truncate max-w-[200px] sm:max-w-none text-left"
            >
              {ofertaActual.producto.name}
            </button>

            <span className="px-1.5 py-0.5 bg-[#111313] border border-[#B6A17E]/50 font-mono text-[9px] uppercase text-[#F1F0EB] font-semibold">
              {formatearEtiquetaTalla(ofertaActual.variante.size)}
            </span>

            <span className="inline-flex items-baseline gap-1.5 font-mono">
              <span className="text-[11px] text-[#8C8C87] line-through decoration-[#D95D24] decoration-2">
                ${formatearPrecioCop(ofertaActual.precioOriginal)}
              </span>
              <span className="text-xs sm:text-[13px] font-bold text-[#F1F0EB]">
                ${formatearPrecioCop(ofertaActual.precioPromo)} COP
              </span>
            </span>

            <span className="hidden md:inline font-mono text-[10px] text-emerald-300/90">
              · {ofertaActual.stockVariante} disp.
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {ofertas.length > 1 && (
            <div className="hidden sm:flex items-center gap-1 mr-1">
              {ofertas.map((o, idx) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setIndice(idx)}
                  aria-label={`Ver promoción ${idx + 1}: ${o.producto.name} (${formatearEtiquetaTalla(o.variante.size)})`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === indice ? 'w-4 bg-[#D95D24]' : 'w-1.5 bg-[#A7A7A2]/40 hover:bg-[#B6A17E]'
                  }`}
                />
              ))}
            </div>
          )}

          {alCambiarModo && (
            <button
              type="button"
              onClick={() => alCambiarModo('dinamico')}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-1 border border-[#2A2E30] hover:border-[#B6A17E] text-[#A7A7A2] hover:text-[#F1F0EB] font-mono text-[10px] uppercase transition-colors"
              title="Probar el borrador de vitrina dinámica en movimiento"
            >
              <Sparkles className="w-3 h-3 text-[#D95D24]" />
              <span>Vitrina dinámica</span>
            </button>
          )}

          <button
            type="button"
            onClick={alVerOfertas}
            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#B6A17E]/70 hover:bg-[#B6A17E] text-[#B6A17E] hover:text-[#111313] font-mono text-[10px] uppercase tracking-wider font-semibold transition-colors"
          >
            <span>{ofertas.length > 1 ? `Ver ${ofertas.length} ofertas` : 'Ver oferta'}</span>
            <ArrowRight className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => setOculta(true)}
            aria-label="Cerrar aviso de promoción"
            className="p-1 text-[#A7A7A2] hover:text-[#F1F0EB] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

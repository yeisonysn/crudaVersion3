import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Box, Check, Pencil, RotateCw, Share2, ShoppingBag, Trash2 } from 'lucide-react';
import {
  calcularPrecioConDescuento,
  formatearEtiquetaTalla,
  obtenerAcabadoInicial,
  obtenerAcabadosDisponibles,
  obtenerDescuentoVariante,
  obtenerPrimerAcabadoDisponibleEnVariante,
  obtenerPrimeraVarianteDisponible,
  obtenerStockPorColor,
  obtenerStockVariante,
  obtenerVariantePrincipal,
  type OpcionAcabadoColor,
  type OpcionVarianteProducto,
  type ProductoCatalogo,
  type TallaProducto,
} from '../../compartido/catalogo';
import { compartirEnlaceProducto } from '../utilidades/compartir';
import { formatearPrecioCop } from '../utilidades/formato';
import { construirUrlPublicaProducto } from '../utilidades/navegacion';
import { VisorStl } from '../visor3d/VisorStl';

export interface PropiedadesProductCard {
  producto: ProductoCatalogo;
  alSeleccionar: (producto: ProductoCatalogo, tallaInicial?: TallaProducto, acabadoInicialId?: string) => void;
  alComprarRapido?: (producto: ProductoCatalogo, variante: OpcionVarianteProducto, acabado: OpcionAcabadoColor) => void;
  notificar?: (mensaje: string) => void;
  modoAdmin?: boolean;
  confirmandoEliminar?: boolean;
  eliminando?: boolean;
  alIniciarEdicion?: () => void;
  alSolicitarEliminar?: () => void;
  alCancelarEliminar?: () => void;
  alConfirmarEliminar?: () => void;
}

export const ProductCard: React.FC<PropiedadesProductCard> = ({
  producto,
  alSeleccionar,
  alComprarRapido,
  notificar,
  modoAdmin = false,
  confirmandoEliminar = false,
  eliminando = false,
  alIniciarEdicion,
  alSolicitarEliminar,
  alCancelarEliminar,
  alConfirmarEliminar,
}) => {
  const variantePorDefecto =
    obtenerPrimeraVarianteDisponible(producto.variants) || obtenerVariantePrincipal(producto.variants);
  const [tallaActiva, setTallaActiva] = useState<TallaProducto>(
    variantePorDefecto?.size || 'UNICA'
  );

  useEffect(() => {
    if (!producto.variants.some((v) => v.size === tallaActiva)) {
      setTallaActiva(variantePorDefecto?.size || 'UNICA');
    }
  }, [producto.variants, tallaActiva, variantePorDefecto?.size]);

  const varianteActiva =
    producto.variants.find((v) => v.size === tallaActiva) || variantePorDefecto;

  const acabadosDisponibles = useMemo(
    () => obtenerAcabadosDisponibles(producto.availableColorIds, producto.defaultColorHex),
    [producto.availableColorIds, producto.defaultColorHex]
  );
  const acabadoPorDefecto = useMemo(
    () =>
      obtenerPrimerAcabadoDisponibleEnVariante(
        varianteActiva,
        acabadosDisponibles,
        producto.defaultColorHex
      ),
    [varianteActiva, acabadosDisponibles, producto.defaultColorHex]
  );
  const [acabadoActivoId, setAcabadoActivoId] = useState<string>(acabadoPorDefecto.id);

  useEffect(() => {
    if (!acabadosDisponibles.some((c) => c.id === acabadoActivoId)) {
      setAcabadoActivoId(acabadoPorDefecto.id);
    }
  }, [acabadosDisponibles, acabadoActivoId, acabadoPorDefecto.id]);

  const acabadoActivo =
    acabadosDisponibles.find((c) => c.id === acabadoActivoId) ||
    obtenerAcabadoInicial(producto.availableColorIds, producto.defaultColorHex);

  const seleccionarTalla = (nuevaTalla: TallaProducto) => {
    setTallaActiva(nuevaTalla);
    const nuevaVar = producto.variants.find((v) => v.size === nuevaTalla);
    if (
      nuevaVar &&
      obtenerStockPorColor(nuevaVar, acabadoActivo.id, producto.stockCount) <= 0
    ) {
      const disponible = obtenerPrimerAcabadoDisponibleEnVariante(
        nuevaVar,
        acabadosDisponibles,
        producto.defaultColorHex
      );
      setAcabadoActivoId(disponible.id);
    }
  };

  const stockVariante = obtenerStockPorColor(varianteActiva, acabadoActivo.id, producto.stockCount);
  const varianteAgotada = stockVariante <= 0;

  const fotos = useMemo(() => {
    if (producto.imageUrls && producto.imageUrls.length > 0) return producto.imageUrls;
    return producto.imageUrl ? [producto.imageUrl] : [];
  }, [producto.imageUrls, producto.imageUrl]);

  const totalVistas = 1 + fotos.length;
  const [indiceActivo, setIndiceActivo] = useState<number>(0);

  const { activo: descVarActivo, porcentaje: descVarPct } = obtenerDescuentoVariante(
    varianteActiva,
    producto.discountActive,
    producto.discountPercent
  );
  const descuentoActivo = !varianteAgotada && descVarActivo;
  const porcentajeDescuento = descuentoActivo ? descVarPct : 0;
  const precioOriginal = (varianteActiva?.priceCop ?? producto.basePriceCop) + acabadoActivo.surchargeCop;
  const precioFinal = calcularPrecioConDescuento(
    precioOriginal,
    descuentoActivo,
    porcentajeDescuento
  );

  const miniaturasRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const inicioPunteroRef = useRef<{ x: number; y: number } | null>(null);
  const ignorarProximoClickRef = useRef<boolean>(false);
  const inicioSwipeFotoRef = useRef<{ x: number; y: number } | null>(null);
  const inicioSwipeBorde3dRef = useRef<{ x: number; y: number } | null>(null);
  const timerCompartirRef = useRef<number | null>(null);
  const ultimoAnuncioCompartirRef = useRef<string>('');
  const [compartidoOk, setCompartidoOk] = useState<boolean>(false);
  const [anuncioCompartir, setAnuncioCompartir] = useState<string>('');

  useEffect(() => {
    return () => {
      if (timerCompartirRef.current) window.clearTimeout(timerCompartirRef.current);
    };
  }, []);

  const manejarCompartirTarjeta = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const url = construirUrlPublicaProducto(producto.slug, {
      talla: varianteActiva?.size,
      color: acabadoActivo.id,
    });
    const resultado = await compartirEnlaceProducto({
      url,
      titulo: `${producto.name} | CRUDA`,
      texto: `Mira esta matera ${producto.name} de CRUDA — $${formatearPrecioCop(precioFinal)} COP`,
    });
    if (resultado === 'cancelled') return;

    const mensaje =
      resultado === 'shared'
        ? 'Enlace compartido'
        : resultado === 'copied'
          ? 'Enlace copiado'
          : 'No se pudo copiar';
    if (timerCompartirRef.current) window.clearTimeout(timerCompartirRef.current);
    const anuncio =
      mensaje === ultimoAnuncioCompartirRef.current ? `${mensaje}\u00A0` : mensaje;
    ultimoAnuncioCompartirRef.current = mensaje;
    setCompartidoOk(resultado !== 'failed');
    setAnuncioCompartir(anuncio);
    notificar?.(
      resultado === 'copied'
        ? `Enlace de "${producto.name}" copiado al portapapeles.`
        : mensaje
    );
    timerCompartirRef.current = window.setTimeout(() => {
      setCompartidoOk(false);
      setAnuncioCompartir('');
    }, 2200);
  };

  useEffect(() => {
    if (indiceActivo > fotos.length) {
      setIndiceActivo(0);
    }
  }, [indiceActivo, fotos.length]);

  useEffect(() => {
    const botonActivo = miniaturasRefs.current[indiceActivo];
    if (!botonActivo) return;
    botonActivo.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [indiceActivo]);

  const registrarArrastre = (clientX: number, clientY: number) => {
    const inicio = inicioPunteroRef.current;
    if (!inicio) return;
    const distancia = Math.hypot(clientX - inicio.x, clientY - inicio.y);
    if (distancia > 6) {
      ignorarProximoClickRef.current = true;
    }
  };

  const manejarTouchStartFoto = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    inicioSwipeFotoRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const manejarTouchEndFoto = (e: React.TouchEvent<HTMLDivElement>) => {
    const inicio = inicioSwipeFotoRef.current;
    inicioSwipeFotoRef.current = null;
    const touch = e.changedTouches[0];
    if (!inicio || !touch) return;

    const dx = touch.clientX - inicio.x;
    const dy = touch.clientY - inicio.y;
    if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      ignorarProximoClickRef.current = true;
      if (dx < 0) {
        setIndiceActivo((prev) => Math.min(totalVistas - 1, prev + 1));
      } else {
        setIndiceActivo((prev) => Math.max(0, prev - 1));
      }
    }
  };

  const manejarTouchStartBorde3d = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    inicioSwipeBorde3dRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const manejarTouchEndBorde3d = (e: React.TouchEvent<HTMLDivElement>) => {
    const inicio = inicioSwipeBorde3dRef.current;
    inicioSwipeBorde3dRef.current = null;
    const touch = e.changedTouches[0];
    if (!inicio || !touch) return;

    const dx = touch.clientX - inicio.x;
    const dy = touch.clientY - inicio.y;
    if (dx <= -28 && Math.abs(dx) > Math.abs(dy)) {
      ignorarProximoClickRef.current = true;
      setIndiceActivo(1);
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onPointerMove={(e) => registrarArrastre(e.clientX, e.clientY)}
      onPointerUp={(e) => {
        registrarArrastre(e.clientX, e.clientY);
        inicioPunteroRef.current = null;
      }}
      onPointerCancel={() => {
        inicioPunteroRef.current = null;
      }}
      onClick={() => {
        if (ignorarProximoClickRef.current) {
          ignorarProximoClickRef.current = false;
          return;
        }
        alSeleccionar(producto, varianteActiva?.size, acabadoActivo.id);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          alSeleccionar(producto, varianteActiva?.size, acabadoActivo.id);
        }
      }}
      aria-label={`Ver detalle de ${producto.name}`}
      className="group relative overflow-hidden border border-[#2A2E30] bg-[#181B1C] p-5 flex flex-col justify-between cursor-pointer hover:border-[#B6A17E] transition-all hover:shadow-lg text-left"
    >
      {descuentoActivo && (
        <div
          aria-label={`Promoción ${porcentajeDescuento}% de descuento`}
          className="pointer-events-none absolute top-0 right-0 z-20 w-28 h-28 overflow-hidden"
        >
          <span className="absolute top-[22px] -right-[34px] w-36 rotate-45 bg-[#D95D24] py-1 text-center font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[#FDFCFA] shadow-md">
            PROMO -{porcentajeDescuento}%
          </span>
        </div>
      )}

      <div
        onPointerDown={(e) => {
          inicioPunteroRef.current = { x: e.clientX, y: e.clientY };
          ignorarProximoClickRef.current = false;
        }}
        className="w-full aspect-[4/3] bg-[#161818] border border-[#2A2E30] mb-5 overflow-hidden relative flex items-center justify-center"
      >
        {indiceActivo === 0 ? (
          <>
            <div className="absolute inset-0 arch-grid-lines opacity-20 pointer-events-none" />
            <VisorStl
              url={producto.stlUrl}
              geometryType={producto.stlUrl ? 'stl' : producto.geometryType}
              color={acabadoActivo.hex}
              autoRotate={true}
              interactive={true}
              enableZoom={false}
              enablePan={false}
              lazyMount={true}
              rootMargin="140px"
              className="w-full h-full"
            />
            {fotos.length > 0 && (
              <div
                onTouchStart={manejarTouchStartBorde3d}
                onTouchEnd={manejarTouchEndBorde3d}
                aria-hidden="true"
                className="absolute top-0 right-0 bottom-14 w-9 z-10 touch-pan-y [@media(hover:hover)]:pointer-events-none"
              />
            )}
          </>
        ) : (
          <div
            onTouchStart={manejarTouchStartFoto}
            onTouchEnd={manejarTouchEndFoto}
            className="relative w-full h-full touch-pan-y"
          >
            <img
              src={fotos[indiceActivo - 1]}
              alt={`${producto.name} — foto ${indiceActivo}`}
              draggable={false}
              className="w-full h-full object-cover select-none group-hover:scale-[1.03] transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111313]/75 via-[#111313]/15 to-transparent pointer-events-none" />
          </div>
        )}

        <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none flex flex-col items-start gap-1.5 max-w-[calc(100%-3.75rem)]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-widest text-[#F1F0EB] bg-[#111313]/85 px-2 py-0.5 border border-[#2E3335]">
              {producto.reference}
            </span>

            {indiceActivo === 0 ? (
              <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-widest text-[#111313] bg-[#B6A17E] px-2 py-0.5 font-semibold shadow-sm">
                {producto.stlUrl ? <Box className="w-2.5 h-2.5" /> : <RotateCw className="w-2.5 h-2.5" />}
                <span>{producto.stlUrl ? '3D STL · 360°' : '3D · 360°'}</span>
              </span>
            ) : (
              <span className="font-mono text-[9px] uppercase tracking-widest text-[#F1F0EB] bg-[#111313]/85 px-2 py-0.5 border border-[#2E3335]">
                {indiceActivo}/{fotos.length}
              </span>
            )}
          </div>

          <span
            className={`font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 border backdrop-blur-sm shadow-sm ${stockVariante > 2
                ? 'border-emerald-500/40 bg-[#111313]/85 text-emerald-300'
                : stockVariante > 0
                  ? 'border-amber-500/50 bg-[#111313]/90 text-amber-300 font-semibold'
                  : 'border-red-500/45 bg-[#111313]/90 text-red-300 font-semibold'
              }`}
          >
            {stockVariante > 2
              ? producto.variants.length > 1 && varianteActiva
                ? `${formatearEtiquetaTalla(varianteActiva.size)} · ${stockVariante} uds`
                : `En stock · ${stockVariante} uds`
              : stockVariante === 2
                ? '¡Últimas 2 uds!'
                : stockVariante === 1
                  ? '¡Última unidad!'
                  : producto.variants.length > 1 && varianteActiva
                    ? `${formatearEtiquetaTalla(varianteActiva.size)} agotada`
                    : 'Agotado'}
          </span>
        </div>

        <div className="absolute bottom-2.5 inset-x-2.5 z-20 flex justify-center pointer-events-none">
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto max-w-full inline-flex items-center gap-1.5 px-1.5 py-1 bg-[#111313]/75 backdrop-blur-md border border-[#F1F0EB]/15 overflow-x-auto no-scrollbar scroll-smooth"
          >
            <button
              ref={(el) => {
                miniaturasRefs.current[0] = el;
              }}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setIndiceActivo(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  setIndiceActivo(0);
                }
              }}
              aria-label="Vista 3D STL 360°"
              aria-pressed={indiceActivo === 0}
              title="Vista 3D STL 360°"
              className={`w-8 h-8 sm:w-9 sm:h-9 shrink-0 bg-[#161818] flex flex-col items-center justify-center gap-0.5 transition-all ${indiceActivo === 0
                  ? 'border border-[#B6A17E] ring-1 ring-[#B6A17E]/75 opacity-100 shadow-[0_0_8px_rgba(182,161,126,0.35)]'
                  : 'border border-[#F1F0EB]/25 opacity-70 hover:opacity-100 hover:border-[#F1F0EB]/60'
                }`}
            >
              <RotateCw className="w-3 h-3 text-[#B6A17E]" />
              <span className="font-mono text-[7px] leading-none uppercase font-semibold text-[#F1F0EB]">360°</span>
            </button>

            {fotos.map((url, idx) => {
              const indiceVista = idx + 1;
              const activa = indiceActivo === indiceVista;
              return (
                <button
                  key={`${url}-${idx}`}
                  ref={(el) => {
                    miniaturasRefs.current[indiceVista] = el;
                  }}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIndiceActivo(indiceVista);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                      e.preventDefault();
                      setIndiceActivo(indiceVista);
                    }
                  }}
                  aria-label={`Ver foto ${indiceVista} de ${fotos.length}`}
                  aria-pressed={activa}
                  className={`w-8 h-8 sm:w-9 sm:h-9 shrink-0 overflow-hidden bg-[#181B1C] transition-all ${activa
                      ? 'border border-[#B6A17E] ring-1 ring-[#B6A17E]/75 opacity-100 shadow-[0_0_8px_rgba(182,161,126,0.35)]'
                      : 'border border-[#F1F0EB]/25 opacity-70 hover:opacity-100 hover:border-[#F1F0EB]/60'
                    }`}
                >
                  <img
                    src={url}
                    alt=""
                    loading="lazy"
                    draggable={false}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-1.5 mb-4">
        <h3 className="font-serif text-[23px] leading-[1.15] tracking-[-0.015em] font-normal text-[#F1F0EB] group-hover:text-[#B6A17E] transition-colors">
          {producto.name}
        </h3>

        {producto.variants.length > 1 ? (
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="pt-1 space-y-1.5"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {producto.variants.map((v) => {
                const seleccionada = v.size === varianteActiva?.size;
                const stockV = obtenerStockVariante(v, producto.stockCount);
                const sinStockV = stockV <= 0;
                const descV = obtenerDescuentoVariante(
                  v,
                  producto.discountActive,
                  producto.discountPercent
                );
                return (
                  <button
                    key={v.size}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      seleccionarTalla(v.size);
                    }}
                    className={`px-2 py-0.5 font-mono text-[10px] uppercase border transition-colors ${seleccionada
                        ? sinStockV
                          ? 'bg-red-950/70 text-red-200 border-red-400 font-bold'
                          : 'bg-[#B6A17E] text-[#111313] border-[#B6A17E] font-bold'
                        : sinStockV
                          ? 'bg-[#141718] text-red-300/75 border-red-500/30 opacity-75 hover:opacity-100'
                          : 'bg-[#141718] text-[#C8C7C2] border-[#2A2E30] hover:border-[#B6A17E]/70 hover:text-[#F1F0EB]'
                      }`}
                  >
                    <span className={sinStockV ? 'line-through' : ''}>
                      {v.size.trim().toUpperCase() === 'UNICA' ? 'Única' : v.size}
                      {v.dimensions ? ` · ${v.dimensions}` : ''}
                    </span>
                    {!sinStockV && descV.activo && (
                      <span
                        className={`ml-1 px-1 py-0.2 text-[8px] font-bold ${seleccionada ? 'bg-[#D95D24] text-white' : 'bg-[#D95D24]/25 text-[#F38C5C]'
                          }`}
                      >
                        -{descV.porcentaje}%
                      </span>
                    )}
                    {sinStockV && <span className="ml-1 text-[8px] text-red-300">· Agot.</span>}
                  </button>
                );
              })}
            </div>
            {varianteActiva && (
              <p className="font-mono text-[10px] tracking-[0.02em] text-[#A7A7A2]">
                {formatearEtiquetaTalla(varianteActiva.size)}: {varianteActiva.dimensions} · {varianteActiva.weightKg} kg
              </p>
            )}
          </div>
        ) : varianteActiva ? (
          <p className="font-mono text-[11px] tracking-[0.02em] text-[#A7A7A2]">
            {formatearEtiquetaTalla(varianteActiva.size)} · {varianteActiva.dimensions} · {varianteActiva.weightKg} kg
          </p>
        ) : null}

        {/* Colores disponibles (tachando los agotados en este tamaño) */}
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="pt-1.5 flex items-center justify-between gap-2"
        >
          <span className="font-mono text-[10px] text-[#A7A7A2] truncate">
            {acabadosDisponibles.length === 1 ? 'Color:' : 'Color:'}{' '}
            <strong
              className={`font-normal ${varianteAgotada ? 'line-through text-red-300' : 'text-[#F1F0EB]'
                }`}
            >
              {acabadoActivo.name}
            </strong>
            {varianteAgotada ? (
              <span className="ml-1 text-red-400">· Agotado</span>
            ) : (
              <span className="ml-1 text-emerald-300/90">· {stockVariante} disp.</span>
            )}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {acabadosDisponibles.map((c) => {
              const seleccionado = c.id === acabadoActivo.id;
              const stockColorV = obtenerStockPorColor(varianteActiva, c.id, producto.stockCount);
              const agotadoEnTalla = stockColorV <= 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  title={
                    agotadoEnTalla
                      ? `${c.name} — Agotado en ${formatearEtiquetaTalla(varianteActiva?.size || 'UNICA')}`
                      : `${c.name} (${stockColorV} disp.)${c.surchargeCop > 0 ? ` +$${formatearPrecioCop(c.surchargeCop)}` : ''}`
                  }
                  aria-label={`${c.name}: ${agotadoEnTalla ? 'agotado en este tamaño' : `${stockColorV} disponibles`}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setAcabadoActivoId(c.id);
                    setIndiceActivo(0);
                  }}
                  className={`relative overflow-hidden w-4 h-4 rounded-full border transition-transform ${seleccionado
                      ? agotadoEnTalla
                        ? 'border-red-400 ring-2 ring-red-400/70 scale-110'
                        : 'border-[#B6A17E] ring-2 ring-[#B6A17E]/80 scale-110'
                      : agotadoEnTalla
                        ? 'border-red-500/45 opacity-45 hover:opacity-80'
                        : 'border-white/25 opacity-80 hover:opacity-100'
                    }`}
                  style={{ backgroundColor: c.hex }}
                >
                  {agotadoEnTalla && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-[-2px] top-1/2 h-[1.5px] -translate-y-1/2 -rotate-45 bg-red-400 shadow-[0_0_2px_rgba(0,0,0,0.9)]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-[#2A2E30] flex items-center justify-between gap-2">
        <div className="flex flex-col min-w-0">
          {descuentoActivo && (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] text-[#8C8C87] line-through decoration-[#D95D24] decoration-2">
                ${formatearPrecioCop(precioOriginal)}
              </span>
              <span className="px-1.5 py-0.5 bg-[#D95D24]/20 border border-[#D95D24]/50 text-[#F38C5C] font-mono text-[9px] font-bold">
                -{porcentajeDescuento}%
              </span>
            </div>
          )}
          <span className="font-serif text-[22px] tracking-[-0.01em] font-normal text-[#F1F0EB] truncate">
            ${formatearPrecioCop(precioFinal)}{' '}
            <span className="font-mono text-[10px] tracking-[0.08em] text-[#A7A7A2] font-normal">COP</span>
          </span>
        </div>

        {!modoAdmin && alComprarRapido && varianteActiva ? (
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-1.5 shrink-0"
          >
            <button
              type="button"
              disabled={varianteAgotada}
              onClick={(e) => {
                e.stopPropagation();
                alComprarRapido(producto, varianteActiva, acabadoActivo);
              }}
              className="px-3 py-1.5 bg-[#B6A17E] hover:bg-[#C7B390] disabled:bg-[#2A2E30] disabled:text-[#8C8C87] disabled:cursor-not-allowed text-[#111313] font-mono text-[10px] uppercase tracking-wider font-bold inline-flex items-center gap-1 transition-colors"
            >
              <ShoppingBag className="w-3 h-3" />
              <span>{varianteAgotada ? 'Agotada' : 'Añadir'}</span>
            </button>
            <button
              type="button"
              onClick={manejarCompartirTarjeta}
              title={compartidoOk ? 'Enlace copiado' : `Compartir ${producto.name}`}
              aria-label={`Compartir ${producto.name}`}
              className={`min-w-[28px] min-h-[28px] p-1.5 border transition-colors ${
                compartidoOk
                  ? 'border-[#B6A17E] bg-[#B6A17E]/20 text-[#B6A17E]'
                  : 'border-[#2A2E30] hover:border-[#B6A17E] text-[#A7A7A2] hover:text-[#B6A17E]'
              }`}
            >
              {compartidoOk ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
            <span role="status" className="sr-only">
              {anuncioCompartir}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                alSeleccionar(producto, varianteActiva.size, acabadoActivo.id);
              }}
              title="Ver detalle y 3D"
              aria-label={`Ver detalle y 3D de ${producto.name}`}
              className="min-w-[28px] min-h-[28px] p-1.5 border border-[#2A2E30] hover:border-[#B6A17E] text-[#B6A17E] transition-colors"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <span className="font-sans text-[11px] font-medium uppercase tracking-[0.1em] text-[#B6A17E] group-hover:translate-x-1 transition-transform flex items-center gap-1 shrink-0">
            <span>Ver &amp; 3D</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        )}
      </div>

      {modoAdmin && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-3 pt-3 border-t border-[#B6A17E]/30 flex items-center justify-between gap-2"
        >
          {confirmandoEliminar ? (
            <div className="w-full flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-red-300">¿Eliminar del catálogo?</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={eliminando}
                  onClick={alConfirmarEliminar}
                  className="px-2.5 py-1 bg-red-700 hover:bg-red-600 text-white font-mono text-[10px] uppercase font-bold disabled:opacity-50"
                >
                  {eliminando ? 'Borrando...' : 'Confirmar'}
                </button>
                <button
                  type="button"
                  onClick={alCancelarEliminar}
                  className="px-2 py-1 border border-[#2A2E30] text-[#A7A7A2] hover:text-[#F1F0EB] font-mono text-[10px] uppercase"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={alIniciarEdicion}
                className="flex-1 py-1.5 px-2.5 border border-[#B6A17E]/60 hover:bg-[#B6A17E] text-[#B6A17E] hover:text-[#111313] font-mono text-[10px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Pencil className="w-3 h-3" />
                <span>Editar</span>
              </button>
              <button
                type="button"
                onClick={alSolicitarEliminar}
                className="flex-1 py-1.5 px-2.5 border border-red-500/40 hover:bg-red-700 text-red-300 hover:text-white font-mono text-[10px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                <span>Eliminar</span>
              </button>
            </>
          )}
        </div>
      )}
    </article>
  );
};

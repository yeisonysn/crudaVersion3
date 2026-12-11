import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Link2,
  MessageSquare,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  ACABADOS_COLORES,
  calcularPrecioConDescuento,
  formatearEtiquetaTalla,
  obtenerAcabadosDisponibles,
  obtenerDescuentoVariante,
  obtenerPrimerAcabadoDisponibleEnVariante,
  obtenerPrimeraVarianteDisponible,
  obtenerStockPorColor,
  obtenerStockVariante,
  obtenerVariantePrincipal,
  type OpcionAcabadoColor,
  type ProductoCatalogo,
  type TallaProducto,
} from '../../compartido/catalogo';
import type { ItemCarrito } from '../tipos/tienda';
import { compartirEnlaceProducto, copiarTextoAlPortapapeles } from '../utilidades/compartir';
import { FONDOS_MODAL_3D } from '../utilidades/escenarios';
import { abrirWhatsapp, crearMensajeProductoWhatsapp, formatearPrecioCop } from '../utilidades/formato';
import { construirUrlPublicaProducto } from '../utilidades/navegacion';
import { RenderArquitectonico } from '../visor3d/RenderArquitectonico';
import { VisorStl } from '../visor3d/VisorStl';

interface PropiedadesModalProducto {
  producto: ProductoCatalogo | null;
  tallaInicial?: TallaProducto;
  acabadoInicialId?: string;
  alCerrar: () => void;
  alCambiarSeleccionUrl?: (talla: TallaProducto, acabadoId: string) => void;
  alAgregarAlCarrito: (item: Omit<ItemCarrito, 'cartItemId'>) => void;
  notificar?: (mensaje: string) => void;
}

export const ModalProducto: React.FC<PropiedadesModalProducto> = ({
  producto,
  tallaInicial,
  acabadoInicialId,
  alCerrar,
  alCambiarSeleccionUrl,
  alAgregarAlCarrito,
  notificar,
}) => {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const inputFondoRef = useRef<HTMLInputElement>(null);
  const timerCompartirRef = useRef<number | null>(null);
  const ultimoAnuncioCompartirRef = useRef<string>('');

  const [talla, setTalla] = useState<TallaProducto>('M');
  const [acabado, setAcabado] = useState<OpcionAcabadoColor>(ACABADOS_COLORES[0]);
  const [cantidad, setCantidad] = useState<number>(1);
  const [modoVista, setModoVista] = useState<'render' | '3d'>('render');
  const [indiceFotoActiva, setIndiceFotoActiva] = useState<number>(0);
  const [fondoId, setFondoId] = useState<string>('grid-dark');
  const [urlFondoPropio, setUrlFondoPropio] = useState<string | null>(null);
  const [accionConfirmada, setAccionConfirmada] = useState<'shared' | 'copied' | null>(null);
  const [anuncioCompartir, setAnuncioCompartir] = useState<string>('');

  const fotos = useMemo(() => {
    if (!producto) return [];
    if (producto.imageUrls && producto.imageUrls.length > 0) return producto.imageUrls;
    return producto.imageUrl ? [producto.imageUrl] : [];
  }, [producto]);

  const acabadosDisponibles = useMemo(
    () =>
      producto
        ? obtenerAcabadosDisponibles(producto.availableColorIds, producto.defaultColorHex)
        : [...ACABADOS_COLORES],
    [producto]
  );

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;

    if (producto) {
      const tallaValida =
        tallaInicial && producto.variants.some((v) => v.size === tallaInicial)
          ? tallaInicial
          : obtenerPrimeraVarianteDisponible(producto.variants)?.size ||
            obtenerVariantePrincipal(producto.variants)?.size ||
            producto.variants[0]?.size ||
            'UNICA';
      setTalla(tallaValida);
      const varInicial =
        producto.variants.find((v) => v.size === tallaValida) || producto.variants[0];
      const disponibles = obtenerAcabadosDisponibles(
        producto.availableColorIds,
        producto.defaultColorHex
      );
      const acabadoInicial =
        (acabadoInicialId && disponibles.find((f) => f.id === acabadoInicialId)) ||
        obtenerPrimerAcabadoDisponibleEnVariante(varInicial, disponibles, producto.defaultColorHex);
      setAcabado(acabadoInicial);
      setCantidad(1);
      setIndiceFotoActiva(0);
      setAccionConfirmada(null);
      setAnuncioCompartir('');
      const tieneFotos =
        (producto.imageUrls && producto.imageUrls.length > 0) || Boolean(producto.imageUrl);
      setModoVista(producto.stlUrl && !tieneFotos ? '3d' : 'render');
      if (!dialogo.open) {
        dialogo.showModal();
      }
    } else if (dialogo.open) {
      dialogo.close();
    }
  }, [producto, tallaInicial, acabadoInicialId]);

  useEffect(() => {
    return () => {
      if (urlFondoPropio) URL.revokeObjectURL(urlFondoPropio);
      if (timerCompartirRef.current) window.clearTimeout(timerCompartirRef.current);
    };
  }, [urlFondoPropio]);

  const varianteActiva = useMemo(
    () => producto?.variants.find((v) => v.size === talla) || producto?.variants[0],
    [producto, talla]
  );

  const manejarCambiarTalla = (nuevaTalla: TallaProducto) => {
    setTalla(nuevaTalla);
    if (!producto) return;
    let acabadoSiguiente = acabado;
    const nuevaVar = producto.variants.find((v) => v.size === nuevaTalla);
    if (
      nuevaVar &&
      obtenerStockPorColor(nuevaVar, acabado.id, producto.stockCount) <= 0
    ) {
      acabadoSiguiente = obtenerPrimerAcabadoDisponibleEnVariante(
        nuevaVar,
        acabadosDisponibles,
        producto.defaultColorHex
      );
      setAcabado(acabadoSiguiente);
    }
    alCambiarSeleccionUrl?.(nuevaTalla, acabadoSiguiente.id);
  };

  const manejarCambiarAcabado = (nuevoAcabado: OpcionAcabadoColor) => {
    setAcabado(nuevoAcabado);
    alCambiarSeleccionUrl?.(varianteActiva?.size || talla, nuevoAcabado.id);
  };

  const stockDisponible = producto
    ? obtenerStockPorColor(varianteActiva, acabado.id, producto.stockCount)
    : 0;
  const agotado = !producto || stockDisponible <= 0;
  const descVarActiva = producto
    ? obtenerDescuentoVariante(varianteActiva, producto.discountActive, producto.discountPercent)
    : { activo: false, porcentaje: 0 };
  const descuentoActivo = Boolean(producto && !agotado && descVarActiva.activo);
  const porcentajeDescuento = descuentoActivo ? descVarActiva.porcentaje : 0;

  const precioOriginalUnitarioCop = useMemo(() => {
    if (!producto || !varianteActiva) return 0;
    return varianteActiva.priceCop + acabado.surchargeCop;
  }, [producto, varianteActiva, acabado]);

  const precioUnitarioCop = useMemo(() => {
    return calcularPrecioConDescuento(
      precioOriginalUnitarioCop,
      descuentoActivo,
      porcentajeDescuento
    );
  }, [precioOriginalUnitarioCop, descuentoActivo, porcentajeDescuento]);

  useEffect(() => {
    if (stockDisponible > 0 && cantidad > stockDisponible) {
      setCantidad(stockDisponible);
    }
  }, [stockDisponible, cantidad]);

  const urlFondoActivo =
    fondoId === 'custom'
      ? urlFondoPropio
      : FONDOS_MODAL_3D.find((bg) => bg.id === fondoId)?.imageUrl || '';

  const manejarSubidaFondoPropio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    const nuevaUrl = URL.createObjectURL(archivo);
    setUrlFondoPropio((anterior) => {
      if (anterior) URL.revokeObjectURL(anterior);
      return nuevaUrl;
    });
    setFondoId('custom');
    e.target.value = '';
  };

  const urlProductoActual = producto
    ? construirUrlPublicaProducto(producto.slug, {
        talla: varianteActiva?.size || talla,
        color: acabado.id,
      })
    : '';

  const registrarFeedbackCompartir = (
    estado: 'shared' | 'copied' | null,
    mensaje: string
  ) => {
    if (timerCompartirRef.current) window.clearTimeout(timerCompartirRef.current);
    const anuncio =
      mensaje === ultimoAnuncioCompartirRef.current ? `${mensaje}\u00A0` : mensaje;
    ultimoAnuncioCompartirRef.current = mensaje;
    setAccionConfirmada(estado);
    setAnuncioCompartir(anuncio);
    notificar?.(mensaje);
    timerCompartirRef.current = window.setTimeout(() => {
      setAccionConfirmada(null);
      setAnuncioCompartir('');
    }, 2200);
  };

  const manejarCompartirProducto = async () => {
    if (!producto) return;
    const resultado = await compartirEnlaceProducto({
      url: urlProductoActual,
      titulo: `${producto.name} | CRUDA`,
      texto: `Mira esta matera ${producto.name} de CRUDA (${formatearEtiquetaTalla(varianteActiva?.size || talla)} · ${acabado.name}) — $${formatearPrecioCop(precioUnitarioCop)} COP`,
    });
    if (resultado === 'shared') {
      registrarFeedbackCompartir('shared', 'Enlace compartido');
    } else if (resultado === 'copied') {
      registrarFeedbackCompartir('copied', 'Enlace copiado');
    } else if (resultado === 'failed') {
      registrarFeedbackCompartir(null, 'No se pudo copiar');
    }
  };

  const manejarCopiarEnlaceProducto = async () => {
    if (!producto) return;
    const ok = await copiarTextoAlPortapapeles(urlProductoActual);
    if (ok) {
      registrarFeedbackCompartir('copied', 'Enlace copiado');
    } else {
      registrarFeedbackCompartir(null, 'No se pudo copiar');
    }
  };

  const manejarPedirWhatsapp = () => {
    if (!producto) return;
    abrirWhatsapp(
      crearMensajeProductoWhatsapp({
        nombre: producto.name,
        referencia: producto.reference,
        escala: talla,
        dimensiones: varianteActiva?.dimensions,
        acabadoNombre: acabado.name,
        acabadoHex: acabado.hex,
        cantidad,
        totalCop: precioUnitarioCop * cantidad,
        urlProducto: urlProductoActual,
      })
    );
  };

  const manejarAgregarCarrito = () => {
    if (!producto || agotado) return;
    alAgregarAlCarrito({
      productId: producto.id,
      sku: `${producto.reference}-${talla}-${acabado.id}`,
      name: producto.name,
      size: talla,
      finish: acabado.name,
      colorHex: acabado.hex,
      unitPrice: precioUnitarioCop,
      originalUnitPrice: descuentoActivo ? precioOriginalUnitarioCop : undefined,
      discountPercent: descuentoActivo ? porcentajeDescuento : undefined,
      maxStock: stockDisponible,
      quantity: Math.min(cantidad, stockDisponible),
      isCustomStl: producto.geometryType === 'stl',
      leadTimeDays: producto.leadTimeDays,
    });
    alCerrar();
  };

  return (
    <dialog
      ref={dialogoRef}
      onClose={alCerrar}
      className="w-full max-w-5xl bg-[#FDFCFA] text-[#191B1B] border border-[#111313] p-0 shadow-2xl m-auto"
    >
      {producto && (
        <div className="grid grid-cols-1 md:grid-cols-12 max-h-[92vh] overflow-y-auto">
          {/* Columna Izquierda: Foto de Presentación + Visor 3D STL */}
          <div className="md:col-span-7 min-h-[380px] sm:min-h-[480px] bg-[#141718] border-b md:border-b-0 md:border-r border-[#292B2B] flex flex-col justify-between relative text-[#F1F0EB]">
            <div className="p-3.5 flex items-center justify-between gap-2 z-10 border-b border-[#242829] bg-[#111313]/90 backdrop-blur-sm">
              <div className="inline-flex p-0.5 bg-[#1C2021] border border-[#2E3335]">
                <button
                  type="button"
                  onClick={() => setModoVista('render')}
                  className={`px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors ${
                    modoVista === 'render'
                      ? 'bg-[#F1F0EB] text-[#111313] font-semibold'
                      : 'text-[#A7A7A2] hover:text-white'
                  }`}
                >
                  <ImageIcon className="w-3 h-3" />
                  <span>
                    {fotos.length > 1
                      ? `Fotos (${fotos.length})`
                      : fotos.length === 1
                        ? 'Foto de Presentación'
                        : 'Vista de Producto'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setModoVista('3d')}
                  className={`px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors ${
                    modoVista === '3d'
                      ? 'bg-[#B6A17E] text-[#111313] font-semibold'
                      : 'text-[#A7A7A2] hover:text-white'
                  }`}
                >
                  <Box className="w-3 h-3" />
                  <span>Visualización 3D{producto.stlUrl ? ' (.STL)' : ''}</span>
                </button>
              </div>

              <span className="hidden sm:inline-block font-mono text-[10px] uppercase tracking-widest text-[#B6A17E]">
                {producto.reference}
              </span>
            </div>

            <div className="flex-1 relative flex items-center justify-center overflow-hidden min-h-[300px] sm:min-h-[360px]">
              {modoVista === 'render' ? (
                fotos.length > 0 ? (
                  <div className="relative w-full h-full flex items-center justify-center bg-[#0F1112]">
                    <img
                      src={fotos[indiceFotoActiva] || fotos[0]}
                      alt={`${producto.name} — vista ${indiceFotoActiva + 1}`}
                      className="w-full h-full object-cover max-h-[460px]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#111313]/75 via-transparent to-transparent pointer-events-none" />
                    {fotos.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setIndiceFotoActiva((prev) => (prev - 1 + fotos.length) % fotos.length)
                          }
                          aria-label="Foto anterior"
                          className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-[#111313]/80 hover:bg-[#B6A17E] text-[#F1F0EB] hover:text-[#111313] border border-[#2E3335] transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIndiceFotoActiva((prev) => (prev + 1) % fotos.length)}
                          aria-label="Siguiente foto"
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-[#111313]/80 hover:bg-[#B6A17E] text-[#F1F0EB] hover:text-[#111313] border border-[#2E3335] transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <span className="absolute bottom-4 left-4 px-2.5 py-1 bg-[#111313]/85 border border-[#2E3335] font-mono text-[10px] text-[#F1F0EB]">
                          Foto {indiceFotoActiva + 1} / {fotos.length}
                        </span>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setModoVista('3d')}
                      className="absolute bottom-4 right-4 px-4 py-2 bg-[#111313]/90 hover:bg-[#B6A17E] text-[#F1F0EB] hover:text-[#111313] border border-[#B6A17E]/60 font-mono text-[10px] uppercase tracking-widest flex items-center gap-1.5 backdrop-blur-md transition-colors shadow-lg"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Explorar en 3D 360°</span>
                    </button>
                  </div>
                ) : (
                  <div className="w-full h-full p-4 bg-[#EAE8E1] flex items-center justify-center">
                    <RenderArquitectonico
                      geometryType={producto.geometryType}
                      colorHex={acabado.hex}
                      stlUrl={producto.stlUrl}
                      referenceCode={producto.reference}
                      dimensionsLabel={varianteActiva?.dimensions}
                      showTechnicalLines={true}
                    />
                  </div>
                )
              ) : (
                <div className="w-full h-full min-h-[340px] relative bg-[#141718] flex flex-col">
                  {urlFondoActivo ? (
                    <>
                      <img
                        src={urlFondoActivo}
                        alt="Ambiente 3D"
                        className="absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111313]/75 via-[#111313]/15 to-[#111313]/35 pointer-events-none" />
                    </>
                  ) : (
                    <div className="absolute inset-0 arch-grid-lines opacity-20 pointer-events-none" />
                  )}

                  <VisorStl
                    url={producto.stlUrl}
                    geometryType={producto.geometryType}
                    color={acabado.hex}
                    className="w-full h-full relative z-10"
                  />

                  <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-col gap-2">
                    <div className="inline-flex self-start pointer-events-none px-2.5 py-1 bg-[#111313]/85 backdrop-blur-sm border border-[#2E3335] font-mono text-[10px] text-[#C8C7C2]">
                      Arrastra para rotar 360° · Rueda para acercar
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap bg-[#111313]/88 backdrop-blur-md border border-[#2E3335] p-1.5">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-[#B6A17E] px-1.5">
                        Fondo:
                      </span>
                      {FONDOS_MODAL_3D.map((bg) => {
                        const seleccionado = fondoId === bg.id;
                        return (
                          <button
                            key={bg.id}
                            type="button"
                            onClick={() => setFondoId(bg.id)}
                            className={`flex items-center gap-1.5 px-2 py-1 font-mono text-[9px] uppercase tracking-wider border transition-colors ${
                              seleccionado
                                ? 'border-[#B6A17E] bg-[#B6A17E]/20 text-[#FDFCFA] font-semibold'
                                : 'border-[#2E3335] bg-[#181B1C] text-[#A7A7A2] hover:border-[#6B6B66] hover:text-[#FDFCFA]'
                            }`}
                          >
                            {bg.imageUrl ? (
                              <img src={bg.imageUrl} alt="" className="w-3.5 h-3.5 object-cover border border-white/20" />
                            ) : (
                              <span className="w-3.5 h-3.5 bg-[#141718] border border-white/25 inline-block" />
                            )}
                            <span>{bg.name}</span>
                          </button>
                        );
                      })}

                      <input
                        ref={inputFondoRef}
                        type="file"
                        accept="image/*"
                        onChange={manejarSubidaFondoPropio}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => inputFondoRef.current?.click()}
                        className={`flex items-center gap-1 px-2 py-1 font-mono text-[9px] uppercase tracking-wider border transition-colors ${
                          fondoId === 'custom'
                            ? 'border-[#B6A17E] bg-[#B6A17E] text-[#111313] font-semibold'
                            : 'border-[#B6A17E]/60 bg-[#181B1C] text-[#B6A17E] hover:bg-[#B6A17E] hover:text-[#111313]'
                        }`}
                        title="Sube una foto de tu espacio como fondo"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Tu foto</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 bg-[#111313] border-t border-[#242829] flex flex-wrap gap-2">
              {fotos.length > 0 ? (
                fotos.map((fotoUrl, idx) => (
                  <button
                    key={`${fotoUrl}-${idx}`}
                    type="button"
                    onClick={() => {
                      setModoVista('render');
                      setIndiceFotoActiva(idx);
                    }}
                    className={`flex items-center gap-2.5 p-2 border text-left transition-all ${
                      modoVista === 'render' && indiceFotoActiva === idx
                        ? 'border-[#B6A17E] bg-[#1B1F20]'
                        : 'border-[#242829] bg-[#151819] hover:border-[#3E4345] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="w-10 h-10 shrink-0 overflow-hidden border border-[#2E3335] bg-[#1E2223]">
                      <img src={fotoUrl} alt={`Miniatura ${idx + 1}`} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-[#F1F0EB]">
                        Foto {idx + 1}
                      </span>
                      <span className="block font-mono text-[9px] text-[#A7A7A2]">
                        {idx === 0 ? 'Principal' : 'Galería'}
                      </span>
                    </div>
                  </button>
                ))
              ) : (
                <button
                  type="button"
                  onClick={() => setModoVista('render')}
                  className={`flex-1 min-w-[140px] flex items-center gap-3 p-2 border text-left transition-all ${
                    modoVista === 'render'
                      ? 'border-[#B6A17E] bg-[#1B1F20]'
                      : 'border-[#242829] bg-[#151819] hover:border-[#3E4345] opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="w-10 h-10 shrink-0 overflow-hidden border border-[#2E3335] bg-[#1E2223] flex items-center justify-center">
                    <ImageIcon className="w-4 h-4 text-[#B6A17E]" />
                  </div>
                  <div className="min-w-0">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[#F1F0EB] truncate">
                      Plano 2D
                    </span>
                    <span className="block font-mono text-[9px] text-[#A7A7A2] truncate">
                      Vista de diseño
                    </span>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => setModoVista('3d')}
                className={`flex-1 min-w-[140px] flex items-center gap-3 p-2 border text-left transition-all ${
                  modoVista === '3d'
                    ? 'border-[#B6A17E] bg-[#1B1F20]'
                    : 'border-[#242829] bg-[#151819] hover:border-[#3E4345] opacity-80 hover:opacity-100'
                }`}
              >
                <div className="w-10 h-10 shrink-0 border border-[#2E3335] bg-[#1E2223] flex items-center justify-center">
                  <Box className="w-4 h-4 text-[#B6A17E]" />
                </div>
                <div className="min-w-0">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#F1F0EB] truncate">
                    Visualización 3D
                  </span>
                  <span className="block font-mono text-[9px] text-[#A7A7A2] truncate">
                    {producto.stlUrl ? 'Modelo .STL 360°' : 'Volumen interactivo'}
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Columna Derecha: Configuración, Precio y Compra */}
          <div className="md:col-span-5 p-6 sm:p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8C7A5E]">
                    {producto.reference} · {producto.collection}
                  </span>
                  <h2 className="font-serif text-3xl sm:text-[36px] leading-[1.06] tracking-[-0.02em] font-normal text-[#111313] mt-0.5">
                    {producto.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={alCerrar}
                  aria-label="Cerrar detalle"
                  className="p-1.5 border border-[#EAE5DC] hover:border-[#111313] text-[#111313]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="font-sans text-[13px] sm:text-sm text-[#5C5C57] leading-[1.65]">{producto.description}</p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={manejarCompartirProducto}
                  className={`min-h-[32px] px-3 py-1.5 border font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors ${
                    accionConfirmada === 'shared'
                      ? 'border-[#111313] bg-[#111313] text-[#FDFCFA]'
                      : 'border-[#EAE5DC] bg-[#FAF8F5] hover:border-[#111313] text-[#191B1B]'
                  }`}
                >
                  {accionConfirmada === 'shared' ? (
                    <Check className="w-3.5 h-3.5 text-[#B6A17E]" aria-hidden="true" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5 text-[#8C7A5E]" aria-hidden="true" />
                  )}
                  <span>{accionConfirmada === 'shared' ? 'Compartido' : 'Compartir'}</span>
                </button>

                <button
                  type="button"
                  onClick={manejarCopiarEnlaceProducto}
                  className={`min-h-[32px] px-3 py-1.5 border font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors ${
                    accionConfirmada === 'copied'
                      ? 'border-[#111313] bg-[#111313] text-[#FDFCFA]'
                      : 'border-[#EAE5DC] bg-[#FAF8F5] hover:border-[#111313] text-[#191B1B]'
                  }`}
                >
                  {accionConfirmada === 'copied' ? (
                    <Check className="w-3.5 h-3.5 text-[#B6A17E]" aria-hidden="true" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5 text-[#8C7A5E]" aria-hidden="true" />
                  )}
                  <span>{accionConfirmada === 'copied' ? 'Enlace copiado' : 'Copiar link'}</span>
                </button>

                <span role="status" className="font-mono text-[10px] text-[#8C7A5E] min-h-[16px]">
                  {anuncioCompartir}
                </span>
              </div>

              {descuentoActivo && (
                <div className="px-3 py-2 bg-[#D95D24]/10 border border-[#D95D24]/40 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider font-bold text-[#B54210]">
                    <Tag className="w-3.5 h-3.5" />
                    <span>Promoción activa · -{porcentajeDescuento}% OFF</span>
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#111313]">
                    Ahorras ${formatearPrecioCop((precioOriginalUnitarioCop - precioUnitarioCop) * cantidad)} COP
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                <span
                  className={`px-2 py-0.5 border ${
                    stockDisponible > 2
                      ? 'border-emerald-700/30 bg-emerald-50 text-emerald-800'
                      : stockDisponible > 0
                        ? 'border-amber-600/40 bg-amber-50 text-amber-800'
                        : 'border-red-600/40 bg-red-50 text-red-700'
                  }`}
                >
                  {stockDisponible > 2
                    ? `En stock · ${stockDisponible} disponibles · despacho en ${producto.leadTimeDays} días hábiles`
                    : stockDisponible > 0
                      ? `¡Últimas ${stockDisponible} ud(s)! · despacho en ${producto.leadTimeDays} días hábiles`
                      : producto.variants.length > 1 && varianteActiva
                        ? `Talla ${varianteActiva.size} agotada · elige otra talla disponible`
                        : 'Agotado · sin unidades disponibles en inventario'}
                </span>
                <span className="px-2 py-0.5 border border-[#EAE5DC] bg-[#FAF8F5] text-[#5C5C57]">
                  {producto.indoorOutdoor}
                </span>
              </div>

              {producto.architecturalNotes && (
                <div className="p-2.5 bg-[#FAF8F5] border-l-2 border-[#B6A17E] text-[11px] text-[#5C5C57] leading-relaxed">
                  <span className="block font-mono text-[9px] uppercase tracking-wider text-[#8C7A5E] mb-0.5">
                    Notas de Taller
                  </span>
                  {producto.architecturalNotes}
                </div>
              )}

              <div>
                <span className="block font-mono text-[10px] uppercase tracking-wider text-[#111313] mb-2 font-bold">
                  {producto.variants.length > 1 ? 'Talla & Medidas:' : 'Medidas de la pieza:'}
                </span>
                {producto.variants.length > 1 ? (
                  <div
                    className={`grid gap-2 ${
                      producto.variants.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'
                    }`}
                  >
                    {producto.variants.map((v) => {
                      const stockV = obtenerStockVariante(v, producto.stockCount);
                      const sinStockV = stockV <= 0;
                      const descVarBtn = obtenerDescuentoVariante(
                        v,
                        producto.discountActive,
                        producto.discountPercent
                      );
                      const promoVarBtn = !sinStockV && descVarBtn.activo;
                      const precioVar = calcularPrecioConDescuento(
                        v.priceCop + acabado.surchargeCop,
                        promoVarBtn,
                        descVarBtn.porcentaje
                      );
                      const seleccionada = talla === v.size;
                      return (
                        <button
                          key={v.size}
                          type="button"
                          onClick={() => manejarCambiarTalla(v.size)}
                          className={`p-2 border text-left font-mono transition-colors ${
                            seleccionada
                              ? sinStockV
                                ? 'border-red-700 bg-red-950 text-red-100'
                                : 'border-[#111313] bg-[#111313] text-[#FDFCFA]'
                              : sinStockV
                                ? 'border-red-200 bg-red-50/60 text-red-700/80 hover:border-red-400'
                                : 'border-[#EAE5DC] bg-[#FAF8F5] text-[#191B1B] hover:border-[#111313]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className={`text-xs font-bold ${sinStockV ? 'line-through' : ''}`}>
                              {formatearEtiquetaTalla(v.size)}
                            </span>
                            <div className="flex items-center gap-1">
                              {promoVarBtn && (
                                <span className="px-1 py-0.2 bg-[#D95D24] text-white text-[8px] font-bold">
                                  -{descVarBtn.porcentaje}%
                                </span>
                              )}
                              <span
                                className={`text-[9px] uppercase font-semibold ${
                                  sinStockV
                                    ? seleccionada
                                      ? 'text-red-300'
                                      : 'text-red-600'
                                    : seleccionada
                                      ? 'text-emerald-300'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {sinStockV ? 'Agotada' : `${stockV} disp.`}
                              </span>
                            </div>
                          </div>
                          <span className="text-[10px] opacity-80 block">{v.dimensions}</span>
                          <span className="text-[10px] opacity-75 block">
                            {v.weightKg} kg · ${formatearPrecioCop(precioVar)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : varianteActiva ? (
                  <div className="p-2.5 border border-[#EAE5DC] bg-[#FAF8F5] font-mono flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-[#111313] block">
                        {formatearEtiquetaTalla(varianteActiva.size)}
                      </span>
                      <span className="text-[11px] text-[#5C5C57] block">
                        {varianteActiva.dimensions} · {varianteActiva.weightKg} kg
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#111313]">
                      ${formatearPrecioCop(precioUnitarioCop)}
                    </span>
                  </div>
                ) : null}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#111313] font-bold">
                    Color en {formatearEtiquetaTalla(varianteActiva?.size || talla)}:{' '}
                    <span className={agotado ? 'line-through text-red-700' : 'text-[#111313]'}>
                      {acabado.name}
                    </span>
                    {agotado ? (
                      <span className="ml-1.5 text-red-600">· Agotado</span>
                    ) : (
                      <span className="ml-1.5 text-emerald-700">· {stockDisponible} disp.</span>
                    )}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {acabadosDisponibles.map((f) => {
                    const stockColor = producto
                      ? obtenerStockPorColor(varianteActiva, f.id, producto.stockCount)
                      : 0;
                    const colorAgotado = stockColor <= 0;
                    const seleccionado = acabado.id === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => manejarCambiarAcabado(f)}
                        title={
                          colorAgotado
                            ? `${f.name} — Agotado en ${formatearEtiquetaTalla(varianteActiva?.size || talla)}`
                            : `${f.name} (${stockColor} disp.)${f.surchargeCop > 0 ? ` +$${formatearPrecioCop(f.surchargeCop)}` : ''}`
                        }
                        className={`px-2 py-1.5 border flex items-center gap-2 font-mono text-[10px] transition-all ${
                          seleccionado
                            ? colorAgotado
                              ? 'border-red-700 bg-red-50 text-red-800 ring-1 ring-red-700'
                              : 'border-[#111313] bg-[#111313] text-[#FDFCFA]'
                            : colorAgotado
                              ? 'border-red-200 bg-red-50/50 text-red-700/75 opacity-80 hover:border-red-400'
                              : 'border-[#EAE5DC] bg-[#FAF8F5] text-[#191B1B] hover:border-[#111313]'
                        }`}
                      >
                        <span
                          className="relative overflow-hidden w-4 h-4 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: f.hex }}
                        >
                          {colorAgotado && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-x-[-2px] top-1/2 h-[1.5px] -translate-y-1/2 -rotate-45 bg-red-600"
                            />
                          )}
                        </span>
                        <span className={colorAgotado ? 'line-through' : ''}>
                          {f.name.split(' ')[0]}
                        </span>
                        <span
                          className={`text-[9px] uppercase font-bold ${
                            colorAgotado
                              ? 'text-red-600'
                              : seleccionado
                                ? 'text-emerald-300'
                                : 'text-emerald-700'
                          }`}
                        >
                          {colorAgotado ? 'Agotado' : `${stockColor}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <span className="block font-mono text-[10px] text-[#8C8C87] mt-1.5">{acabado.textureDesc}</span>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <span className="font-mono text-[10px] uppercase text-[#111313] font-bold">Cantidad:</span>
                <div className="flex items-center border border-[#EAE5DC]">
                  <button
                    type="button"
                    disabled={agotado || cantidad <= 1}
                    onClick={() => setCantidad((q) => Math.max(1, q - 1))}
                    className="px-2.5 py-1 text-xs hover:bg-[#EAE5DC] disabled:opacity-40"
                    aria-label="Disminuir cantidad"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="px-3 py-1 font-mono text-xs">{agotado ? 0 : cantidad}</span>
                  <button
                    type="button"
                    disabled={agotado || cantidad >= stockDisponible}
                    onClick={() => setCantidad((q) => Math.min(stockDisponible, q + 1))}
                    className="px-2.5 py-1 text-xs hover:bg-[#EAE5DC] disabled:opacity-40"
                    aria-label="Aumentar cantidad"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
                {!agotado && (
                  <span className="font-mono text-[10px] text-[#8C8C87]">
                    Máx. {stockDisponible} disp.
                  </span>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[#EAE5DC] space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-mono text-[10px] uppercase text-[#8C8C87]">Total</span>
                <div className="text-right">
                  {descuentoActivo && (
                    <div className="flex items-center justify-end gap-1.5 mb-0.5">
                      <span className="font-mono text-xs text-[#8C8C87] line-through decoration-[#D95D24] decoration-2">
                        ${formatearPrecioCop(precioOriginalUnitarioCop * cantidad)} COP
                      </span>
                      <span className="px-1.5 py-0.5 bg-[#D95D24] text-[#FDFCFA] font-mono text-[10px] font-bold">
                        -{porcentajeDescuento}%
                      </span>
                    </div>
                  )}
                  <span className="font-serif text-[28px] leading-none tracking-[-0.015em] font-normal text-[#111313]">
                    ${formatearPrecioCop(precioUnitarioCop * cantidad)}{' '}
                    <span className="font-mono text-xs tracking-[0.08em] text-[#8C7A5E]">COP</span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={manejarPedirWhatsapp}
                  className="py-3 px-4 bg-[#25D366] hover:bg-[#20ba5a] text-[#111313] font-sans text-[11px] uppercase tracking-[0.1em] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{agotado ? 'Consultar reposición' : 'Pedir por WhatsApp'}</span>
                </button>

                <button
                  type="button"
                  disabled={agotado}
                  onClick={manejarAgregarCarrito}
                  className="py-3 px-4 bg-[#111313] hover:bg-[#2B2D2D] disabled:bg-[#D4D0C8] disabled:text-[#706F6A] disabled:cursor-not-allowed text-[#FDFCFA] font-sans text-[11px] uppercase tracking-[0.1em] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{agotado ? 'Agotado' : 'Añadir al Carrito'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  MessageSquare,
  Minus,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Truck,
  X,
  Zap,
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
import { MenuCompartirProducto } from '../componentes/MenuCompartirProducto';
import type { ItemCarrito } from '../tipos/tienda';
import { abrirWhatsapp, crearMensajeProductoWhatsapp, formatearPrecioCop } from '../utilidades/formato';
import { construirUrlPublicaProducto } from '../utilidades/navegacion';
import { RenderArquitectonico } from '../visor3d/RenderArquitectonico';

interface PropiedadesModalProducto {
  producto: ProductoCatalogo | null;
  modo?: 'modal' | 'pagina';
  tallaInicial?: TallaProducto;
  acabadoInicialId?: string;
  alCerrar: () => void;
  alCambiarSeleccionUrl?: (talla: TallaProducto, acabadoId: string) => void;
  alAgregarAlCarrito: (item: Omit<ItemCarrito, 'cartItemId'>) => void;
  alComprarAhora?: (item: Omit<ItemCarrito, 'cartItemId'>) => void;
  notificar?: (mensaje: string) => void;
}

export const ModalProducto: React.FC<PropiedadesModalProducto> = ({
  producto,
  modo = 'modal',
  tallaInicial,
  acabadoInicialId,
  alCerrar,
  alCambiarSeleccionUrl,
  alAgregarAlCarrito,
  alComprarAhora,
  notificar,
}) => {
  const esPagina = modo === 'pagina';
  const dialogoRef = useRef<HTMLDialogElement>(null);

  const [talla, setTalla] = useState<TallaProducto>('M');
  const [acabado, setAcabado] = useState<OpcionAcabadoColor>(ACABADOS_COLORES[0]);
  const [cantidad, setCantidad] = useState<number>(1);
  const [indiceFotoActiva, setIndiceFotoActiva] = useState<number>(0);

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
      if (!esPagina && dialogo && !dialogo.open) {
        dialogo.showModal();
      }
    } else if (!esPagina && dialogo?.open) {
      dialogo.close();
    }
  }, [producto, tallaInicial, acabadoInicialId, esPagina]);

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

  const urlProductoActual = producto
    ? construirUrlPublicaProducto(producto.slug, {
        talla: varianteActiva?.size || talla,
        color: acabado.id,
      })
    : '';

  const textoCompartirProducto = producto
    ? `Mira esta matera ${producto.name} de CRUDA (${formatearEtiquetaTalla(varianteActiva?.size || talla)} · ${acabado.name}) — $${formatearPrecioCop(precioUnitarioCop)} COP`
    : '';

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

  const construirItemCarrito = (): Omit<ItemCarrito, 'cartItemId'> | null => {
    if (!producto || agotado) return null;
    return {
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
    };
  };

  const manejarAgregarCarrito = () => {
    const item = construirItemCarrito();
    if (!item) return;
    alAgregarAlCarrito(item);
    if (!esPagina) {
      alCerrar();
    }
  };

  const manejarComprarAhora = () => {
    const item = construirItemCarrito();
    if (!item) return;
    if (alComprarAhora) {
      alComprarAhora(item);
    } else {
      alAgregarAlCarrito(item);
      if (!esPagina) {
        alCerrar();
      }
    }
  };

  const contenidoMenuProducto = producto && (
    <div
      className={
        esPagina
          ? 'grid grid-cols-1 lg:grid-cols-12'
          : 'grid grid-cols-1 lg:grid-cols-12 max-h-[92vh] overflow-y-auto'
      }
    >
          {/* Columna 1: Galería de Fotos */}
          <div className="lg:col-span-5 min-h-[380px] sm:min-h-[540px] bg-[#161614] border-b lg:border-b-0 lg:border-r border-[#262421] flex flex-col justify-between relative text-[#F3F0EA]">
            <div className="p-3.5 flex items-center justify-between gap-2 z-10 border-b border-[#262421] bg-[#111110]/90 backdrop-blur-sm">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#191919] border border-[#2D2A26] font-mono text-[10px] uppercase tracking-wider text-[#F3F0EA]">
                <ImageIcon className="w-3 h-3 text-[#D2BC9B]" />
                <span>
                  {fotos.length > 1
                    ? `Fotos (${fotos.length})`
                    : fotos.length === 1
                      ? 'Foto de Presentación'
                      : 'Vista de Producto'}
                </span>
              </div>

              <span className="hidden sm:inline-block font-mono text-[10px] uppercase tracking-widest text-[#D2BC9B]">
                {producto.reference}
              </span>
            </div>

            <div className="flex-1 relative flex items-center justify-center overflow-hidden min-h-[300px] sm:min-h-[360px]">
              {fotos.length > 0 ? (
                <div className="relative w-full h-full flex items-center justify-center bg-[#111110]">
                  <img
                    src={fotos[indiceFotoActiva] || fotos[0]}
                    alt={`${producto.name} — vista ${indiceFotoActiva + 1}`}
                    className="w-full h-full object-cover max-h-[460px]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111110]/75 via-transparent to-transparent pointer-events-none" />
                  {fotos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setIndiceFotoActiva((prev) => (prev - 1 + fotos.length) % fotos.length)
                        }
                        aria-label="Foto anterior"
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-[#111110]/80 hover:bg-[#D2BC9B] text-[#F3F0EA] hover:text-[#111110] border border-[#2D2A26] transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIndiceFotoActiva((prev) => (prev + 1) % fotos.length)}
                        aria-label="Siguiente foto"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-[#111110]/80 hover:bg-[#D2BC9B] text-[#F3F0EA] hover:text-[#111110] border border-[#2D2A26] transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <span className="absolute bottom-4 left-4 px-2.5 py-1 bg-[#111110]/85 border border-[#2D2A26] font-mono text-[10px] text-[#F3F0EA]">
                        Foto {indiceFotoActiva + 1} / {fotos.length}
                      </span>
                    </>
                  )}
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
              )}
            </div>

            <div className="p-3 bg-[#111110] border-t border-[#262421] flex flex-wrap gap-2">
              {fotos.length > 0 ? (
                fotos.map((fotoUrl, idx) => (
                  <button
                    key={`${fotoUrl}-${idx}`}
                    type="button"
                    onClick={() => setIndiceFotoActiva(idx)}
                    className={`flex items-center gap-2.5 p-2 border text-left transition-all ${
                      indiceFotoActiva === idx
                        ? 'border-[#D2BC9B] bg-[#191919]'
                        : 'border-[#262421] bg-[#141413] hover:border-[#3E3B35] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="w-10 h-10 shrink-0 overflow-hidden border border-[#2D2A26] bg-[#191919]">
                      <img src={fotoUrl} alt={`Miniatura ${idx + 1}`} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-[#F3F0EA]">
                        Foto {idx + 1}
                      </span>
                      <span className="block font-mono text-[9px] text-[#9A948A]">
                        {idx === 0 ? 'Principal' : 'Galería'}
                      </span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="flex-1 min-w-[140px] flex items-center gap-3 p-2 border border-[#D2BC9B] bg-[#191919] text-left">
                  <div className="w-10 h-10 shrink-0 overflow-hidden border border-[#2D2A26] bg-[#191919] flex items-center justify-center">
                    <ImageIcon className="w-4 h-4 text-[#D2BC9B]" />
                  </div>
                  <div className="min-w-0">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[#F3F0EA] truncate">
                      Plano 2D
                    </span>
                    <span className="block font-mono text-[9px] text-[#9A948A] truncate">
                      Vista de diseño
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Columna 2: Especificaciones, Precio, Talla y Color */}
          <div className="lg:col-span-4 p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-[#EAE5DC] space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8C7A5E]">
                  {producto.reference} · {producto.collection}
                </span>
                {esPagina ? (
                  <h1
                    id="cruda-producto-titulo"
                    className="font-serif text-2xl sm:text-[32px] leading-[1.08] tracking-[-0.02em] font-normal text-[#111313] mt-0.5"
                  >
                    {producto.name}
                  </h1>
                ) : (
                  <h2
                    id="cruda-producto-titulo"
                    className="font-serif text-2xl sm:text-[32px] leading-[1.08] tracking-[-0.02em] font-normal text-[#111313] mt-0.5"
                  >
                    {producto.name}
                  </h2>
                )}
              </div>
              {!esPagina && (
                <button
                  type="button"
                  onClick={alCerrar}
                  aria-label="Cerrar detalle"
                  className="lg:hidden p-1.5 border border-[#EAE5DC] hover:border-[#111313] text-[#111313] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Bloque de Precio destacado estilo AliExpress */}
            <div className={`p-3 border ${descuentoActivo ? 'bg-[#D95D24]/8 border-[#D95D24]/40' : 'bg-[#FAF8F5] border-[#EAE5DC]'}`}>
              {descuentoActivo && (
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider font-bold text-[#B54210]">
                    <Tag className="w-3.5 h-3.5" />
                    <span>Promoción activa · -{porcentajeDescuento}% OFF</span>
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-[#111313]">
                    Ahorras ${formatearPrecioCop((precioOriginalUnitarioCop - precioUnitarioCop) * cantidad)}
                  </span>
                </div>
              )}
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="font-serif text-[30px] leading-none tracking-[-0.015em] font-normal text-[#111313]">
                  ${formatearPrecioCop(precioUnitarioCop)}{' '}
                  <span className="font-mono text-xs tracking-[0.08em] text-[#8C7A5E]">COP</span>
                </span>
                {descuentoActivo && (
                  <span className="font-mono text-xs text-[#8C8C87] line-through decoration-[#D95D24] decoration-2">
                    ${formatearPrecioCop(precioOriginalUnitarioCop)} COP
                  </span>
                )}
              </div>
            </div>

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

              <p className="font-sans text-[13px] text-[#5C5C57] leading-[1.6] pt-1">{producto.description}</p>

              {producto.architecturalNotes && (
                <div className="p-2.5 bg-[#FAF8F5] border-l-2 border-[#B6A17E] text-[11px] text-[#5C5C57] leading-relaxed">
                  <span className="block font-mono text-[9px] uppercase tracking-wider text-[#8C7A5E] mb-0.5">
                    Notas de Taller
                  </span>
                  {producto.architecturalNotes}
                </div>
              )}
            </div>

            {/* Columna 3: Buy Box de Pago estilo AliExpress con temática CRUDA */}
            <aside className="lg:col-span-3 p-5 sm:p-6 bg-[#FAF8F5] flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#EAE5DC]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Store className="w-4 h-4 text-[#8C7A5E] shrink-0" />
                    <div className="min-w-0">
                      <span className="block font-mono text-[9px] uppercase tracking-widest text-[#8C7A5E]">
                        Vendido y fabricado por
                      </span>
                      <span className="font-serif text-sm font-bold text-[#111313] block truncate">
                        Taller CRUDA · Bogotá
                      </span>
                    </div>
                  </div>
                  {!esPagina && (
                    <button
                      type="button"
                      onClick={alCerrar}
                      aria-label="Cerrar detalle"
                      className="hidden lg:inline-flex p-1.5 border border-[#EAE5DC] bg-[#FDFCFA] hover:border-[#111313] text-[#111313] shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Compromiso CRUDA */}
                <div className="p-3 bg-[#FDFCFA] border border-[#EAE5DC] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-1.5 py-0.5 bg-[#B6A17E]/25 text-[#111313] font-mono text-[9px] uppercase tracking-wider font-bold">
                      Taller
                    </span>
                    <span className="font-serif text-xs font-bold text-[#111313]">
                      Compromiso CRUDA
                    </span>
                  </div>
                  <ul className="space-y-2 font-mono text-[10px] text-[#5C5C57]">
                    <li className="flex items-start gap-2">
                      <Truck className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#111313]">Envío gratis Bogotá</strong> desde $180.000 · Despacho en {producto.leadTimeDays} días hábiles
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <PackageCheck className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#111313]">Empaque anti-impacto:</strong> Protección reforzada para concreto y PLA
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <RefreshCw className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#111313]">Reposición sin costo</strong> si tu pieza llega con daño en tránsito
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#111313]">Pago seguro Wompi:</strong> Tarjetas, PSE y Nequi · Ley 1581/2012
                      </span>
                    </li>
                  </ul>
                </div>

                {/* Cantidad */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-[10px] uppercase text-[#111313] font-bold">Cantidad</span>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center border border-[#D4CFC5] bg-[#FDFCFA]">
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
                        ({stockDisponible} disp.)
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EAE5DC] space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-[#8C8C87]">Total</span>
                  <div className="text-right">
                    {descuentoActivo && (
                      <div className="flex items-center justify-end gap-1.5 mb-0.5">
                        <span className="font-mono text-[11px] text-[#8C8C87] line-through decoration-[#D95D24] decoration-2">
                          ${formatearPrecioCop(precioOriginalUnitarioCop * cantidad)}
                        </span>
                        <span className="px-1.5 py-0.5 bg-[#D95D24] text-[#FDFCFA] font-mono text-[9px] font-bold">
                          -{porcentajeDescuento}%
                        </span>
                      </div>
                    )}
                    <span className="font-serif text-[26px] leading-none tracking-[-0.015em] font-normal text-[#111313]">
                      ${formatearPrecioCop(precioUnitarioCop * cantidad)}{' '}
                      <span className="font-mono text-[11px] tracking-[0.08em] text-[#8C7A5E]">COP</span>
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={agotado}
                    onClick={manejarComprarAhora}
                    className="w-full py-3 px-4 bg-[#111313] hover:bg-[#2B2D2D] disabled:bg-[#D4D0C8] disabled:text-[#706F6A] disabled:cursor-not-allowed text-[#FDFCFA] font-sans text-[11px] uppercase tracking-[0.12em] font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Zap className="w-4 h-4 text-[#B6A17E]" />
                    <span>{agotado ? 'Agotado' : 'Comprar ahora'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={agotado}
                    onClick={manejarAgregarCarrito}
                    className="w-full py-2.5 px-3 border border-[#111313] bg-[#FDFCFA] hover:bg-[#111313] hover:text-[#FDFCFA] disabled:border-[#D4D0C8] disabled:bg-[#EAE5DC] disabled:text-[#706F6A] disabled:cursor-not-allowed text-[#111313] font-sans text-[11px] uppercase tracking-[0.08em] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{agotado ? 'Sin stock' : 'Añadir al carrito'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={manejarPedirWhatsapp}
                    className="w-full py-2.5 px-3 bg-[#25D366] hover:bg-[#20ba5a] text-[#111313] font-sans text-[11px] uppercase tracking-[0.08em] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{agotado ? 'Consultar reposición' : 'Hablar por WhatsApp'}</span>
                  </button>
                </div>

                <div className="pt-1 flex justify-center">
                  <MenuCompartirProducto
                    url={urlProductoActual}
                    titulo={`${producto.name} | CRUDA`}
                    texto={textoCompartirProducto}
                    nombreProducto={producto.name}
                    variante="boton"
                    tema="claro"
                    usarPortal={false}
                    notificar={notificar}
                  />
                </div>
              </div>
            </aside>
          </div>
  );

  if (esPagina) {
    return (
      <article
        aria-labelledby="cruda-producto-titulo"
        className="w-full max-w-7xl mx-auto bg-[#FDFCFA] text-[#191B1B] border border-[#2A2E30] shadow-2xl"
      >
        {contenidoMenuProducto}
      </article>
    );
  }

  return (
    <dialog
      ref={dialogoRef}
      onClose={alCerrar}
      aria-labelledby="cruda-producto-titulo"
      className="w-[min(96vw,88rem)] max-w-none bg-[#FDFCFA] text-[#191B1B] border border-[#111313] p-0 shadow-2xl inset-0 m-auto"
    >
      {contenidoMenuProducto}
    </dialog>
  );
};

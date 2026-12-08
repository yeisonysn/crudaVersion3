import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Layers,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  ACABADOS_COLORES,
  COLECCION_PERMANENTE,
  calcularPrecioConDescuento,
  calcularPrecioStlPorEscala,
  formatearEtiquetaTalla,
  generarSufijoSkuTalla,
  obtenerAcabadoInicial,
  obtenerAcabadosDisponibles,
  obtenerEscalaBase,
  obtenerPrecioBaseCatalogo,
  obtenerPrimerAcabadoDisponibleEnVariante,
  obtenerPrimeraVarianteDisponible,
  obtenerRecargoAcabado,
  obtenerStockPorColor,
  obtenerStockVariante,
  obtenerVariantePrincipal,
  tieneDescuentoActivo,
  type ProductoCatalogo,
  type TallaProducto,
} from '../../compartido/catalogo';
import { TELEFONO_WHATSAPP } from '../../compartido/constantes';
import type { ArticuloPersonalizadoLab, MateraStlServidor } from '../tipos/tienda';
import { ESCENARIOS_ESTUDIO } from '../utilidades/escenarios';
import { abrirWhatsapp, crearMensajeLaboratorioWhatsapp, formatearPrecioCop } from '../utilidades/formato';
import type { ModoLaboratorio3D } from './geometrias';
import { SelectorEscenarios } from './SelectorEscenarios';
import { usarMotor3D } from './usarMotor3D';

interface PropiedadesLaboratorio3D {
  stlMateras: MateraStlServidor[];
  productosCatalogo?: ProductoCatalogo[];
  selectedStlUrl: string;
  onSelectStlUrl: (url: string) => void;
  onAddCustomToCart: (item: ArticuloPersonalizadoLab) => void;
  whatsappPhone?: string;
}

const MODELOS_PROCEDURALES: ReadonlyArray<{ id: Exclude<ModoLaboratorio3D, 'stl-model'>; label: string; codigo: string; titulo: string }> = [
  { id: 'procedural-cylinder', label: 'Cilindro Puro (Base)', codigo: 'CR-001', titulo: 'Cilindro Puro Bisel 45°' },
  { id: 'procedural-octagon', label: 'Prisma Octagonal (Base)', codigo: 'CR-002', titulo: 'Prisma Facetado Octogonal' },
  { id: 'procedural-cone', label: 'Cono Truncado (Base)', codigo: 'CR-003', titulo: 'Cono Invertido Terrazo Andino' },
];

export const Laboratorio3D: React.FC<PropiedadesLaboratorio3D> = ({
  stlMateras,
  productosCatalogo,
  selectedStlUrl,
  onSelectStlUrl,
  onAddCustomToCart,
  whatsappPhone = TELEFONO_WHATSAPP,
}) => {
  const [modoLab, setModoLab] = useState<ModoLaboratorio3D>(stlMateras.length > 0 ? 'stl-model' : 'procedural-cylinder');
  const [modoElegidoManual, setModoElegidoManual] = useState<boolean>(false);
  const [colorActivo, setColorActivo] = useState<string>(ACABADOS_COLORES[1]?.hex || '#E6E4DD');
  const [acabadoActivo, setAcabadoActivo] = useState<string>(ACABADOS_COLORES[1]?.name || 'Blanco Mineral Calizo');
  const [escalaSeleccionada, setEscalaSeleccionada] = useState<TallaProducto>('M');
  const [rotacionAutomatica, setRotacionAutomatica] = useState<boolean>(true);
  const [escenarioId, setEscenarioId] = useState<string>('studio-dark');
  const [urlEscenarioPropio, setUrlEscenarioPropio] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!modoElegidoManual && stlMateras.length > 0 && selectedStlUrl) {
      setModoLab('stl-model');
    } else if (modoLab === 'stl-model' && stlMateras.length === 0) {
      setModoLab('procedural-cylinder');
    }
  }, [stlMateras, selectedStlUrl, modoElegidoManual, modoLab]);

  // Liberar blob URL del fondo personalizado al desmontar
  useEffect(() => {
    return () => {
      if (urlEscenarioPropio) {
        URL.revokeObjectURL(urlEscenarioPropio);
      }
    };
  }, [urlEscenarioPropio]);

  const {
    cargandoStl,
    arActivo,
    guiaAr,
    mensajeAr,
    errorWebgl,
    restablecerCamara,
    iniciarWebXR,
    salirWebXR,
  } = usarMotor3D({
    canvasRef,
    modoLab,
    urlStlSeleccionado: selectedStlUrl,
    colorActivo,
    escalaSeleccionada,
    rotacionAutomatica,
  });

  const escenarioActivo = ESCENARIOS_ESTUDIO.find((s) => s.id === escenarioId) || ESCENARIOS_ESTUDIO[0];
  const urlFondoActual = escenarioId === 'custom' && urlEscenarioPropio ? urlEscenarioPropio : escenarioActivo.imageUrl;

  const manejarSubidaFondoPropio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    const nuevaUrl = URL.createObjectURL(archivo);
    setUrlEscenarioPropio((anterior) => {
      if (anterior) URL.revokeObjectURL(anterior);
      return nuevaUrl;
    });
    setEscenarioId('custom');
    e.target.value = '';
  };

  const stlActivo = stlMateras.find((m) => m.archivoUrl === selectedStlUrl);
  const modeloProcedural = MODELOS_PROCEDURALES.find((m) => m.id === modoLab) || MODELOS_PROCEDURALES[0];
  const esStl = modoLab === 'stl-model' && Boolean(stlActivo);

  const codigoModelo = esStl && stlActivo ? `STL-${stlActivo.id.slice(-4).toUpperCase()}` : modeloProcedural.codigo;
  const tituloModelo = esStl && stlActivo ? stlActivo.nombre : modeloProcedural.titulo;
  const descripcionModelo =
    esStl && stlActivo?.descripcion
      ? stlActivo.descripcion
      : 'Matera vaciada en concreto UHPC pigmentado en masa, con sellado hidrófugo mate y drenaje integrado.';

  const productoProceduralCatalogo =
    productosCatalogo?.find(
      (p) => p.reference.toUpperCase() === modeloProcedural.codigo.toUpperCase()
    ) ||
    COLECCION_PERMANENTE.find(
      (p) => p.reference.toUpperCase() === modeloProcedural.codigo.toUpperCase()
    );
  const productoCatalogoActivo = esStl && stlActivo
    ? productosCatalogo?.find((p) => p.id === stlActivo.id)
    : productoProceduralCatalogo;

  const variantesDisponibles = productoCatalogoActivo?.variants || [];
  useEffect(() => {
    if (variantesDisponibles.length > 0 && !variantesDisponibles.some((v) => v.size === escalaSeleccionada)) {
      const preferida =
        obtenerPrimeraVarianteDisponible(variantesDisponibles) ||
        obtenerVariantePrincipal(variantesDisponibles);
      setEscalaSeleccionada(preferida?.size || variantesDisponibles[0].size);
    }
  }, [variantesDisponibles, escalaSeleccionada]);

  const acabadosDisponibles = obtenerAcabadosDisponibles(
    productoCatalogoActivo?.availableColorIds ?? stlActivo?.coloresDisponibles,
    productoCatalogoActivo?.defaultColorHex ?? stlActivo?.color
  );

  useEffect(() => {
    if (
      acabadosDisponibles.length > 0 &&
      !acabadosDisponibles.some((c) => c.hex.toLowerCase() === colorActivo.toLowerCase())
    ) {
      const inicial = obtenerAcabadoInicial(
        acabadosDisponibles.map((c) => c.id),
        productoCatalogoActivo?.defaultColorHex ?? stlActivo?.color
      );
      setColorActivo(inicial.hex);
      setAcabadoActivo(inicial.name);
    }
  }, [
    acabadosDisponibles,
    colorActivo,
    productoCatalogoActivo?.defaultColorHex,
    stlActivo?.color,
  ]);

  const varianteCatalogoActiva =
    variantesDisponibles.find((v) => v.size === escalaSeleccionada) ||
    obtenerPrimeraVarianteDisponible(variantesDisponibles) ||
    obtenerVariantePrincipal(variantesDisponibles);
  const precioProceduralBase =
    varianteCatalogoActiva?.priceCop ??
    obtenerPrecioBaseCatalogo(modeloProcedural.codigo, escalaSeleccionada) ??
    45000;

  const dimensionesActivas =
    varianteCatalogoActiva?.dimensions || obtenerEscalaBase(escalaSeleccionada).dimensions;
  const pesoActivo =
    varianteCatalogoActiva
      ? `${varianteCatalogoActiva.weightKg} kg`
      : obtenerEscalaBase(escalaSeleccionada).weight;

  const stockDisponible = productoCatalogoActivo
    ? obtenerStockPorColor(varianteCatalogoActiva, acabadoActivo, productoCatalogoActivo.stockCount)
    : esStl && stlActivo
      ? Math.max(0, Math.floor(Number(stlActivo.stock ?? 0)))
      : 5;
  const agotado = stockDisponible <= 0;

  const manejarCambiarEscala = (nuevaEscala: TallaProducto) => {
    setEscalaSeleccionada(nuevaEscala);
    if (!productoCatalogoActivo) return;
    const nuevaVar = variantesDisponibles.find((v) => v.size === nuevaEscala);
    if (
      nuevaVar &&
      obtenerStockPorColor(nuevaVar, acabadoActivo, productoCatalogoActivo.stockCount) <= 0
    ) {
      const disp = obtenerPrimerAcabadoDisponibleEnVariante(
        nuevaVar,
        acabadosDisponibles,
        productoCatalogoActivo.defaultColorHex
      );
      setColorActivo(disp.hex);
      setAcabadoActivo(disp.name);
    }
  };

  const precioOriginalCalculado =
    varianteCatalogoActiva
      ? varianteCatalogoActiva.priceCop + obtenerRecargoAcabado(acabadoActivo)
      : esStl && stlActivo
        ? calcularPrecioStlPorEscala(stlActivo.precio, escalaSeleccionada, acabadoActivo)
        : precioProceduralBase + obtenerRecargoAcabado(acabadoActivo);

  const descuentoActivo =
    !agotado &&
    tieneDescuentoActivo(
      productoCatalogoActivo?.discountActive ?? stlActivo?.descuentoActivo,
      productoCatalogoActivo?.discountPercent ?? stlActivo?.porcentajeDescuento
    );
  const porcentajeDescuento = descuentoActivo
    ? productoCatalogoActivo?.discountPercent ?? stlActivo?.porcentajeDescuento ?? 0
    : 0;
  const precioCalculado = calcularPrecioConDescuento(
    precioOriginalCalculado,
    descuentoActivo,
    porcentajeDescuento
  );

  const manejarCotizarWhatsapp = () => {
    const texto = crearMensajeLaboratorioWhatsapp({
      titulo: tituloModelo,
      codigo: codigoModelo,
      acabadoNombre: acabadoActivo,
      colorHex: colorActivo,
      escala: escalaSeleccionada,
      dimensiones: dimensionesActivas,
      precioCop: precioCalculado,
    });
    abrirWhatsapp(texto, whatsappPhone);
  };

  const manejarAgregarCarrito = () => {
    if (agotado) return;
    const productId = esStl && stlActivo ? stlActivo.id : modeloProcedural.codigo.toLowerCase();
    const sku = `${codigoModelo}-${generarSufijoSkuTalla(escalaSeleccionada)}-${colorActivo.replace('#', '').toUpperCase()}`;
    onAddCustomToCart({
      productId,
      name: tituloModelo,
      sku,
      priceCop: precioCalculado,
      originalPriceCop: descuentoActivo ? precioOriginalCalculado : undefined,
      discountPercent: descuentoActivo ? porcentajeDescuento : undefined,
      maxStock: stockDisponible,
      colorHex: colorActivo,
      finishName: acabadoActivo,
      size: escalaSeleccionada,
      isCustomStl: esStl,
    });
  };

  return (
    <section
      id="visualizador-3d"
      className="relative py-20 sm:py-24 bg-[#111313] text-[#F5F5F0] border-y border-white/10 overflow-hidden"
    >
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-700"
        style={{ backgroundImage: `url("${urlFondoActual}")` }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#0D1114]/85 via-transparent to-[#0D1114]/85 pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#0D1114]/75 via-transparent to-[#0D1114]/80 pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center text-center max-w-4xl mx-auto mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-[#D5DFE5] mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#D95D24]" aria-hidden="true" />
            <span>Estudio 3D en Tiempo Real · Catálogo STL</span>
          </div>
          <h2 className="font-serif text-4xl sm:text-6xl leading-[1.02] tracking-[-0.02em] font-normal text-white drop-shadow">
            Materas <em className="italic text-[#C4CFD6]">en tu ambiente</em>
          </h2>

          <SelectorEscenarios
            escenarioSeleccionadoId={escenarioId}
            alSeleccionarEscenario={setEscenarioId}
            alSubirFotoPropia={manejarSubidaFondoPropio}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
          {/* Columna Izquierda: Ficha Técnica y Escala */}
          <div className="lg:col-span-3 space-y-5 order-2 lg:order-1 bg-[#11161A]/80 backdrop-blur-md p-5 border border-white/15 rounded-lg shadow-xl">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#B6A17E] block mb-1">
                {codigoModelo}
              </span>
              <h3 className="font-serif text-3xl sm:text-[34px] font-normal leading-[1.08] tracking-[-0.015em] text-white">
                {tituloModelo}
              </h3>
              <p className="mt-2.5 font-sans text-[13px] text-[#C4CFD6] leading-[1.6] font-normal">
                {descripcionModelo}
              </p>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-white/15 text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#9AA8B2] font-medium">Material</span>
                <span className="font-mono font-semibold text-white">Concreto UHPC (&gt;65 MPa)</span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#9AA8B2] font-medium">Dimensiones</span>
                <span className="font-mono font-semibold text-white">
                  {dimensionesActivas}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#9AA8B2] font-medium">Peso estimado</span>
                <span className="font-mono font-semibold text-white">
                  {pesoActivo}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#9AA8B2] font-medium">Drenaje</span>
                <span className="font-mono font-semibold text-white">Orificio + tapón goma</span>
              </div>
            </div>

            <div className="pt-1">
              <span className="block font-mono text-[10px] uppercase tracking-widest text-[#9AA8B2] mb-2">
                {variantesDisponibles.length <= 1 ? 'Medida disponible' : 'Tamaño / Talla'}
              </span>
              {variantesDisponibles.length === 1 ? (
                <div className="py-2 px-3 border border-[#D95D24]/70 bg-[#D95D24]/15 text-white font-mono text-xs flex items-center justify-between">
                  <span className="font-bold">
                    {formatearEtiquetaTalla(variantesDisponibles[0].size)}
                  </span>
                  <span className="text-[11px] text-[#D5DFE5]">{variantesDisponibles[0].dimensions}</span>
                </div>
              ) : (
                <div
                  className={`grid gap-2 ${
                    variantesDisponibles.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'
                  }`}
                >
                  {(variantesDisponibles.length > 0
                    ? variantesDisponibles.map((v) => v.size)
                    : (['S', 'M', 'L'] as const)
                  ).map((sz) => {
                    const varObj = variantesDisponibles.find((v) => v.size === sz);
                    const sinStockSz =
                      varObj !== undefined &&
                      obtenerStockVariante(varObj, productoCatalogoActivo?.stockCount ?? 0) <= 0;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => manejarCambiarEscala(sz)}
                        className={`py-2 px-2 font-mono text-xs uppercase transition-all border ${
                          escalaSeleccionada === sz
                            ? sinStockSz
                              ? 'border-red-500 bg-red-950/70 text-red-200 font-bold'
                              : 'border-[#D95D24] bg-[#D95D24] text-white font-bold shadow-sm'
                            : sinStockSz
                              ? 'border-red-500/30 bg-red-950/25 text-red-300/75 hover:border-red-400'
                              : 'border-white/20 bg-white/5 text-[#C4CFD6] hover:border-white'
                        }`}
                      >
                        <span className={sinStockSz ? 'line-through' : ''}>
                          {sz.trim().toUpperCase() === 'UNICA' ? 'Única' : sz}
                        </span>
                        {sinStockSz && <span className="block text-[8px] text-red-300">Agot.</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-white/15 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#9AA8B2]">
                  {descuentoActivo ? 'Precio promoción' : 'Precio'}
                </span>
                <span
                  className={`font-mono text-[10px] px-2 py-0.5 border ${
                    agotado
                      ? 'border-red-500/40 bg-red-950/50 text-red-300'
                      : stockDisponible <= 2
                        ? 'border-amber-500/40 bg-amber-950/50 text-amber-300'
                        : 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                  }`}
                >
                  {agotado ? 'Agotado' : `Stock: ${stockDisponible} uds`}
                </span>
              </div>
              {descuentoActivo && (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#9AA8B2] line-through decoration-[#D95D24] decoration-2">
                    ${formatearPrecioCop(precioOriginalCalculado)} COP
                  </span>
                  <span className="px-1.5 py-0.5 bg-[#D95D24] text-white font-mono text-[10px] font-bold">
                    -{porcentajeDescuento}% OFF
                  </span>
                </div>
              )}
              <div className="font-serif text-[34px] leading-none font-normal tracking-[-0.015em] text-white">
                ${formatearPrecioCop(precioCalculado)}{' '}
                <span className="text-xs font-mono font-normal tracking-[0.08em] text-[#B6A17E]">COP</span>
              </div>
            </div>
          </div>

          {/* Columna Centro: Visor 3D Flotante */}
          <div className="lg:col-span-6 relative flex flex-col items-center order-1 lg:order-2">
            <div className="relative w-full h-[380px] sm:h-[480px] lg:h-[520px]">
              {errorWebgl ? (
                <div className="w-full h-full flex items-center justify-center p-6 text-center bg-[#11161A]/85 border border-white/15 rounded-lg font-mono text-xs text-[#C4CFD6]">
                  {errorWebgl}
                </div>
              ) : (
                <canvas ref={canvasRef} className="w-full h-full block cursor-grab active:cursor-grabbing" />
              )}

              {cargandoStl && !errorWebgl && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="px-4 py-2 bg-[#11161A]/90 backdrop-blur border border-white/20 font-mono text-[11px] uppercase tracking-widest text-white shadow-sm">
                    Cargando geometría .STL…
                  </span>
                </div>
              )}

              {!errorWebgl && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-[#11161A]/85 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/20 text-white shadow-lg">
                  <button
                    type="button"
                    onClick={() => setRotacionAutomatica((prev) => !prev)}
                    title={rotacionAutomatica ? 'Pausar rotación' : 'Activar rotación 360°'}
                    className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                    aria-label={rotacionAutomatica ? 'Pausar rotación' : 'Activar rotación 360°'}
                  >
                    {rotacionAutomatica ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={restablecerCamara}
                    title="Restablecer vista"
                    className="p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                    aria-label="Restablecer posición de cámara"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />

                  <button
                    type="button"
                    onClick={iniciarWebXR}
                    className="px-3 py-1 rounded-full bg-[#D95D24] hover:bg-[#BF4E1B] text-white font-mono text-[10px] uppercase tracking-wider font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Camera className="w-3 h-3" aria-hidden="true" />
                    <span>Ver en AR</span>
                  </button>
                </div>
              )}
            </div>

            <p className="mt-2 text-center text-[11px] italic text-[#D5DFE5] drop-shadow">
              *Arrastra 360° para rotar la matera o cambia la imagen de escenario arriba para evaluar el contraste.
            </p>
          </div>

          {/* Columna Derecha: Selector STL y Pigmentos */}
          <div className="lg:col-span-3 space-y-5 order-3 bg-[#11161A]/80 backdrop-blur-md p-5 border border-white/15 rounded-lg shadow-xl">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9AA8B2] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#B6A17E]" />
                  Modelos .STL ({stlMateras.length})
                </span>
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {stlMateras.map((m) => {
                  const activo = modoLab === 'stl-model' && selectedStlUrl === m.archivoUrl;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setModoElegidoManual(true);
                        setModoLab('stl-model');
                        onSelectStlUrl(m.archivoUrl || '');
                      }}
                      className={`w-full text-left py-2 px-3 border-l-2 transition-all flex items-center justify-between gap-2 ${activo
                        ? 'border-[#D95D24] bg-white/10 text-white font-semibold'
                        : 'border-transparent hover:border-white/40 text-[#B4C0C8] hover:text-white hover:bg-white/5'
                        }`}
                    >
                      <span className="text-xs truncate">{m.nombre}</span>
                      <span className="font-mono text-[10px] shrink-0 text-[#9AA8B2]">
                        ${Math.round(m.precio / 1000)}k
                      </span>
                    </button>
                  );
                })}

                {MODELOS_PROCEDURALES.map((proc) => {
                  const activo = modoLab === proc.id;
                  return (
                    <button
                      key={proc.id}
                      type="button"
                      onClick={() => {
                        setModoElegidoManual(true);
                        setModoLab(proc.id);
                      }}
                      className={`w-full text-left py-1.5 px-3 border-l-2 transition-all text-xs ${activo
                        ? 'border-[#D95D24] bg-white/10 text-white font-semibold'
                        : 'border-transparent hover:border-white/40 text-[#B4C0C8] hover:text-white hover:bg-white/5'
                        }`}
                    >
                      {proc.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-white/15">
              <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#9AA8B2] mb-2.5">
                Colores Disponibles ({acabadosDisponibles.length})
              </span>

              <div className="space-y-1.5">
                {acabadosDisponibles.map((c) => {
                  const seleccionado = colorActivo.toLowerCase() === c.hex.toLowerCase();
                  const stockColor = productoCatalogoActivo
                    ? obtenerStockPorColor(
                        varianteCatalogoActiva,
                        c.id,
                        productoCatalogoActivo.stockCount
                      )
                    : null;
                  const colorAgotado = stockColor !== null && stockColor <= 0;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setColorActivo(c.hex);
                        setAcabadoActivo(c.name);
                      }}
                      className="w-full flex items-center justify-between py-1.5 group text-left"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`relative overflow-hidden w-4 h-4 rounded-full border transition-transform shrink-0 ${
                            seleccionado
                              ? colorAgotado
                                ? 'border-red-400 scale-110 ring-2 ring-red-400/40'
                                : 'border-white scale-110 ring-2 ring-white/30'
                              : colorAgotado
                                ? 'border-red-500/40 opacity-50'
                                : 'border-white/25'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        >
                          {colorAgotado && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-x-[-2px] top-1/2 h-[1.5px] -translate-y-1/2 -rotate-45 bg-red-400"
                            />
                          )}
                        </span>
                        <span
                          className={`text-xs truncate transition-colors ${
                            colorAgotado
                              ? 'line-through text-red-300/80'
                              : seleccionado
                                ? 'font-bold text-white'
                                : 'text-[#B4C0C8] group-hover:text-white'
                          }`}
                        >
                          {c.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {stockColor !== null && (
                          <span
                            className={`font-mono text-[9px] uppercase ${
                              colorAgotado ? 'text-red-300 font-bold' : 'text-[#9AA8B2]'
                            }`}
                          >
                            {colorAgotado ? 'Agotado' : `${stockColor} disp.`}
                          </span>
                        )}
                        <span
                          className={`h-[2px] transition-all ${
                            seleccionado
                              ? 'w-5 bg-[#D95D24]'
                              : 'w-0 bg-transparent group-hover:w-2.5 group-hover:bg-white/40'
                          }`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {mensajeAr && (
              <div role="status" className="p-3 border bg-black/50 border-white/20 text-white text-[11px] font-mono">
                {mensajeAr}
              </div>
            )}

            <div className="pt-1 space-y-2">
              <button
                type="button"
                disabled={agotado}
                onClick={manejarAgregarCarrito}
                className="w-full py-3 px-4 bg-[#D95D24] hover:bg-[#BF4E1B] disabled:bg-[#2A2E30] disabled:text-[#8C8C87] disabled:cursor-not-allowed text-white font-mono text-[11px] uppercase tracking-widest font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>{agotado ? 'Sin stock disponible' : 'Añadir al Carrito'}</span>
              </button>

              <button
                type="button"
                onClick={manejarCotizarWhatsapp}
                className="w-full py-2.5 px-4 border bg-transparent hover:bg-white text-white hover:text-[#172A38] border-white/40 font-mono text-[11px] uppercase tracking-widest font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cotizar por WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Overlay DOM nativo durante sesión WebXR */}
      <div
        id="cruda-ar-dom-overlay"
        className={`fixed inset-0 pointer-events-none z-50 flex flex-col justify-between p-6 ${arActivo ? 'block' : 'hidden'
          }`}
      >
        <div className="pointer-events-auto bg-[#111313]/90 backdrop-blur px-4 py-2.5 border border-[#B6A17E]/40 text-center max-w-md mx-auto">
          <p className="font-mono text-xs text-[#F1F0EB]">{guiaAr}</p>
        </div>
        <div className="pointer-events-auto flex justify-center">
          <button
            type="button"
            onClick={salirWebXR}
            className="bg-red-900/90 hover:bg-red-800 text-white font-mono text-xs uppercase tracking-widest px-6 py-3 border border-white/30 backdrop-blur shadow-2xl"
          >
            Salir de Realidad Aumentada
          </button>
        </div>
      </div>
    </section>
  );
};

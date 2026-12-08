import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Plus,
  RotateCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ACABADOS_COLORES,
  MULTIPLICADORES_ESCALA,
  TALLAS_CON_ESCALA,
  TODOS_LOS_IDS_COLORES,
  calcularPrecioConDescuento,
  calcularPrecioStlPorEscala,
  calcularStockTotalVariantes,
  esProductoMedidaUnica,
  normalizarPorcentajeDescuento,
  obtenerAcabadoInicial,
  obtenerAcabadosDisponibles,
  obtenerStockVariante,
  obtenerVariantePrincipal,
  tieneDescuentoActivo,
  type ColeccionProducto,
  type OpcionVarianteProducto,
  type ProductoCatalogo,
  type TallaProducto,
} from '../../compartido/catalogo';
import { actualizarMatera, subirMatera } from '../servicios/materasServicio';
import type { MateraStlServidor } from '../tipos/tienda';
import { obtenerMensajeError } from '../utilidades/errores';
import { formatearPrecioCop } from '../utilidades/formato';

interface PropiedadesFormularioMateraInline {
  modo: 'crear' | 'editar';
  productoInicial?: ProductoCatalogo;
  adminToken: string;
  alGuardar: (matera: MateraStlServidor) => void;
  alCancelar: () => void;
  alTokenExpirado: () => void;
  notificar: (mensaje: string) => void;
}

type ItemFotoFormulario =
  | { id: string; tipo: 'existente'; url: string }
  | { id: string; tipo: 'nueva'; file: File; previewUrl: string };

const COLECCIONES_DISPONIBLES: readonly ColeccionProducto[] = [
  'Personalizados STL',
  'Serie Monolítica',
  'Serie Facetada',
  'Terrazo Andino',
  'Serie Biomórfica',
];

type TallaEscala = Exclude<TallaProducto, 'UNICA'>;

interface EstadoFilaTalla {
  activa: boolean;
  priceCop: string;
  stock: string;
  dimensions: string;
  weightKg: string;
  label: string;
}

function inicializarFilasTallas(producto?: ProductoCatalogo): Record<TallaEscala, EstadoFilaTalla> {
  const precioBase = producto?.basePriceCop ?? 45000;
  const resultado = {} as Record<TallaEscala, EstadoFilaTalla>;
  const tieneVariantes = Boolean(producto?.variants && producto.variants.length > 0 && !esProductoMedidaUnica(producto?.variants));

  for (const size of TALLAS_CON_ESCALA) {
    const existente = producto?.variants.find((v) => v.size === size);
    const activa = tieneVariantes ? Boolean(existente) : true;
    resultado[size] = {
      activa,
      label: existente?.label || `Escala ${size}`,
      priceCop: String(existente?.priceCop ?? calcularPrecioStlPorEscala(precioBase, size)),
      stock: String(existente ? obtenerStockVariante(existente, producto?.stockCount ?? 0) : 2),
      dimensions: existente?.dimensions || MULTIPLICADORES_ESCALA[size].dimensions,
      weightKg: String(existente?.weightKg ?? parseFloat(MULTIPLICADORES_ESCALA[size].weight)),
    };
  }
  return resultado;
}

function esErrorDeSesion(mensaje: string): boolean {
  const m = mensaje.toLowerCase();
  return m.includes('expirada') || m.includes('token inválido') || m.includes('token de autenticación');
}

export const FormularioMateraInline: React.FC<PropiedadesFormularioMateraInline> = ({
  modo,
  productoInicial,
  adminToken,
  alGuardar,
  alCancelar,
  alTokenExpirado,
  notificar,
}) => {
  const fotosInputRef = useRef<HTMLInputElement>(null);
  const stlInputRef = useRef<HTMLInputElement>(null);
  const fotosRef = useRef<ItemFotoFormulario[]>([]);

  const [nombre, setNombre] = useState<string>(productoInicial?.name || '');
  const [precio, setPrecio] = useState<string>(String(productoInicial?.basePriceCop ?? 45000));
  const [modoTallas, setModoTallas] = useState<'unica' | 'sml'>(() =>
    esProductoMedidaUnica(productoInicial?.variants) ? 'unica' : 'sml'
  );
  const [medidaUnica, setMedidaUnica] = useState<string>(() => {
    const varUnica = productoInicial?.variants.find((v) => v.size === 'UNICA');
    const varPrincipal = obtenerVariantePrincipal(productoInicial?.variants);
    return varUnica?.dimensions || varPrincipal?.dimensions || MULTIPLICADORES_ESCALA.UNICA.dimensions;
  });
  const [pesoUnico, setPesoUnico] = useState<string>(() => {
    const varUnica = productoInicial?.variants.find((v) => v.size === 'UNICA');
    const varPrincipal = obtenerVariantePrincipal(productoInicial?.variants);
    return String(varUnica?.weightKg ?? varPrincipal?.weightKg ?? 8.2);
  });
  const [filasTallas, setFilasTallas] = useState<Record<TallaEscala, EstadoFilaTalla>>(() =>
    inicializarFilasTallas(productoInicial)
  );
  const [stock, setStock] = useState<string>(String(productoInicial?.stockCount ?? 3));
  const [descuentoActivo, setDescuentoActivo] = useState<boolean>(
    tieneDescuentoActivo(productoInicial?.discountActive, productoInicial?.discountPercent)
  );
  const [porcentajeDescuento, setPorcentajeDescuento] = useState<string>(
    String(productoInicial?.discountPercent && productoInicial.discountPercent > 0 ? productoInicial.discountPercent : 15)
  );
  const [categoria, setCategoria] = useState<ColeccionProducto>(
    productoInicial?.collection || 'Personalizados STL'
  );
  const [descripcion, setDescripcion] = useState<string>(productoInicial?.description || '');
  const [coloresDisponibles, setColoresDisponibles] = useState<string[]>(() => {
    if (productoInicial) {
      return obtenerAcabadosDisponibles(
        productoInicial.availableColorIds,
        productoInicial.defaultColorHex
      ).map((c) => c.id);
    }
    return [...TODOS_LOS_IDS_COLORES];
  });
  const [color, setColor] = useState<string>(() =>
    obtenerAcabadoInicial(productoInicial?.availableColorIds, productoInicial?.defaultColorHex).hex
  );

  const [archivoStl, setArchivoStl] = useState<File | null>(null);
  const [eliminarStl, setEliminarStl] = useState<boolean>(false);

  const [fotos, setFotos] = useState<ItemFotoFormulario[]>(() => {
    if (!productoInicial) return [];
    const urls =
      productoInicial.imageUrls && productoInicial.imageUrls.length > 0
        ? productoInicial.imageUrls
        : productoInicial.imageUrl
          ? [productoInicial.imageUrl]
          : [];
    return urls.map((url, idx) => ({
      id: `existente-${idx}-${url}`,
      tipo: 'existente' as const,
      url,
    }));
  });
  const [indiceArrastrado, setIndiceArrastrado] = useState<number | null>(null);
  const [indiceSobre, setIndiceSobre] = useState<number | null>(null);

  const [guardando, setGuardando] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  fotosRef.current = fotos;

  useEffect(() => {
    return () => {
      for (const f of fotosRef.current) {
        if (f.tipo === 'nueva') {
          URL.revokeObjectURL(f.previewUrl);
        }
      }
    };
  }, []);

  const precioNumerico = Math.max(0, Math.round(Number(precio) || 0));
  const stockNumerico = Math.max(0, Math.floor(Number(stock) || 0));
  const porcentajeNumerico = normalizarPorcentajeDescuento(porcentajeDescuento);
  const promoPreviewActiva = descuentoActivo && porcentajeNumerico > 0;

  const tallasActivas = TALLAS_CON_ESCALA.filter((s) => filasTallas[s].activa);
  const variantesPreview: OpcionVarianteProducto[] =
    modoTallas === 'unica'
      ? [
          {
            size: 'UNICA',
            label: 'Medida única',
            dimensions: medidaUnica.trim() || MULTIPLICADORES_ESCALA.UNICA.dimensions,
            weightKg: Math.max(0.1, parseFloat(pesoUnico) || 8.2),
            priceCop: precioNumerico,
            stock: stockNumerico,
            skuSuffix: 'UNICA',
          },
        ]
      : tallasActivas.map((size) => {
          const fila = filasTallas[size];
          return {
            size,
            label: fila.label || `Escala ${size}`,
            dimensions: fila.dimensions.trim() || MULTIPLICADORES_ESCALA[size].dimensions,
            weightKg: Math.max(0.1, parseFloat(fila.weightKg) || parseFloat(MULTIPLICADORES_ESCALA[size].weight)),
            priceCop: Math.max(0, Math.round(Number(fila.priceCop) || 0)),
            stock: Math.max(0, Math.floor(Number(fila.stock) || 0)),
            skuSuffix: size,
          };
        });

  const stockTotalPreview = calcularStockTotalVariantes(variantesPreview, stockNumerico);

  const variantePrincipalPreview = obtenerVariantePrincipal(variantesPreview);
  const precioPrincipalPreview = variantePrincipalPreview?.priceCop ?? precioNumerico;
  const precioFinalM = calcularPrecioConDescuento(precioPrincipalPreview, promoPreviewActiva, porcentajeNumerico);

  const actualizarFilaTalla = (size: TallaEscala, cambios: Partial<EstadoFilaTalla>) => {
    setFilasTallas((prev) => ({
      ...prev,
      [size]: { ...prev[size], ...cambios },
    }));
    if (cambios.priceCop !== undefined && (size === 'M' || tallasActivas.length === 1)) {
      setPrecio(cambios.priceCop);
    }
  };

  const alternarTalla = (size: TallaEscala) => {
    setFilasTallas((prev) => {
      const activas = TALLAS_CON_ESCALA.filter((s) => prev[s].activa);
      if (prev[size].activa && activas.length <= 1) {
        return prev;
      }
      return {
        ...prev,
        [size]: { ...prev[size], activa: !prev[size].activa },
      };
    });
  };

  const manejarSeleccionFotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const lista = Array.from(e.target.files || []);
    e.target.value = '';
    if (lista.length === 0) return;

    const agregadas: ItemFotoFormulario[] = lista.map((file, idx) => ({
      id: `nueva-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      tipo: 'nueva',
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setError(null);
    setFotos((prev) => [...prev, ...agregadas]);
  };

  const quitarFoto = (id: string) => {
    setFotos((prev) => {
      const objetivo = prev.find((f) => f.id === id);
      if (objetivo?.tipo === 'nueva') {
        URL.revokeObjectURL(objetivo.previewUrl);
      }
      return prev.filter((f) => f.id !== id);
    });
  };

  const moverFoto = (desdeIndice: number, haciaIndice: number) => {
    if (desdeIndice === haciaIndice) return;
    setFotos((prev) => {
      if (
        desdeIndice < 0 ||
        haciaIndice < 0 ||
        desdeIndice >= prev.length ||
        haciaIndice >= prev.length
      ) {
        return prev;
      }
      const copia = [...prev];
      const [movida] = copia.splice(desdeIndice, 1);
      copia.splice(haciaIndice, 0, movida);
      return copia;
    });
  };

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError('El nombre de la matera es obligatorio.');
      return;
    }
    if (modoTallas === 'unica' && (!Number.isFinite(Number(precio)) || Number(precio) < 0)) {
      setError('Ingresa un precio válido en COP.');
      return;
    }
    if (modoTallas === 'unica' && !medidaUnica.trim()) {
      setError('Ingresa las medidas de la matera (ej. Ø 26 × H 30 cm).');
      return;
    }
    if (modoTallas === 'sml' && variantesPreview.length === 0) {
      setError('Activa al menos una talla (S, M o L) o cambia a Medida única.');
      return;
    }
    if (!Number.isFinite(Number(stock)) || Number(stock) < 0) {
      setError('Ingresa un stock válido (0 o mayor).');
      return;
    }
    if (descuentoActivo && (porcentajeNumerico < 1 || porcentajeNumerico > 90)) {
      setError('Para aplicar promoción indica un porcentaje entre 1% y 90%.');
      return;
    }

    setGuardando(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append('nombre', nombre.trim());
      fd.append('precio', String(precioPrincipalPreview));
      fd.append('dimensiones', variantePrincipalPreview?.dimensions || medidaUnica.trim());
      fd.append('pesoKg', String(variantePrincipalPreview?.weightKg ?? (parseFloat(pesoUnico) || 8.2)));
      fd.append('variantes', JSON.stringify(variantesPreview));
      fd.append('stock', String(stockTotalPreview));
      fd.append('descuentoActivo', descuentoActivo ? 'true' : 'false');
      fd.append('porcentajeDescuento', descuentoActivo ? String(porcentajeNumerico) : '0');
      fd.append('categoria', categoria);
      fd.append('descripcion', descripcion.trim());
      fd.append('coloresDisponibles', JSON.stringify(coloresDisponibles));
      fd.append('color', obtenerAcabadoInicial(coloresDisponibles, color).hex);

      if (archivoStl) {
        fd.append('stl', archivoStl);
      }

      const imagenesConservar: string[] = [];
      const ordenImagenes: Array<{ tipo: 'existente'; url: string } | { tipo: 'nueva'; indice: number }> = [];
      let indiceNueva = 0;

      for (const item of fotos) {
        if (item.tipo === 'existente') {
          imagenesConservar.push(item.url);
          ordenImagenes.push({ tipo: 'existente', url: item.url });
        } else {
          fd.append('fotos', item.file);
          ordenImagenes.push({ tipo: 'nueva', indice: indiceNueva });
          indiceNueva += 1;
        }
      }

      if (modo === 'editar' && productoInicial) {
        fd.append('imagenesConservar', JSON.stringify(imagenesConservar));
        fd.append('ordenImagenes', JSON.stringify(ordenImagenes));
        if (eliminarStl && !archivoStl) {
          fd.append('eliminarStl', 'true');
        }
        const actualizada = await actualizarMatera(adminToken, productoInicial.id, fd);
        alGuardar(actualizada);
        notificar(`"${actualizada.nombre}" actualizada ($${formatearPrecioCop(actualizada.precio)} COP)`);
      } else {
        const creada = await subirMatera(adminToken, fd);
        alGuardar(creada);
        notificar(`"${creada.nombre}" creada en el catálogo`);
      }
    } catch (err: unknown) {
      const msg = obtenerMensajeError(err, 'No fue posible guardar los cambios en el servidor.');
      setError(msg);
      if (esErrorDeSesion(msg)) {
        alTokenExpirado();
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form
      onSubmit={manejarSubmit}
      onClick={(e) => e.stopPropagation()}
      className="border-2 border-[#B6A17E] bg-[#181B1C] p-5 flex flex-col justify-between gap-4 shadow-2xl sm:col-span-2 lg:col-span-1"
    >
      <div className="flex items-center justify-between border-b border-[#2A2E30] pb-2.5">
        <div>
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#B6A17E] block">
            {modo === 'crear' ? 'Nueva Pieza en Catálogo' : `Editando ${productoInicial?.reference || ''}`}
          </span>
          <h3 className="font-serif text-xl text-[#F1F0EB]">
            {modo === 'crear' ? 'Crear Matera' : productoInicial?.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={alCancelar}
          aria-label="Cancelar edición"
          className="p-1.5 border border-[#2A2E30] text-[#A7A7A2] hover:text-[#F1F0EB] hover:border-[#B6A17E] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3 text-xs">
        <div>
          <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
            Nombre *
          </label>
          <input
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Monolito Hexagonal"
            className="w-full bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-2.5 py-2 text-[#F1F0EB] outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
              {modoTallas === 'unica' ? 'Stock (uds) *' : 'Stock Total (suma tallas)'}
            </label>
            {modoTallas === 'unica' ? (
              <input
                type="number"
                required
                min="0"
                step="1"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-2.5 py-2 font-mono text-[#F1F0EB] outline-none"
              />
            ) : (
              <div className="w-full bg-[#111313] border border-[#2A2E30] px-2.5 py-2 font-mono text-[#B6A17E] font-bold">
                {stockTotalPreview} uds
              </div>
            )}
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
              Colección
            </label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value as ColeccionProducto)}
              className="w-full bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-2 py-2 font-mono text-[11px] text-[#F1F0EB] outline-none"
            >
              {COLECCIONES_DISPONIBLES.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tamaños y Medidas exactas */}
        <div className="p-2.5 bg-[#111313] border border-[#2A2E30] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#B6A17E]">
              Tamaños &amp; Medidas
            </span>
            <div className="inline-flex border border-[#2A2E30] bg-[#181B1C]">
              <button
                type="button"
                onClick={() => setModoTallas('unica')}
                className={`px-2 py-1 font-mono text-[9px] uppercase transition-colors ${
                  modoTallas === 'unica'
                    ? 'bg-[#B6A17E] text-[#111313] font-bold'
                    : 'text-[#A7A7A2] hover:text-[#F1F0EB]'
                }`}
              >
                Medida única
              </button>
              <button
                type="button"
                onClick={() => setModoTallas('sml')}
                className={`px-2 py-1 font-mono text-[9px] uppercase transition-colors ${
                  modoTallas === 'sml'
                    ? 'bg-[#B6A17E] text-[#111313] font-bold'
                    : 'text-[#A7A7A2] hover:text-[#F1F0EB]'
                }`}
              >
                Tallas S / M / L
              </button>
            </div>
          </div>

          {modoTallas === 'unica' ? (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-mono text-[9px] uppercase text-[#8C8C87] mb-1">
                  Precio (COP) *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="1000"
                  value={precio}
                  onChange={(e) => setPrecio(e.target.value)}
                  className="w-full bg-[#181B1C] border border-[#2A2E30] focus:border-[#B6A17E] px-2 py-1.5 font-mono text-[11px] text-[#F1F0EB] outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[9px] uppercase text-[#8C8C87] mb-1">
                  Medidas *
                </label>
                <input
                  type="text"
                  required
                  value={medidaUnica}
                  onChange={(e) => setMedidaUnica(e.target.value)}
                  placeholder="Ø 26 × H 30 cm"
                  className="w-full bg-[#181B1C] border border-[#2A2E30] focus:border-[#B6A17E] px-2 py-1.5 font-mono text-[11px] text-[#F1F0EB] outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[9px] uppercase text-[#8C8C87] mb-1">
                  Peso (kg)
                </label>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={pesoUnico}
                  onChange={(e) => setPesoUnico(e.target.value)}
                  className="w-full bg-[#181B1C] border border-[#2A2E30] focus:border-[#B6A17E] px-2 py-1.5 font-mono text-[11px] text-[#F1F0EB] outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {TALLAS_CON_ESCALA.map((size) => {
                    const activa = filasTallas[size].activa;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => alternarTalla(size)}
                        className={`px-2.5 py-1 font-mono text-[10px] uppercase border transition-colors ${
                          activa
                            ? 'bg-[#B6A17E]/20 border-[#B6A17E] text-[#F1F0EB] font-bold'
                            : 'bg-[#181B1C] border-[#2A2E30] text-[#8C8C87] hover:text-[#F1F0EB]'
                        }`}
                      >
                        {activa ? `✓ ${size}` : `+ ${size}`}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono text-[9px] text-[#8C8C87]">
                  Activa o quita tallas
                </span>
              </div>

              <div className="space-y-1.5">
                {tallasActivas.map((size) => {
                  const fila = filasTallas[size];
                  const stockFilaNum = Math.max(0, Math.floor(Number(fila.stock) || 0));
                  return (
                    <div
                      key={size}
                      className="p-2 bg-[#181B1C] border border-[#2A2E30] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-[#B6A17E] uppercase">
                            Talla {size}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 font-mono text-[8px] uppercase border ${
                              stockFilaNum === 0
                                ? 'border-red-500/40 bg-red-950/50 text-red-300'
                                : 'border-emerald-500/30 bg-emerald-950/40 text-emerald-300'
                            }`}
                          >
                            {stockFilaNum === 0 ? 'Agotada' : `${stockFilaNum} uds`}
                          </span>
                        </div>
                        {tallasActivas.length > 1 && (
                          <button
                            type="button"
                            onClick={() => alternarTalla(size)}
                            className="font-mono text-[9px] uppercase text-[#8C8C87] hover:text-red-300 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Quitar</span>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="block font-mono text-[8px] uppercase text-[#8C8C87] mb-0.5">
                            Precio COP
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1000"
                            value={fila.priceCop}
                            onChange={(e) => actualizarFilaTalla(size, { priceCop: e.target.value })}
                            className="w-full bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-1.5 py-1 font-mono text-[10px] text-[#F1F0EB] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[8px] uppercase text-[#8C8C87] mb-0.5">
                            Stock (uds)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={fila.stock}
                            onChange={(e) => actualizarFilaTalla(size, { stock: e.target.value })}
                            className="w-full bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-1.5 py-1 font-mono text-[10px] text-[#F1F0EB] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[8px] uppercase text-[#8C8C87] mb-0.5">
                            Medidas
                          </label>
                          <input
                            type="text"
                            value={fila.dimensions}
                            onChange={(e) => actualizarFilaTalla(size, { dimensions: e.target.value })}
                            className="w-full bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-1.5 py-1 font-mono text-[10px] text-[#F1F0EB] outline-none"
                          />
                        </div>
                        <div>
                          <label className="block font-mono text-[8px] uppercase text-[#8C8C87] mb-0.5">
                            Peso kg
                          </label>
                          <input
                            type="number"
                            min="0.1"
                            step="0.1"
                            value={fila.weightKg}
                            onChange={(e) => actualizarFilaTalla(size, { weightKg: e.target.value })}
                            className="w-full bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-1.5 py-1 font-mono text-[10px] text-[#F1F0EB] outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="p-2.5 bg-[#111313] border border-[#2A2E30] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#F1F0EB]">
              Promoción / Descuento
            </span>
            <button
              type="button"
              onClick={() => setDescuentoActivo((v) => !v)}
              className={`px-2.5 py-0.5 font-mono text-[10px] uppercase border transition-colors ${
                descuentoActivo
                  ? 'bg-[#D95D24] border-[#D95D24] text-white font-bold'
                  : 'bg-[#181B1C] border-[#2A2E30] text-[#A7A7A2]'
              }`}
            >
              {descuentoActivo ? 'Activo' : 'Sin descuento'}
            </button>
          </div>

          {descuentoActivo && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <label className="font-mono text-[10px] text-[#A7A7A2]">% OFF:</label>
                <input
                  type="number"
                  min="1"
                  max="90"
                  step="1"
                  value={porcentajeDescuento}
                  onChange={(e) => setPorcentajeDescuento(e.target.value)}
                  className="w-16 bg-[#181B1C] border border-[#B6A17E]/60 px-2 py-1 font-mono text-xs text-[#F1F0EB] outline-none"
                />
              </div>
              <div className="font-mono text-[10px] flex items-center gap-1.5">
                <span className="text-[#8C8C87] line-through">${formatearPrecioCop(precioPrincipalPreview)}</span>
                <span className="text-[#F38C5C] font-bold">→ ${formatearPrecioCop(precioFinalM)} COP</span>
              </div>
            </div>
          )}
        </div>

        <div className="px-2.5 py-1.5 bg-[#111313] border border-[#2A2E30] font-mono text-[10px] text-[#A7A7A2] flex flex-wrap items-center justify-between gap-1">
          <span>Wompi:</span>
          <span className="text-[#B6A17E]">
            {variantesPreview
              .map(
                (v) =>
                  `${v.size === 'UNICA' ? 'Única' : v.size} $${formatearPrecioCop(
                    calcularPrecioConDescuento(v.priceCop, promoPreviewActiva, porcentajeNumerico)
                  )}`
              )
              .join(' · ')}
          </span>
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
            Descripción
          </label>
          <textarea
            rows={2}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Concreto UHPC acabado mate, drenaje incluido..."
            className="w-full bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-2.5 py-1.5 text-[#F1F0EB] outline-none resize-none"
          />
        </div>

        <div className="p-2.5 bg-[#111313] border border-[#2A2E30] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#B6A17E]">
              Colores Disponibles ({coloresDisponibles.length})
            </span>
            <span className="font-mono text-[9px] text-[#8C8C87]">
              Mínimo 1 activo
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {ACABADOS_COLORES.map((acabado) => {
              const disponible = coloresDisponibles.includes(acabado.id);
              const esPrincipal = color.toLowerCase() === acabado.hex.toLowerCase();
              return (
                <div
                  key={acabado.id}
                  className={`flex items-center justify-between gap-1.5 px-2 py-1.5 border transition-colors ${
                    disponible
                      ? esPrincipal
                        ? 'border-[#B6A17E] bg-[#1D2021]'
                        : 'border-[#3A3E40] bg-[#181B1C]'
                      : 'border-[#242829] bg-[#121415] opacity-55'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setColoresDisponibles((prev) => {
                        if (prev.includes(acabado.id)) {
                          if (prev.length <= 1) return prev;
                          const siguiente = prev.filter((id) => id !== acabado.id);
                          if (color.toLowerCase() === acabado.hex.toLowerCase()) {
                            setColor(obtenerAcabadoInicial(siguiente).hex);
                          }
                          return siguiente;
                        }
                        return ACABADOS_COLORES.filter(
                          (c) => prev.includes(c.id) || c.id === acabado.id
                        ).map((c) => c.id);
                      });
                    }}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <span
                      className={`w-4 h-4 shrink-0 border flex items-center justify-center ${
                        disponible ? 'border-white/70' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: acabado.hex }}
                    >
                      {disponible && <Check className="w-2.5 h-2.5 text-[#111313] drop-shadow" />}
                    </span>
                    <span
                      className={`font-mono text-[9px] truncate ${
                        disponible ? 'text-[#F1F0EB] font-semibold' : 'text-[#8C8C87] line-through'
                      }`}
                    >
                      {acabado.name}
                    </span>
                  </button>

                  {disponible && (
                    <button
                      type="button"
                      onClick={() => setColor(acabado.hex)}
                      title="Usar como color inicial en la vista 3D"
                      className={`px-1.5 py-0.5 font-mono text-[8px] uppercase border shrink-0 transition-colors ${
                        esPrincipal
                          ? 'bg-[#B6A17E] text-[#111313] border-[#B6A17E] font-bold'
                          : 'border-[#2A2E30] text-[#8C8C87] hover:text-[#F1F0EB]'
                      }`}
                    >
                      {esPrincipal ? '3D' : 'Fijar'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Modelo 3D .STL */}
        <div className="p-2.5 bg-[#111313] border border-[#2A2E30] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#B6A17E] flex items-center gap-1.5">
              <RotateCw className="w-3 h-3" />
              <span>Modelo 3D .STL (1.ª vista · gira 360°)</span>
            </span>
            {modo === 'editar' && productoInicial?.stlUrl && !archivoStl && (
              <button
                type="button"
                onClick={() => setEliminarStl((v) => !v)}
                className={`font-mono text-[9px] uppercase px-2 py-0.5 border transition-colors ${
                  eliminarStl
                    ? 'border-red-500/60 bg-red-950/60 text-red-300'
                    : 'border-[#2A2E30] text-[#A7A7A2] hover:text-red-300'
                }`}
              >
                {eliminarStl ? 'Se quitará STL' : 'Quitar STL'}
              </button>
            )}
          </div>

          <input
            ref={stlInputRef}
            type="file"
            accept=".stl"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setArchivoStl(f);
              if (f) setEliminarStl(false);
            }}
            className="hidden"
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => stlInputRef.current?.click()}
              className="px-2.5 py-1.5 border border-[#2A2E30] hover:border-[#B6A17E] bg-[#181B1C] text-[#F1F0EB] font-mono text-[10px] uppercase flex items-center gap-1.5 transition-colors"
            >
              <Box className="w-3.5 h-3.5 text-[#B6A17E]" />
              <span>{archivoStl ? 'Cambiar .STL' : productoInicial?.stlUrl ? 'Reemplazar .STL' : 'Subir .STL'}</span>
            </button>

            <span className="font-mono text-[10px] text-[#A7A7A2] truncate">
              {archivoStl
                ? `${archivoStl.name} (${(archivoStl.size / 1024 / 1024).toFixed(2)} MB)`
                : productoInicial?.stlUrl && !eliminarStl
                  ? 'STL activo en rotación 3D'
                  : 'Sin archivo .STL'}
            </span>
          </div>
        </div>

        {/* Múltiples Fotos Opcionales (Sin límite) */}
        <div className="p-2.5 bg-[#111313] border border-[#2A2E30] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#F1F0EB] flex items-center gap-1.5">
              <ImageIcon className="w-3 h-3 text-[#B6A17E]" />
              <span>Fotos del producto ({fotos.length})</span>
            </span>

            <input
              ref={fotosInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={manejarSeleccionFotos}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fotosInputRef.current?.click()}
              className="px-2.5 py-1 border border-[#B6A17E]/50 hover:bg-[#B6A17E] text-[#B6A17E] hover:text-[#111313] font-mono text-[10px] uppercase flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>Agregar fotos</span>
            </button>
          </div>

          <p className="font-mono text-[9px] text-[#8C8C87]">
            Sin límite · La vista 3D STL siempre va primero. Arrastra o usa ← → para reordenar.
          </p>

          {fotos.length === 0 ? (
            <p className="font-mono text-[10px] text-[#8C8C87]">
              Sin fotos adicionales (opcional). Se mostrará solo la vista 3D 360°.
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1 max-h-64 overflow-y-auto pr-1">
              {fotos.map((item, idx) => {
                const src = item.tipo === 'existente' ? item.url : item.previewUrl;
                const alt = item.tipo === 'existente' ? `Foto ${idx + 1}` : item.file.name;
                const esDestino = indiceSobre === idx && indiceArrastrado !== idx;
                return (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={() => setIndiceArrastrado(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (indiceSobre !== idx) setIndiceSobre(idx);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (indiceArrastrado !== null) {
                        moverFoto(indiceArrastrado, idx);
                      }
                      setIndiceArrastrado(null);
                      setIndiceSobre(null);
                    }}
                    onDragEnd={() => {
                      setIndiceArrastrado(null);
                      setIndiceSobre(null);
                    }}
                    className={`relative aspect-square border bg-[#181B1C] overflow-hidden cursor-grab active:cursor-grabbing transition-all ${
                      esDestino
                        ? 'border-[#B6A17E] ring-2 ring-[#B6A17E]'
                        : item.tipo === 'nueva'
                          ? 'border-[#B6A17E]/60'
                          : 'border-[#2A2E30]'
                    } ${indiceArrastrado === idx ? 'opacity-50' : 'opacity-100'}`}
                  >
                    <img src={src} alt={alt} draggable={false} className="w-full h-full object-cover" />

                    <span className="absolute top-1 left-1 px-1 py-0.5 bg-black/80 text-[#F1F0EB] font-mono text-[8px] leading-none">
                      #{idx + 1}
                    </span>

                    <button
                      type="button"
                      onClick={() => quitarFoto(item.id)}
                      aria-label={`Eliminar foto ${idx + 1}`}
                      className="absolute top-1 right-1 p-0.5 bg-black/80 text-white hover:bg-red-600 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>

                    <div className="absolute bottom-1 inset-x-1 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moverFoto(idx, idx - 1)}
                        aria-label={`Mover foto ${idx + 1} a la izquierda`}
                        className="p-0.5 bg-black/80 text-[#F1F0EB] hover:bg-[#B6A17E] hover:text-[#111313] disabled:opacity-30 transition-colors"
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === fotos.length - 1}
                        onClick={() => moverFoto(idx, idx + 1)}
                        aria-label={`Mover foto ${idx + 1} a la derecha`}
                        className="p-0.5 bg-black/80 text-[#F1F0EB] hover:bg-[#B6A17E] hover:text-[#111313] disabled:opacity-30 transition-colors"
                      >
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="p-2 bg-red-950/60 border border-red-500/50 font-mono text-[10px] text-red-200">
          {error}
        </div>
      )}

      <div className="flex items-center gap-2 pt-2 border-t border-[#2A2E30]">
        <button
          type="button"
          onClick={alCancelar}
          disabled={guardando}
          className="w-1/3 py-2 border border-[#2A2E30] hover:border-[#6B6B66] font-mono text-[10px] uppercase text-[#A7A7A2] hover:text-[#F1F0EB] disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={guardando}
          className="w-2/3 py-2 bg-[#B6A17E] hover:bg-[#C7B390] disabled:opacity-50 text-[#111313] font-mono text-[10px] uppercase font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          {modo === 'crear' ? <Upload className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
          <span>{guardando ? 'Guardando...' : modo === 'crear' ? 'Crear Matera' : 'Guardar Cambios'}</span>
        </button>
      </div>
    </form>
  );
};

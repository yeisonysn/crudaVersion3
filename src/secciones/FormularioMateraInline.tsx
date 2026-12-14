import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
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
  derivarColoresDesdeVariantes,
  distribuirStockEnColores,
  formatearEtiquetaTalla,
  generarSufijoSkuTalla,
  limpiarNombreTalla,
  normalizarPorcentajeDescuento,
  obtenerAcabadoInicial,
  obtenerAcabadoPorHex,
  obtenerAcabadosDisponibles,
  obtenerDescuentoVariante,
  obtenerStockVariante,
  obtenerVariantePrincipal,
  resumirDescuentoProducto,
  type ColeccionProducto,
  type OpcionVarianteProducto,
  type ProductoCatalogo,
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

interface EstadoFilaTamano {
  uid: string;
  size: string;
  priceCop: string;
  stockByColor: Record<string, string>;
  discountActive: boolean;
  discountPercent: string;
  dimensions: string;
  weightKg: string;
  label: string;
}

function crearUidTamano(): string {
  return `tam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function crearMapaStockInicial(
  stockInicial: number,
  coloresActivos: readonly string[],
  colorInicialId: string,
  previo?: Record<string, number>
): Record<string, string> {
  const resultado: Record<string, string> = {};
  if (previo && Object.keys(previo).length > 0) {
    for (const c of ACABADOS_COLORES) {
      resultado[c.id] = String(Math.max(0, Math.floor(previo[c.id] ?? 0)));
    }
    return resultado;
  }
  const repartido = distribuirStockEnColores(stockInicial, coloresActivos, colorInicialId);
  for (const c of ACABADOS_COLORES) {
    resultado[c.id] = String(repartido[c.id] ?? 0);
  }
  return resultado;
}

function inicializarFilasTamanos(producto?: ProductoCatalogo): EstadoFilaTamano[] {
  const coloresActivos = producto
    ? obtenerAcabadosDisponibles(producto.availableColorIds, producto.defaultColorHex).map((c) => c.id)
    : [...TODOS_LOS_IDS_COLORES];
  const colorInicialId = producto
    ? obtenerAcabadoInicial(producto.availableColorIds, producto.defaultColorHex).id
    : TODOS_LOS_IDS_COLORES[0];

  if (producto && producto.variants.length > 0) {
    return producto.variants.map((v, idx) => {
      const { activo, porcentaje } = obtenerDescuentoVariante(
        v,
        producto.discountActive,
        producto.discountPercent
      );
      return {
        uid: `tam-init-${idx}-${v.size}`,
        size: v.size,
        label: v.label || v.size,
        priceCop: String(v.priceCop),
        stockByColor: crearMapaStockInicial(
          obtenerStockVariante(v, producto.stockCount),
          coloresActivos,
          colorInicialId,
          v.stockByColor
        ),
        discountActive: activo,
        discountPercent: String(
          porcentaje > 0
            ? porcentaje
            : producto.discountPercent && producto.discountPercent > 0
              ? producto.discountPercent
              : 15
        ),
        dimensions: v.dimensions || MULTIPLICADORES_ESCALA.M.dimensions,
        weightKg: String(v.weightKg ?? 8.2),
      };
    });
  }

  return [
    {
      uid: crearUidTamano(),
      size: 'Estándar',
      label: 'Estándar',
      priceCop: String(producto?.basePriceCop ?? 45000),
      stockByColor: crearMapaStockInicial(producto?.stockCount ?? 3, coloresActivos, colorInicialId),
      discountActive: false,
      discountPercent: '15',
      dimensions: 'Ø 26 × H 30 cm',
      weightKg: '8.2',
    },
  ];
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
  const [filasTamanos, setFilasTamanos] = useState<EstadoFilaTamano[]>(() =>
    inicializarFilasTamanos(productoInicial)
  );
  const [porcentajeDescuentoGlobal, setPorcentajeDescuentoGlobal] = useState<string>(
    String(productoInicial?.discountPercent && productoInicial.discountPercent > 0 ? productoInicial.discountPercent : 15)
  );
  const [categoria, setCategoria] = useState<ColeccionProducto>(
    productoInicial?.collection || 'Personalizados STL'
  );
  const [descripcion, setDescripcion] = useState<string>(productoInicial?.description || '');
  const [color, setColor] = useState<string>(() =>
    obtenerAcabadoInicial(productoInicial?.availableColorIds, productoInicial?.defaultColorHex).hex
  );

  const [archivoStl, setArchivoStl] = useState<File | null>(null);
  const [eliminarStl, setEliminarStl] = useState<boolean>(false);
  const [urlFotoExterna, setUrlFotoExterna] = useState<string>('');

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

  const porcentajeGlobalNumerico = normalizarPorcentajeDescuento(porcentajeDescuentoGlobal);

  const variantesPreview: OpcionVarianteProducto[] = filasTamanos.map((fila) => {
    const sizeLimpio = limpiarNombreTalla(fila.size) || 'Estándar';
    const stockByColorNum: Record<string, number> = {};
    let stockSum = 0;
    for (const c of ACABADOS_COLORES) {
      const val = Math.max(0, Math.floor(Number(fila.stockByColor[c.id]) || 0));
      stockByColorNum[c.id] = val;
      stockSum += val;
    }
    const pctFila = normalizarPorcentajeDescuento(fila.discountPercent);
    const promoFilaOk = fila.discountActive && pctFila > 0;
    return {
      size: sizeLimpio,
      label: sizeLimpio === 'UNICA' ? 'Medida única' : fila.label.trim() || sizeLimpio,
      dimensions: fila.dimensions.trim() || MULTIPLICADORES_ESCALA.M.dimensions,
      weightKg: Math.max(0.1, parseFloat(fila.weightKg) || 8.2),
      priceCop: Math.max(0, Math.round(Number(fila.priceCop) || 0)),
      stock: stockSum,
      stockByColor: stockByColorNum,
      discountActive: promoFilaOk,
      discountPercent: promoFilaOk ? pctFila : 0,
      skuSuffix: generarSufijoSkuTalla(sizeLimpio),
    };
  });

  const coloresDerivadosPreview = derivarColoresDesdeVariantes(variantesPreview, color);
  const stockTotalPreview = calcularStockTotalVariantes(variantesPreview, 0);
  const cantidadTamanosEnPromo = variantesPreview.filter((v) => v.discountActive).length;

  const variantePrincipalPreview = obtenerVariantePrincipal(variantesPreview);
  const precioPrincipalPreview = variantePrincipalPreview?.priceCop ?? 0;

  const actualizarFilaTamano = (uid: string, cambios: Partial<EstadoFilaTamano>) => {
    setFilasTamanos((prev) =>
      prev.map((fila) => (fila.uid === uid ? { ...fila, ...cambios } : fila))
    );
  };

  const actualizarStockColorFila = (uid: string, colorId: string, valor: string) => {
    setFilasTamanos((prev) =>
      prev.map((fila) =>
        fila.uid === uid
          ? {
              ...fila,
              stockByColor: {
                ...fila.stockByColor,
                [colorId]: valor,
              },
            }
          : fila
      )
    );
  };

  const aplicarPromoATodosTamanos = (activar: boolean, pct?: string) => {
    const pctStr = pct ?? (porcentajeGlobalNumerico > 0 ? String(porcentajeGlobalNumerico) : '15');
    setFilasTamanos((prev) =>
      prev.map((fila) => ({
        ...fila,
        discountActive: activar,
        discountPercent: pctStr,
      }))
    );
  };

  const agregarTamano = () => {
    const colorInicialId = obtenerAcabadoPorHex(color).id;
    setFilasTamanos((prev) => {
      if (prev.length >= 12) return prev;
      const ultima = prev[prev.length - 1];
      const baseNum = prev.length + 1;
      return [
        ...prev,
        {
          uid: crearUidTamano(),
          size: `Medida ${baseNum}`,
          label: `Medida ${baseNum}`,
          priceCop: ultima?.priceCop || '45000',
          stockByColor: crearMapaStockInicial(2, [colorInicialId], colorInicialId),
          discountActive: false,
          discountPercent: porcentajeDescuentoGlobal || '15',
          dimensions: ultima?.dimensions || 'Ø 26 × H 30 cm',
          weightKg: ultima?.weightKg || '8.2',
        },
      ];
    });
  };

  const agregarPlantillaSml = () => {
    const colorInicialId = obtenerAcabadoPorHex(color).id;
    setFilasTamanos((prev) => {
      const existentes = new Set(prev.map((f) => limpiarNombreTalla(f.size).toLowerCase()));
      const basePrecio = Number(prev[0]?.priceCop) > 0 ? Number(prev[0].priceCop) : 45000;
      const agregadas: EstadoFilaTamano[] = [];
      for (const s of TALLAS_CON_ESCALA) {
        if (existentes.has(s.toLowerCase())) continue;
        agregadas.push({
          uid: crearUidTamano(),
          size: s,
          label: `Escala ${s}`,
          priceCop: String(calcularPrecioStlPorEscala(basePrecio, s)),
          stockByColor: crearMapaStockInicial(2, [colorInicialId], colorInicialId),
          discountActive: false,
          discountPercent: porcentajeDescuentoGlobal || '15',
          dimensions: MULTIPLICADORES_ESCALA[s].dimensions,
          weightKg: String(parseFloat(MULTIPLICADORES_ESCALA[s].weight)),
        });
      }
      if (agregadas.length === 0) return prev;
      return [...prev, ...agregadas].slice(0, 12);
    });
  };

  const eliminarTamano = (uid: string) => {
    setFilasTamanos((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((f) => f.uid !== uid);
    });
  };

  const moverTamano = (indice: number, direccion: -1 | 1) => {
    setFilasTamanos((prev) => {
      const destino = indice + direccion;
      if (destino < 0 || destino >= prev.length) return prev;
      const copia = [...prev];
      const [item] = copia.splice(indice, 1);
      copia.splice(destino, 0, item);
      return copia;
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
    if (filasTamanos.length === 0) {
      setError('Define al menos un tamaño para la matera.');
      return;
    }
    const nombresVistos = new Set<string>();
    for (const fila of filasTamanos) {
      const sizeLimpio = limpiarNombreTalla(fila.size);
      if (!sizeLimpio) {
        setError('Cada tamaño debe tener un nombre válido (ej. Mini, 15cm, M o Única).');
        return;
      }
      const clave = sizeLimpio.toLowerCase();
      if (nombresVistos.has(clave)) {
        setError(`El tamaño "${sizeLimpio}" está repetido. Usa nombres distintos.`);
        return;
      }
      nombresVistos.add(clave);
      const precioFila = Number(fila.priceCop);
      if (!Number.isFinite(precioFila) || precioFila < 0) {
        setError(`Ingresa un precio válido (0 o mayor) para "${sizeLimpio}".`);
        return;
      }
      for (const c of ACABADOS_COLORES) {
        const rawStockColor = fila.stockByColor[c.id] ?? '0';
        const stockColorNum = Number(rawStockColor);
        if (!Number.isFinite(stockColorNum) || stockColorNum < 0) {
          setError(`Ingresa un stock válido (0 o mayor) para "${sizeLimpio}".`);
          return;
        }
      }
      if (fila.discountActive) {
        const pctFila = normalizarPorcentajeDescuento(fila.discountPercent);
        if (pctFila < 1 || pctFila > 90) {
          setError(`Para activar promoción en "${sizeLimpio}" indica entre 1% y 90%.`);
          return;
        }
      }
    }

    const coloresDerivadosSubmit = derivarColoresDesdeVariantes(variantesPreview, color);
    const resumenDescSubmit = resumirDescuentoProducto(variantesPreview);

    setGuardando(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append('nombre', nombre.trim());
      fd.append('precio', String(precioPrincipalPreview));
      fd.append('dimensiones', variantePrincipalPreview?.dimensions || 'Ø 26 × H 30 cm');
      fd.append('pesoKg', String(variantePrincipalPreview?.weightKg ?? 8.2));
      fd.append('variantes', JSON.stringify(variantesPreview));
      fd.append('stock', String(stockTotalPreview));
      fd.append('descuentoActivo', resumenDescSubmit.discountActive ? 'true' : 'false');
      fd.append('porcentajeDescuento', String(resumenDescSubmit.discountPercent));
      fd.append('categoria', categoria);
      fd.append('descripcion', descripcion.trim());
      fd.append('coloresDisponibles', JSON.stringify(coloresDerivadosSubmit));
      fd.append('color', obtenerAcabadoInicial(coloresDerivadosSubmit, color).hex);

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
        if (imagenesConservar.length > 0) {
          fd.append('imagenesConservar', JSON.stringify(imagenesConservar));
          fd.append('ordenImagenes', JSON.stringify(ordenImagenes));
        }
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
              Stock Total ({filasTamanos.length} {filasTamanos.length === 1 ? 'tamaño' : 'tamaños'})
            </label>
            <div className="w-full bg-[#111313] border border-[#2A2E30] px-2.5 py-2 font-mono text-[#B6A17E] font-bold">
              {stockTotalPreview} uds
            </div>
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

        {/* Tamaños y Medidas libres */}
        <div className="p-2.5 bg-[#111313] border border-[#2A2E30] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#B6A17E]">
              Tamaños &amp; Medidas ({filasTamanos.length})
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={agregarPlantillaSml}
                className="px-2 py-1 font-mono text-[9px] uppercase border border-[#2A2E30] bg-[#181B1C] text-[#A7A7A2] hover:text-[#F1F0EB] hover:border-[#B6A17E] transition-colors"
                title="Añadir tamaños base S, M y L que falten"
              >
                + Plantilla S/M/L
              </button>
              <button
                type="button"
                onClick={agregarTamano}
                disabled={filasTamanos.length >= 12}
                className="px-2.5 py-1 font-mono text-[9px] uppercase font-bold bg-[#B6A17E] text-[#111313] hover:bg-[#D5C8B5] disabled:opacity-40 inline-flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Agregar tamaño</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {filasTamanos.map((fila, idx) => {
              const stockFilaNum = ACABADOS_COLORES.reduce(
                (acc, c) => acc + Math.max(0, Math.floor(Number(fila.stockByColor[c.id]) || 0)),
                0
              );
              const pctFilaNum = normalizarPorcentajeDescuento(fila.discountPercent);
              const promoFilaActiva = fila.discountActive && pctFilaNum > 0;
              const precioFilaNum = Math.max(0, Math.round(Number(fila.priceCop) || 0));
              const precioFilaPromo = calcularPrecioConDescuento(
                precioFilaNum,
                promoFilaActiva,
                pctFilaNum
              );
              return (
                <div
                  key={fila.uid}
                  className="p-2 bg-[#181B1C] border border-[#2A2E30] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <input
                        type="text"
                        required
                        maxLength={28}
                        value={fila.size}
                        onChange={(e) => actualizarFilaTamano(fila.uid, { size: e.target.value })}
                        placeholder="Ej: Mini, 15cm, M, XL, Única"
                        aria-label={`Nombre del tamaño ${idx + 1}`}
                        className="flex-1 min-w-0 bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-2 py-1 font-mono text-[10px] font-bold text-[#B6A17E] outline-none"
                      />
                      <span
                        className={`shrink-0 px-1.5 py-0.5 font-mono text-[8px] uppercase border ${
                          stockFilaNum === 0
                            ? 'border-red-500/40 bg-red-950/50 text-red-300'
                            : 'border-emerald-500/30 bg-emerald-950/40 text-emerald-300'
                        }`}
                      >
                        {stockFilaNum === 0 ? 'Agotado' : `${stockFilaNum} uds`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {filasTamanos.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => moverTamano(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Subir tamaño"
                            className="p-1 border border-[#2A2E30] text-[#A7A7A2] hover:text-[#F1F0EB] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moverTamano(idx, 1)}
                            disabled={idx === filasTamanos.length - 1}
                            aria-label="Bajar tamaño"
                            className="p-1 border border-[#2A2E30] text-[#A7A7A2] hover:text-[#F1F0EB] disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => eliminarTamano(fila.uid)}
                            className="px-1.5 py-1 font-mono text-[9px] uppercase text-[#8C8C87] hover:text-red-300 inline-flex items-center gap-1"
                            aria-label={`Eliminar tamaño ${fila.size}`}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Eliminar</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block font-mono text-[8px] uppercase text-[#8C8C87] mb-0.5">
                        Precio COP
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={fila.priceCop}
                        onChange={(e) => actualizarFilaTamano(fila.uid, { priceCop: e.target.value })}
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
                        onChange={(e) => actualizarFilaTamano(fila.uid, { dimensions: e.target.value })}
                        placeholder="Ø 26 × H 30 cm"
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
                        onChange={(e) => actualizarFilaTamano(fila.uid, { weightKg: e.target.value })}
                        className="w-full bg-[#111313] border border-[#2A2E30] focus:border-[#B6A17E] px-1.5 py-1 font-mono text-[10px] text-[#F1F0EB] outline-none"
                      />
                    </div>
                  </div>
                  <div className="pt-1 border-t border-[#2A2E30]/80 space-y-1">
                    <span className="block font-mono text-[8px] uppercase tracking-wider text-[#8C8C87]">
                      Stock por color en este tamaño (0 = no disponible)
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {ACABADOS_COLORES.map((c) => {
                        const valStr = fila.stockByColor[c.id] ?? '0';
                        const valNum = Math.max(0, Math.floor(Number(valStr) || 0));
                        return (
                          <div
                            key={c.id}
                            className={`flex items-center justify-between gap-1.5 px-1.5 py-1 border bg-[#111313] ${
                              valNum === 0
                                ? 'border-[#242829] opacity-65'
                                : 'border-[#B6A17E]/45'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                                style={{ backgroundColor: c.hex }}
                              />
                              <span
                                className="font-mono text-[9px] text-[#C8C7C2] truncate"
                                title={c.name}
                              >
                                {c.name.split(' ')[0]}
                              </span>
                            </div>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={valStr}
                              onChange={(e) =>
                                actualizarStockColorFila(fila.uid, c.id, e.target.value)
                              }
                              aria-label={`Stock color ${c.name} en ${fila.size}`}
                              className="w-10 bg-[#181B1C] border border-[#2A2E30] focus:border-[#B6A17E] px-1 py-0.5 text-center font-mono text-[10px] text-[#F1F0EB] outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="pt-1 border-t border-[#2A2E30]/80 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          actualizarFilaTamano(fila.uid, { discountActive: !fila.discountActive })
                        }
                        className={`px-2 py-0.5 font-mono text-[9px] uppercase border transition-colors ${
                          fila.discountActive
                            ? 'bg-[#D95D24] border-[#D95D24] text-white font-bold'
                            : 'bg-[#111313] border-[#2A2E30] text-[#A7A7A2] hover:text-[#F1F0EB]'
                        }`}
                      >
                        {fila.discountActive ? 'Promo activa' : 'Sin promo'}
                      </button>
                      {fila.discountActive && (
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-[9px] text-[#A7A7A2]">%</span>
                          <input
                            type="number"
                            min="1"
                            max="90"
                            step="1"
                            value={fila.discountPercent}
                            onChange={(e) =>
                              actualizarFilaTamano(fila.uid, { discountPercent: e.target.value })
                            }
                            aria-label={`Porcentaje descuento para ${fila.size}`}
                            className="w-12 bg-[#111313] border border-[#D95D24]/60 px-1.5 py-0.5 font-mono text-[10px] text-[#F38C5C] font-bold outline-none"
                          />
                        </div>
                      )}
                    </div>
                    {promoFilaActiva && (
                      <div className="font-mono text-[9px] flex items-center gap-1">
                        <span className="text-[#8C8C87] line-through">
                          ${formatearPrecioCop(precioFilaNum)}
                        </span>
                        <span className="text-[#F38C5C] font-bold">
                          → ${formatearPrecioCop(precioFilaPromo)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-2.5 bg-[#111313] border border-[#2A2E30] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#F1F0EB]">
              Promoción rápida ({cantidadTamanosEnPromo}/{variantesPreview.length} tamaños)
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="1"
                max="90"
                step="1"
                value={porcentajeDescuentoGlobal}
                onChange={(e) => setPorcentajeDescuentoGlobal(e.target.value)}
                aria-label="Porcentaje global para aplicar a todos"
                className="w-12 bg-[#181B1C] border border-[#B6A17E]/50 px-1.5 py-0.5 font-mono text-[10px] text-[#F1F0EB] outline-none"
              />
              <span className="font-mono text-[10px] text-[#A7A7A2]">%</span>
              <button
                type="button"
                onClick={() => aplicarPromoATodosTamanos(true)}
                className="px-2 py-0.5 bg-[#D95D24] hover:bg-[#BF4E1B] text-white font-mono text-[9px] uppercase font-bold transition-colors"
              >
                Aplicar a todos
              </button>
              {cantidadTamanosEnPromo > 0 && (
                <button
                  type="button"
                  onClick={() => aplicarPromoATodosTamanos(false)}
                  className="px-2 py-0.5 bg-[#181B1C] border border-[#2A2E30] hover:border-red-400 text-[#A7A7A2] hover:text-red-300 font-mono text-[9px] uppercase transition-colors"
                >
                  Quitar todos
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="px-2.5 py-1.5 bg-[#111313] border border-[#2A2E30] font-mono text-[10px] text-[#A7A7A2] flex flex-wrap items-center justify-between gap-1">
          <span>Wompi:</span>
          <span className="text-[#B6A17E]">
            {variantesPreview
              .map((v) => {
                const { activo: descVar, porcentaje: pctVar } = obtenerDescuentoVariante(v);
                return `${formatearEtiquetaTalla(v.size)}: $${formatearPrecioCop(
                  calcularPrecioConDescuento(v.priceCop, descVar, pctVar)
                )}${descVar ? ` (-${pctVar}%)` : ''}`;
              })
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

        <div className="px-2.5 py-2 bg-[#111313] border border-[#2A2E30] flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[10px]">
            <span className="uppercase tracking-wider text-[#B6A17E] block">
              Color inicial 3D
            </span>
            <span className="text-[9px] text-[#8C8C87]">
              Colores activos se toman del stock de arriba ({coloresDerivadosPreview.length})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {ACABADOS_COLORES.map((acabado) => {
              const tieneStockEnAlguno = coloresDerivadosPreview.includes(acabado.id);
              const esPrincipal = color.toLowerCase() === acabado.hex.toLowerCase();
              return (
                <button
                  key={acabado.id}
                  type="button"
                  onClick={() => setColor(acabado.hex)}
                  title={`${acabado.name}${tieneStockEnAlguno ? ' (con stock)' : ' (sin stock)'}`}
                  aria-label={`Color inicial 3D ${acabado.name}`}
                  className={`w-6 h-6 rounded-full border flex items-center justify-center transition-all ${
                    esPrincipal
                      ? 'border-[#B6A17E] ring-2 ring-[#B6A17E] scale-110'
                      : tieneStockEnAlguno
                        ? 'border-white/40 opacity-90 hover:opacity-100'
                        : 'border-white/15 opacity-30 hover:opacity-60'
                  }`}
                  style={{ backgroundColor: acabado.hex }}
                >
                  {esPrincipal && <Check className="w-3 h-3 text-[#111313] drop-shadow" />}
                </button>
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
            La foto #1 es la portada en catálogo, Asesor IA y correo del cliente. Arrastra o usa ← → para reordenar.
          </p>

          <div className="flex gap-1.5">
            <input
              type="url"
              value={urlFotoExterna}
              onChange={(e) => setUrlFotoExterna(e.target.value)}
              placeholder="O pega URL pública de imagen (https://...)"
              className="flex-1 bg-[#181B1C] border border-[#2A2E30] focus:border-[#B6A17E] px-2.5 py-1.5 font-mono text-[10px] text-[#F1F0EB] placeholder:text-[#787A76] outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const limpia = urlFotoExterna.trim();
                if (!/^https?:\/\/.+/i.test(limpia) && !limpia.startsWith('/')) {
                  setError('Ingresa una URL válida que empiece por https:// o /.');
                  return;
                }
                setError(null);
                setFotos((prev) => [
                  ...prev,
                  {
                    id: `url-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    tipo: 'existente',
                    url: limpia,
                  },
                ]);
                setUrlFotoExterna('');
              }}
              className="px-2.5 py-1.5 border border-[#2A2E30] hover:border-[#B6A17E] text-[#F1F0EB] font-mono text-[10px] uppercase transition-colors"
            >
              + URL
            </button>
          </div>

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
                      {idx === 0 ? '#1 Portada' : `#${idx + 1}`}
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

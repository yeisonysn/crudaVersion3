import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Plus, RotateCcw, Scan, Search, SlidersHorizontal, Tag } from 'lucide-react';
import {
  ACABADOS_COLORES,
  productoTieneAlgunaOfertaEnStock,
  type OpcionAcabadoColor,
  type OpcionVarianteProducto,
  type ProductoCatalogo,
  type TallaProducto,
} from '../../compartido/catalogo';
import { ProductCard } from '../componentes/ProductCard';
import { eliminarMatera } from '../servicios/materasServicio';
import type { MateraStlServidor } from '../tipos/tienda';
import { obtenerMensajeError } from '../utilidades/errores';
import { FormularioMateraInline } from './FormularioMateraInline';

interface PropiedadesCatalogo {
  productos: ProductoCatalogo[];
  alSeleccionarProducto: (producto: ProductoCatalogo, tallaInicial?: TallaProducto, acabadoInicialId?: string) => void;
  alComprarRapido?: (producto: ProductoCatalogo, variante: OpcionVarianteProducto, acabado: OpcionAcabadoColor) => void;
  categoriaActiva?: string;
  alCambiarCategoria?: (categoria: string) => void;
  busquedaTexto?: string;
  alCambiarBusqueda?: (texto: string) => void;
  modoAdmin?: boolean;
  adminToken?: string;
  abrirCreacionDesdeBarra?: number;
  alAgregarMatera?: (matera: MateraStlServidor) => void;
  alActualizarMatera?: (matera: MateraStlServidor) => void;
  alEliminarMatera?: (id: string) => void;
  alTokenExpirado?: () => void;
  notificar?: (mensaje: string) => void;
  activarFiltroOfertasToken?: number;
}

const CATEGORIAS_FILTRO = [
  'Todas',
  'Serie Monolítica',
  'Serie Facetada',
  'Terrazo Andino',
  'Serie Biomórfica',
  'Modelos STL',
] as const;

const TALLAS_FILTRO = ['Todas', 'S', 'M', 'L', 'UNICA'] as const;

export const CatalogoSeccion: React.FC<PropiedadesCatalogo> = ({
  productos,
  alSeleccionarProducto,
  alComprarRapido,
  categoriaActiva: categoriaControlada,
  alCambiarCategoria,
  busquedaTexto = '',
  alCambiarBusqueda,
  modoAdmin = false,
  adminToken = '',
  abrirCreacionDesdeBarra = 0,
  alAgregarMatera,
  alActualizarMatera,
  alEliminarMatera,
  alTokenExpirado,
  notificar,
  activarFiltroOfertasToken = 0,
}) => {
  const [categoriaInterna, setCategoriaInterna] = useState<string>('Todas');
  const categoriaActiva = categoriaControlada ?? categoriaInterna;
  const setCategoriaActiva = (cat: string) => {
    if (alCambiarCategoria) {
      alCambiarCategoria(cat);
    } else {
      setCategoriaInterna(cat);
    }
  };

  const [colorFiltroId, setColorFiltroId] = useState<string | null>(null);
  const [tallaFiltro, setTallaFiltro] = useState<string>('Todas');
  const [filtrosMovilAbiertos, setFiltrosMovilAbiertos] = useState<boolean>(false);
  const [dimensionesAbiertas, setDimensionesAbiertas] = useState<boolean>(true);

  const [creandoInline, setCreandoInline] = useState<boolean>(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [confirmandoEliminarId, setConfirmandoEliminarId] = useState<string | null>(null);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);

  useEffect(() => {
    if (!modoAdmin) {
      setCreandoInline(false);
      setEditandoId(null);
      setConfirmandoEliminarId(null);
    }
  }, [modoAdmin]);

  useEffect(() => {
    if (modoAdmin && abrirCreacionDesdeBarra > 0) {
      setCreandoInline(true);
      setEditandoId(null);
      setConfirmandoEliminarId(null);
    }
  }, [modoAdmin, abrirCreacionDesdeBarra]);

  const cantidadEnOferta = useMemo(
    () => productos.filter((p) => productoTieneAlgunaOfertaEnStock(p)).length,
    [productos]
  );

  useEffect(() => {
    if (activarFiltroOfertasToken > 0 && cantidadEnOferta > 0) {
      setCategoriaActiva('En oferta');
    }
  }, [activarFiltroOfertasToken, cantidadEnOferta]);

  useEffect(() => {
    if (categoriaActiva === 'En oferta' && cantidadEnOferta === 0) {
      setCategoriaActiva('Todas');
    }
  }, [categoriaActiva, cantidadEnOferta]);

  const productosFiltrados = useMemo(() => {
    const query = busquedaTexto.trim().toLowerCase();
    return productos.filter((p) => {
      if (categoriaActiva === 'En oferta') {
        if (!productoTieneAlgunaOfertaEnStock(p)) return false;
      } else if (categoriaActiva === 'Modelos STL') {
        if (p.geometryType !== 'stl' && !p.stlUrl) return false;
      } else if (categoriaActiva !== 'Todas') {
        if (p.collection !== categoriaActiva) return false;
      }

      if (colorFiltroId) {
        const tieneColor = p.availableColorIds?.includes(colorFiltroId) ?? true;
        if (!tieneColor) return false;
      }

      if (tallaFiltro !== 'Todas') {
        const tieneTalla = p.variants.some(
          (v) => v.size.trim().toUpperCase() === tallaFiltro
        );
        if (!tieneTalla) return false;
      }

      if (query) {
        const coincide =
          p.name.toLowerCase().includes(query) ||
          p.collection.toLowerCase().includes(query) ||
          p.reference.toLowerCase().includes(query) ||
          p.subtitle.toLowerCase().includes(query);
        if (!coincide) return false;
      }

      return true;
    });
  }, [productos, categoriaActiva, colorFiltroId, tallaFiltro, busquedaTexto]);

  const hayFiltrosActivos =
    categoriaActiva !== 'Todas' ||
    colorFiltroId !== null ||
    tallaFiltro !== 'Todas' ||
    busquedaTexto.trim().length > 0;

  const limpiarFiltros = () => {
    setCategoriaActiva('Todas');
    setColorFiltroId(null);
    setTallaFiltro('Todas');
    alCambiarBusqueda?.('');
  };

  const manejarConfirmarEliminar = async (producto: ProductoCatalogo) => {
    if (!adminToken) return;
    setEliminandoId(producto.id);
    try {
      await eliminarMatera(adminToken, producto.id);
      alEliminarMatera?.(producto.id);
      setConfirmandoEliminarId(null);
      if (editandoId === producto.id) setEditandoId(null);
      notificar?.(`Matera "${producto.name}" eliminada.`);
    } catch (err: unknown) {
      const msg = obtenerMensajeError(err, `Error al eliminar "${producto.name}".`);
      notificar?.(msg);
      if (msg.toLowerCase().includes('expirada') || msg.toLowerCase().includes('token')) {
        alTokenExpirado?.();
      }
    } finally {
      setEliminandoId(null);
    }
  };

  const panelFiltrosContenido = (
    <div className="space-y-6">
      {/* Buscador inline */}
      {alCambiarBusqueda && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#78736A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={busquedaTexto}
            onChange={(e) => alCambiarBusqueda(e.target.value)}
            placeholder="Buscar referencia o nombre..."
            aria-label="Filtrar catálogo por nombre o referencia"
            className="w-full bg-[#111110] border border-[#2B2925] focus:border-[#D2BC9B] text-[#F3F0EA] placeholder-[#78736A] text-xs pl-9 pr-3 py-2 rounded-[4px] outline-none transition-colors"
          />
        </div>
      )}

      {/* Colección */}
      <div className="space-y-2.5">
        <span className="block font-sans text-[11px] uppercase tracking-[0.14em] text-[#A8A298] font-medium">
          Colección
        </span>
        <div className="space-y-1.5">
          {cantidadEnOferta > 0 && (
            <button
              type="button"
              onClick={() => setCategoriaActiva('En oferta')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[4px] text-xs transition-colors ${
                categoriaActiva === 'En oferta'
                  ? 'bg-[#D95D24]/20 text-[#F38C5C] font-medium'
                  : 'text-[#CFC9BE] hover:text-[#F3F0EA] hover:bg-[#22211E]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Tag className="w-3 h-3 text-[#D95D24]" />
                <span>En oferta</span>
              </span>
              <span className="font-mono text-[10px]">{cantidadEnOferta}</span>
            </button>
          )}

          {CATEGORIAS_FILTRO.map((cat) => {
            const activa = categoriaActiva === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoriaActiva(cat)}
                className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[4px] text-left text-[13px] transition-colors ${
                  activa
                    ? 'text-[#F3F0EA] font-medium bg-[#22211E]'
                    : 'text-[#9A948A] hover:text-[#F3F0EA]'
                }`}
              >
                <span
                  className={`w-3 h-3 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    activa ? 'border-[#D2BC9B] bg-[#D2BC9B]/20' : 'border-[#4A463F]'
                  }`}
                >
                  {activa && <span className="w-1.5 h-1.5 rounded-full bg-[#D2BC9B]" />}
                </span>
                <span>{cat}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Color */}
      <div className="pt-4 border-t border-[#262421] space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-sans text-[11px] uppercase tracking-[0.14em] text-[#A8A298] font-medium">
            Color
          </span>
          {colorFiltroId && (
            <button
              type="button"
              onClick={() => setColorFiltroId(null)}
              className="font-sans text-[10px] text-[#D2BC9B] hover:underline"
            >
              Todos
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {ACABADOS_COLORES.map((acabado) => {
            const activo = colorFiltroId === acabado.id;
            return (
              <button
                key={acabado.id}
                type="button"
                title={acabado.name}
                aria-label={`Filtrar por color ${acabado.name}`}
                aria-pressed={activo}
                onClick={() => setColorFiltroId(activo ? null : acabado.id)}
                className={`w-6 h-6 rounded-full border transition-all ${
                  activo
                    ? 'border-[#D2BC9B] ring-2 ring-[#D2BC9B]/70 scale-110'
                    : 'border-white/20 opacity-80 hover:opacity-100 hover:scale-105'
                }`}
                style={{ backgroundColor: acabado.hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Dimensiones / Talla */}
      <div className="pt-4 border-t border-[#262421] space-y-3">
        <button
          type="button"
          onClick={() => setDimensionesAbiertas((prev) => !prev)}
          className="w-full flex items-center justify-between font-sans text-[11px] uppercase tracking-[0.14em] text-[#A8A298] hover:text-[#F3F0EA] font-medium transition-colors"
        >
          <span>Dimensiones</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${dimensionesAbiertas ? 'rotate-180' : ''}`}
          />
        </button>
        {dimensionesAbiertas && (
          <div className="flex flex-wrap gap-1.5">
            {TALLAS_FILTRO.map((talla) => {
              const activa = tallaFiltro === talla;
              return (
                <button
                  key={talla}
                  type="button"
                  onClick={() => setTallaFiltro(talla)}
                  className={`px-2.5 py-1 rounded-[3px] font-mono text-[10px] uppercase border transition-colors ${
                    activa
                      ? 'bg-[#D2BC9B] text-[#111110] border-[#D2BC9B] font-semibold'
                      : 'bg-[#111110] text-[#A8A298] border-[#2B2925] hover:border-[#D2BC9B]/60 hover:text-[#F3F0EA]'
                  }`}
                >
                  {talla === 'UNICA' ? 'Única' : talla}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Tarjeta promocional AR / 3D */}
      <a
        href="#visualizador-3d"
        className="block relative overflow-hidden rounded-[6px] border border-[#2D2A26] hover:border-[#D2BC9B]/70 bg-[#141413] p-4 group transition-colors"
      >
        <div className="flex items-center gap-3.5">
          <img
            src="/demo-matera-ambiente.jpg"
            alt="Vista previa Realidad Aumentada CRUDA"
            loading="lazy"
            className="w-14 h-14 rounded-[4px] object-cover shrink-0 border border-[#2D2A26]"
          />
          <div className="min-w-0">
            <span className="block font-serif text-sm text-[#F3F0EA] group-hover:text-[#D2BC9B] transition-colors leading-snug">
              Visualiza en tu espacio con AR
            </span>
            <span className="mt-1 inline-flex items-center gap-1.5 font-sans text-[11px] text-[#A8A298]">
              <Scan className="w-3 h-3 text-[#D2BC9B]" />
              <span>Abrir visor 3D / AR</span>
            </span>
          </div>
        </div>
      </a>
    </div>
  );

  return (
    <section id="coleccion" className="py-16 sm:py-20 bg-[#111110] text-[#F3F0EA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#D2BC9B] block mb-1.5">
              Catálogo Arquitectónico · Despacho desde Taller
            </span>
            <h2 className="font-serif text-3xl sm:text-[44px] leading-[1.06] tracking-[-0.02em] font-normal text-[#F3F0EA]">
              Piezas de <em className="italic text-[#D2BC9B]">Concreto</em>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setFiltrosMovilAbiertos((prev) => !prev)}
              className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 border border-[#2D2A26] bg-[#191919] text-[#F3F0EA] font-sans text-xs rounded-[4px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#D2BC9B]" />
              <span>Filtros</span>
              {hayFiltrosActivos && <span className="w-1.5 h-1.5 rounded-full bg-[#D2BC9B]" />}
            </button>

            {modoAdmin && (
              <button
                type="button"
                onClick={() => {
                  setCreandoInline(true);
                  setEditandoId(null);
                  setConfirmandoEliminarId(null);
                }}
                className="px-4 py-2 border border-[#D2BC9B] bg-[#D2BC9B] hover:bg-[#E2D0B4] text-[#111110] font-sans text-xs font-semibold rounded-[4px] inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nueva Matera</span>
              </button>
            )}
          </div>
        </div>

        {/* Panel filtros móvil */}
        {filtrosMovilAbiertos && (
          <div className="lg:hidden mb-8 bg-[#191919] border border-[#282623] rounded-[6px] p-5">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#262421]">
              <span className="font-serif text-lg text-[#F3F0EA]">Filtros</span>
              {hayFiltrosActivos && (
                <button
                  type="button"
                  onClick={limpiarFiltros}
                  className="inline-flex items-center gap-1 font-sans text-xs text-[#D2BC9B] hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Limpiar</span>
                </button>
              )}
            </div>
            {panelFiltrosContenido}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sidebar filtros desktop */}
          <aside
            aria-label="Filtros del catálogo"
            className="hidden lg:block lg:col-span-3 sticky top-24 bg-[#191919] border border-[#262421] rounded-[6px] p-5"
          >
            <div className="flex items-center justify-between pb-3.5 mb-5 border-b border-[#262421]">
              <h3 className="font-serif text-lg text-[#F3F0EA] font-normal">Filtros</h3>
              {hayFiltrosActivos && (
                <button
                  type="button"
                  onClick={limpiarFiltros}
                  className="inline-flex items-center gap-1 font-sans text-[11px] text-[#D2BC9B] hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Limpiar</span>
                </button>
              )}
            </div>
            {panelFiltrosContenido}
          </aside>

          {/* Grilla de productos */}
          <div className="lg:col-span-9">
            {productosFiltrados.length === 0 && !modoAdmin ? (
              <div className="border border-[#262421] bg-[#191919] rounded-[6px] p-12 text-center space-y-4">
                <p className="font-serif text-2xl text-[#F3F0EA]">
                  No encontramos materas con esos filtros
                </p>
                <p className="font-sans text-xs text-[#9A948A]">
                  Prueba limpiando la búsqueda o seleccionando otra colección.
                </p>
                <button
                  type="button"
                  onClick={limpiarFiltros}
                  className="px-5 py-2.5 bg-[#D2BC9B] hover:bg-[#E2D0B4] text-[#111110] font-sans text-xs font-semibold rounded-[4px] transition-colors"
                >
                  Ver todas las materas
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {modoAdmin &&
                  (creandoInline ? (
                    <FormularioMateraInline
                      modo="crear"
                      adminToken={adminToken}
                      alGuardar={(nueva) => {
                        alAgregarMatera?.(nueva);
                        setCreandoInline(false);
                        setCategoriaActiva('Todas');
                      }}
                      alCancelar={() => setCreandoInline(false)}
                      alTokenExpirado={() => alTokenExpirado?.()}
                      notificar={(msg) => notificar?.(msg)}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCreandoInline(true);
                        setEditandoId(null);
                        setConfirmandoEliminarId(null);
                      }}
                      className="min-h-[360px] border-2 border-dashed border-[#D2BC9B]/45 hover:border-[#D2BC9B] bg-[#191919]/50 hover:bg-[#191919] rounded-[6px] p-6 flex flex-col items-center justify-center text-center gap-3 transition-all group"
                    >
                      <span className="w-12 h-12 rounded-full border border-[#D2BC9B]/60 group-hover:bg-[#D2BC9B] group-hover:text-[#111110] text-[#D2BC9B] flex items-center justify-center transition-colors">
                        <Plus className="w-6 h-6" />
                      </span>
                      <div>
                        <span className="font-serif text-xl text-[#F3F0EA] block">
                          Crear Nueva Matera
                        </span>
                        <span className="font-mono text-[11px] text-[#9A948A] block mt-1">
                          Precio, modelo .STL giratorio y/o múltiples fotos
                        </span>
                      </div>
                    </button>
                  ))}

                {productosFiltrados.map((producto) => {
                  if (modoAdmin && editandoId === producto.id) {
                    return (
                      <FormularioMateraInline
                        key={`edit-${producto.id}`}
                        modo="editar"
                        productoInicial={producto}
                        adminToken={adminToken}
                        alGuardar={(actualizada) => {
                          alActualizarMatera?.(actualizada);
                          setEditandoId(null);
                        }}
                        alCancelar={() => setEditandoId(null)}
                        alTokenExpirado={() => alTokenExpirado?.()}
                        notificar={(msg) => notificar?.(msg)}
                      />
                    );
                  }

                  return (
                    <ProductCard
                      key={producto.id}
                      producto={producto}
                      alSeleccionar={alSeleccionarProducto}
                      alComprarRapido={alComprarRapido}
                      notificar={notificar}
                      modoAdmin={modoAdmin}
                      confirmandoEliminar={confirmandoEliminarId === producto.id}
                      eliminando={eliminandoId === producto.id}
                      alIniciarEdicion={() => {
                        setEditandoId(producto.id);
                        setCreandoInline(false);
                        setConfirmandoEliminarId(null);
                      }}
                      alSolicitarEliminar={() => setConfirmandoEliminarId(producto.id)}
                      alCancelarEliminar={() => setConfirmandoEliminarId(null)}
                      alConfirmarEliminar={() => manejarConfirmarEliminar(producto)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Box, Image as ImageIcon, Pencil, Plus, RotateCw, Trash2 } from 'lucide-react';
import type { ProductoCatalogo } from '../../compartido/catalogo';
import { eliminarMatera } from '../servicios/materasServicio';
import type { MateraStlServidor } from '../tipos/tienda';
import { obtenerMensajeError } from '../utilidades/errores';
import { formatearPrecioCop } from '../utilidades/formato';
import { RenderArquitectonico } from '../visor3d/RenderArquitectonico';
import { FormularioMateraInline } from './FormularioMateraInline';

interface PropiedadesCatalogo {
  productos: ProductoCatalogo[];
  alSeleccionarProducto: (producto: ProductoCatalogo) => void;
  modoAdmin?: boolean;
  adminToken?: string;
  abrirCreacionDesdeBarra?: number;
  alAgregarMatera?: (matera: MateraStlServidor) => void;
  alActualizarMatera?: (matera: MateraStlServidor) => void;
  alEliminarMatera?: (id: string) => void;
  alTokenExpirado?: () => void;
  notificar?: (mensaje: string) => void;
}

const CATEGORIAS_FILTRO = [
  'Todas',
  'Serie Monolítica',
  'Serie Facetada',
  'Terrazo Andino',
  'Serie Biomórfica',
  'Modelos STL',
] as const;

export const CatalogoSeccion: React.FC<PropiedadesCatalogo> = ({
  productos,
  alSeleccionarProducto,
  modoAdmin = false,
  adminToken = '',
  abrirCreacionDesdeBarra = 0,
  alAgregarMatera,
  alActualizarMatera,
  alEliminarMatera,
  alTokenExpirado,
  notificar,
}) => {
  const [categoriaActiva, setCategoriaActiva] = useState<string>('Todas');
  const [creandoInline, setCreandoInline] = useState<boolean>(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [confirmandoEliminarId, setConfirmandoEliminarId] = useState<string | null>(null);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [mostrarFotoEnTarjeta, setMostrarFotoEnTarjeta] = useState<Record<string, boolean>>({});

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

  const productosFiltrados = useMemo(() => {
    if (categoriaActiva === 'Todas') return productos;
    if (categoriaActiva === 'Modelos STL') {
      return productos.filter((p) => p.geometryType === 'stl' || Boolean(p.stlUrl));
    }
    return productos.filter((p) => p.collection === categoriaActiva);
  }, [productos, categoriaActiva]);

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

  return (
    <section id="coleccion" className="py-20 bg-[#111313] text-[#F1F0EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#B6A17E] block mb-1.5">
              Catálogo Permanente &amp; Diseños STL
            </span>
            <h2 className="font-serif text-4xl sm:text-[52px] leading-[1.02] tracking-[-0.02em] font-normal text-[#F1F0EB]">
              Colección de <em className="italic">Materas</em>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-sans text-[11px] font-medium uppercase tracking-[0.1em]">
            {CATEGORIAS_FILTRO.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoriaActiva(cat)}
                className={`px-3.5 py-1.5 border transition-colors ${
                  categoriaActiva === cat
                    ? 'bg-[#B6A17E] text-[#111313] border-[#B6A17E] font-semibold'
                    : 'bg-[#181B1C] text-[#A7A7A2] border-[#2A2E30] hover:border-[#B6A17E] hover:text-[#F1F0EB]'
                }`}
              >
                {cat}
              </button>
            ))}

            {modoAdmin && (
              <button
                type="button"
                onClick={() => {
                  setCreandoInline(true);
                  setEditandoId(null);
                  setConfirmandoEliminarId(null);
                }}
                className="px-3.5 py-1.5 border border-[#B6A17E] bg-[#B6A17E] hover:bg-[#C7B390] text-[#111313] font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nueva Matera</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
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
                className="min-h-[340px] border-2 border-dashed border-[#B6A17E]/50 hover:border-[#B6A17E] bg-[#181B1C]/50 hover:bg-[#181B1C] p-6 flex flex-col items-center justify-center text-center gap-3 transition-all group"
              >
                <span className="w-12 h-12 border border-[#B6A17E]/60 group-hover:bg-[#B6A17E] group-hover:text-[#111313] text-[#B6A17E] flex items-center justify-center transition-colors">
                  <Plus className="w-6 h-6" />
                </span>
                <div>
                  <span className="font-serif text-2xl text-[#F1F0EB] block">Crear Nueva Matera</span>
                  <span className="font-mono text-[11px] text-[#A7A7A2] block mt-1">
                    Precio, modelo .STL giratorio y/o múltiples fotos opcionales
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

            const variantePrincipal = producto.variants[1] || producto.variants[0];
            const fotos =
              producto.imageUrls && producto.imageUrls.length > 0
                ? producto.imageUrls
                : producto.imageUrl
                  ? [producto.imageUrl]
                  : [];
            const tieneStl = Boolean(producto.stlUrl);
            const viendoFoto = tieneStl && fotos.length > 0 && Boolean(mostrarFotoEnTarjeta[producto.id]);

            return (
              <article
                key={producto.id}
                role="button"
                tabIndex={0}
                onClick={() => alSeleccionarProducto(producto)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    alSeleccionarProducto(producto);
                  }
                }}
                aria-label={`Ver detalle de ${producto.name}`}
                className="group border border-[#2A2E30] bg-[#181B1C] p-5 flex flex-col justify-between cursor-pointer hover:border-[#B6A17E] transition-all hover:shadow-lg text-left"
              >
                <div className="w-full aspect-[4/3] bg-[#EAE5DC]/15 border border-[#2A2E30] mb-5 overflow-hidden relative flex items-center justify-center">
                  {tieneStl && !viendoFoto ? (
                    <RenderArquitectonico
                      geometryType="stl"
                      colorHex={producto.defaultColorHex}
                      stlUrl={producto.stlUrl}
                      referenceCode={producto.reference}
                      dimensionsLabel={variantePrincipal?.dimensions}
                      showTechnicalLines={false}
                      interactive={false}
                      lazyMount={true}
                      hideCornerBadges={true}
                    />
                  ) : fotos.length > 0 ? (
                    <>
                      <img
                        src={fotos[0]}
                        alt={producto.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111313]/55 via-transparent to-transparent pointer-events-none" />
                    </>
                  ) : (
                    <RenderArquitectonico
                      geometryType={producto.geometryType}
                      colorHex={producto.defaultColorHex}
                      stlUrl={producto.stlUrl}
                      referenceCode={producto.reference}
                      dimensionsLabel={variantePrincipal?.dimensions}
                      showTechnicalLines={false}
                    />
                  )}

                  <span className="absolute top-2.5 left-2.5 font-mono text-[9px] uppercase tracking-widest text-[#F1F0EB] bg-[#111313]/85 px-2 py-0.5 border border-[#2E3335]">
                    {producto.reference}
                  </span>

                  {tieneStl ? (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-widest text-[#111313] bg-[#B6A17E] px-2 py-0.5 font-semibold shadow-sm">
                      <Box className="w-2.5 h-2.5" />
                      <span>3D STL</span>
                    </span>
                  ) : (
                    fotos.length > 1 && (
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-widest text-[#F1F0EB] bg-[#111313]/85 px-2 py-0.5 border border-[#2E3335]">
                        <ImageIcon className="w-2.5 h-2.5 text-[#B6A17E]" />
                        <span>{fotos.length} fotos</span>
                      </span>
                    )
                  )}

                  {tieneStl && fotos.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMostrarFotoEnTarjeta((prev) => ({
                          ...prev,
                          [producto.id]: !prev[producto.id],
                        }));
                      }}
                      className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider px-2 py-1 bg-[#111313]/90 hover:bg-[#B6A17E] text-[#F1F0EB] hover:text-[#111313] border border-[#B6A17E]/50 transition-colors"
                    >
                      {viendoFoto ? (
                        <>
                          <RotateCw className="w-2.5 h-2.5" />
                          <span>Ver 3D</span>
                        </>
                      ) : (
                        <>
                          <ImageIcon className="w-2.5 h-2.5" />
                          <span>Fotos ({fotos.length})</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 mb-4">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 border ${
                        producto.inStock
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-[#B6A17E]/30 bg-[#B6A17E]/10 text-[#B6A17E]'
                      }`}
                    >
                      {producto.inStock
                        ? `En stock · ${producto.leadTimeDays}d`
                        : `Bajo pedido · ${producto.leadTimeDays}d`}
                    </span>
                  </div>
                  <h3 className="font-serif text-[23px] leading-[1.15] tracking-[-0.015em] font-normal text-[#F1F0EB] group-hover:text-[#B6A17E] transition-colors">
                    {producto.name}
                  </h3>
                  <p className="font-mono text-[11px] tracking-[0.02em] text-[#A7A7A2]">
                    {variantePrincipal?.dimensions} · Concreto UHPC
                  </p>
                </div>

                <div className="pt-3 border-t border-[#2A2E30] flex items-center justify-between">
                  <span className="font-serif text-[22px] tracking-[-0.01em] font-normal text-[#F1F0EB]">
                    ${formatearPrecioCop(producto.basePriceCop)}{' '}
                    <span className="font-mono text-[10px] tracking-[0.08em] text-[#A7A7A2] font-normal">COP</span>
                  </span>

                  <span className="font-sans text-[11px] font-medium uppercase tracking-[0.1em] text-[#B6A17E] group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    <span>Ver &amp; 3D</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>

                {modoAdmin && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-3 pt-3 border-t border-[#B6A17E]/30 flex items-center justify-between gap-2"
                  >
                    {confirmandoEliminarId === producto.id ? (
                      <div className="w-full flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-red-300">¿Eliminar del catálogo?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={eliminandoId === producto.id}
                            onClick={() => manejarConfirmarEliminar(producto)}
                            className="px-2.5 py-1 bg-red-700 hover:bg-red-600 text-white font-mono text-[10px] uppercase font-bold disabled:opacity-50"
                          >
                            {eliminandoId === producto.id ? 'Borrando...' : 'Confirmar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmandoEliminarId(null)}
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
                          onClick={() => {
                            setEditandoId(producto.id);
                            setCreandoInline(false);
                            setConfirmandoEliminarId(null);
                          }}
                          className="flex-1 py-1.5 px-2.5 border border-[#B6A17E]/60 hover:bg-[#B6A17E] text-[#B6A17E] hover:text-[#111313] font-mono text-[10px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmandoEliminarId(producto.id)}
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
          })}
        </div>
      </div>
    </section>
  );
};

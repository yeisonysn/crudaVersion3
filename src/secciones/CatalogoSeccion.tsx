import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Tag } from 'lucide-react';
import {
  tieneDescuentoActivo,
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

export const CatalogoSeccion: React.FC<PropiedadesCatalogo> = ({
  productos,
  alSeleccionarProducto,
  alComprarRapido,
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
  const [categoriaActiva, setCategoriaActiva] = useState<string>('Todas');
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
    () =>
      productos.filter(
        (p) => p.inStock && p.stockCount > 0 && tieneDescuentoActivo(p.discountActive, p.discountPercent)
      ).length,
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
    if (categoriaActiva === 'Todas') return productos;
    if (categoriaActiva === 'En oferta') {
      return productos.filter(
        (p) => p.inStock && p.stockCount > 0 && tieneDescuentoActivo(p.discountActive, p.discountPercent)
      );
    }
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
              Inventario Real Disponible · Despacho Inmediato desde Taller
            </span>
            <h2 className="font-serif text-4xl sm:text-[52px] leading-[1.02] tracking-[-0.02em] font-normal text-[#F1F0EB]">
              Colección de <em className="italic">Materas</em>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-sans text-[11px] font-medium uppercase tracking-[0.1em]">
            {cantidadEnOferta > 0 && (
              <button
                type="button"
                onClick={() => setCategoriaActiva('En oferta')}
                className={`px-3.5 py-1.5 border inline-flex items-center gap-1.5 transition-colors ${
                  categoriaActiva === 'En oferta'
                    ? 'bg-[#D95D24] text-[#FDFCFA] border-[#D95D24] font-semibold'
                    : 'bg-[#1C1614] text-[#F38C5C] border-[#D95D24]/60 hover:bg-[#D95D24] hover:text-[#FDFCFA]'
                }`}
              >
                <Tag className="w-3 h-3" />
                <span>En oferta ({cantidadEnOferta})</span>
              </button>
            )}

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

            return (
              <ProductCard
                key={producto.id}
                producto={producto}
                alSeleccionar={alSeleccionarProducto}
                alComprarRapido={alComprarRapido}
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
      </div>
    </section>
  );
};

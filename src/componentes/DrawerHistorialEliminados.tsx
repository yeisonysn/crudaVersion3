import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Box,
  History,
  RefreshCw,
  RotateCcw,
  Ruler,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatearEtiquetaTalla,
  obtenerStockVariante,
} from '../../compartido/catalogo';
import type {
  HistorialEliminadosAdmin,
  MateraStlServidor,
  TamanoEliminadoHistorial,
} from '../tipos/tienda';
import { formatearPrecioCop } from '../utilidades/formato';

interface PropiedadesDrawerHistorial {
  abierto: boolean;
  alAbrir: () => void;
  alCerrar: () => void;
  historial: HistorialEliminadosAdmin;
  cargando: boolean;
  accionEnCursoId: string | null;
  alRecargar: () => void;
  alRestaurarMatera: (matera: MateraStlServidor) => Promise<void> | void;
  alEliminarDefinitivo: (matera: MateraStlServidor) => Promise<void> | void;
  alRestaurarTamano: (item: TamanoEliminadoHistorial) => Promise<void> | void;
  alDescartarTamano: (item: TamanoEliminadoHistorial) => Promise<void> | void;
}

function formatearFechaCorta(iso?: string | null): string {
  if (!iso) return 'Reciente';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return 'Reciente';
  return fecha.toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const DrawerHistorialEliminados: React.FC<PropiedadesDrawerHistorial> = ({
  abierto,
  alAbrir,
  alCerrar,
  historial,
  cargando,
  accionEnCursoId,
  alRecargar,
  alRestaurarMatera,
  alEliminarDefinitivo,
  alRestaurarTamano,
  alDescartarTamano,
}) => {
  const [filtro, setFiltro] = useState<'todo' | 'materas' | 'tamanos'>('todo');
  const [confirmandoPurgarId, setConfirmandoPurgarId] = useState<string | null>(null);

  const totalMateras = historial.materasEliminadas.length;
  const totalTamanos = historial.tamanosEliminados.length;
  const totalRegistros = totalMateras + totalTamanos;

  useEffect(() => {
    if (!abierto) {
      setConfirmandoPurgarId(null);
      return;
    }
    const manejarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        alCerrar();
      }
    };
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [abierto, alCerrar]);

  const mostrarMateras = filtro === 'todo' || filtro === 'materas';
  const mostrarTamanos = filtro === 'todo' || filtro === 'tamanos';

  return (
    <>
      {/* Pestaña lateral fija izquierda visible solo en Modo Admin */}
      {!abierto && (
        <button
          type="button"
          onClick={alAbrir}
          aria-label={`Abrir historial de eliminados (${totalRegistros})`}
          title="Desplegar historial de materas y tamaños eliminados (Modo Admin)"
          className="fixed left-0 top-1/2 -translate-y-1/2 z-40 bg-[#141718]/95 hover:bg-[#1D2123] backdrop-blur-md border border-l-0 border-[#B6A17E]/60 text-[#F1F0EB] px-2 py-3 shadow-2xl flex flex-col items-center gap-2 transition-all group"
        >
          <History className="w-4 h-4 text-[#B6A17E] group-hover:scale-110 transition-transform" />
          <span
            className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#C8C7C2]"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            Historial
          </span>
          <span
            className={`px-1.5 py-0.5 font-mono text-[9px] font-bold ${
              totalRegistros > 0
                ? 'bg-[#D95D24] text-white'
                : 'bg-[#242829] text-[#8C8C87]'
            }`}
          >
            {totalRegistros}
          </span>
        </button>
      )}

      {/* Menú lateral desplegable */}
      {abierto && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Historial de elementos eliminados (Modo Admin)"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={alCerrar}
          />

          <aside className="relative z-10 w-full max-w-md h-full bg-[#141718] border-r border-[#B6A17E]/50 text-[#F1F0EB] shadow-2xl flex flex-col">
            {/* Cabecera */}
            <div className="px-5 py-4 border-b border-[#2A2E30] bg-[#111313] flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#B6A17E] flex items-center gap-1.5">
                  <History className="w-3 h-3" />
                  <span>Papelera Exclusiva Modo Admin</span>
                </span>
                <h2 className="font-serif text-xl text-[#F1F0EB] mt-0.5">
                  Historial de Eliminados
                </h2>
                <p className="font-mono text-[10px] text-[#8C8C87] mt-0.5">
                  Selecciona cualquier matera o tamaño borrado para volver a invocarlo al catálogo.
                </p>
              </div>
              <button
                type="button"
                onClick={alCerrar}
                aria-label="Cerrar historial"
                className="p-1.5 border border-[#2A2E30] hover:border-[#B6A17E] text-[#A7A7A2] hover:text-[#F1F0EB] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filtros y recarga */}
            <div className="px-5 py-2.5 border-b border-[#2A2E30] bg-[#181B1C] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 font-mono text-[10px] uppercase">
                {[
                  { id: 'todo', label: `Todo (${totalRegistros})` },
                  { id: 'materas', label: `Materas (${totalMateras})` },
                  { id: 'tamanos', label: `Tamaños (${totalTamanos})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFiltro(tab.id as 'todo' | 'materas' | 'tamanos')}
                    className={`px-2 py-1 border transition-colors ${
                      filtro === tab.id
                        ? 'bg-[#B6A17E] text-[#111313] border-[#B6A17E] font-bold'
                        : 'bg-[#111313] text-[#A7A7A2] border-[#2A2E30] hover:text-[#F1F0EB]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={alRecargar}
                disabled={cargando}
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#A7A7A2] hover:text-[#B6A17E] disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${cargando ? 'animate-spin' : ''}`} />
                <span>Actualizar</span>
              </button>
            </div>

            {/* Contenido */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {totalRegistros === 0 ? (
                <div className="py-12 px-4 text-center border border-dashed border-[#2A2E30] bg-[#111313]/60 space-y-2">
                  <History className="w-8 h-8 text-[#8C7A5E]/60 mx-auto" />
                  <p className="font-serif text-base text-[#F1F0EB]">
                    No hay elementos eliminados
                  </p>
                  <p className="font-mono text-[10px] text-[#8C8C87] leading-relaxed">
                    Cuando borres una matera o quites un tamaño de alguna referencia, quedará
                    guardado aquí para restaurarlo cuando lo necesites.
                  </p>
                </div>
              ) : (
                <>
                  {mostrarMateras && historial.materasEliminadas.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#B6A17E]">
                        Materas eliminadas ({totalMateras})
                      </h3>

                      {historial.materasEliminadas.map((m) => {
                        const procesando = accionEnCursoId === `matera:${m.id}`;
                        const confirmandoPurga = confirmandoPurgarId === m.id;
                        const img = m.imagenesUrls?.[0] || m.imagenUrl;
                        const ref = m.referencia || m.sku || m.id.toUpperCase();
                        const cantidadVars = m.variantes?.length || 0;
                        return (
                          <div
                            key={m.id}
                            className="p-3 bg-[#181B1C] border border-[#2A2E30] hover:border-[#B6A17E]/50 space-y-2.5 transition-colors"
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-14 h-14 shrink-0 bg-[#111313] border border-[#2A2E30] overflow-hidden flex items-center justify-center">
                                {img ? (
                                  <img
                                    src={img}
                                    alt={m.nombre}
                                    className="w-full h-full object-cover opacity-80"
                                  />
                                ) : (
                                  <Box className="w-5 h-5 text-[#B6A17E]" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase">
                                  <span className="text-[#B6A17E] font-bold">{ref}</span>
                                  <span className="text-[#8C8C87]">
                                    {formatearFechaCorta(m.deletedAt)}
                                  </span>
                                </div>
                                <h4 className="font-serif text-base text-[#F1F0EB] truncate">
                                  {m.nombre}
                                </h4>
                                <p className="font-mono text-[10px] text-[#A7A7A2]">
                                  ${formatearPrecioCop(m.precio)} COP ·{' '}
                                  {cantidadVars > 0
                                    ? `${cantidadVars} ${cantidadVars === 1 ? 'tamaño' : 'tamaños'}`
                                    : 'Medida base'}{' '}
                                  · {Math.max(0, Number(m.stock ?? 0))} uds
                                </p>
                              </div>
                            </div>

                            {confirmandoPurga ? (
                              <div className="p-2 bg-red-950/40 border border-red-500/40 flex flex-wrap items-center justify-between gap-2">
                                <span className="font-mono text-[10px] text-red-200 inline-flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  <span>¿Borrar definitivo del disco?</span>
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={procesando}
                                    onClick={() => {
                                      setConfirmandoPurgarId(null);
                                      alEliminarDefinitivo(m);
                                    }}
                                    className="px-2 py-1 bg-red-600 hover:bg-red-500 text-white font-mono text-[9px] uppercase font-bold disabled:opacity-50"
                                  >
                                    {procesando ? 'Borrando...' : 'Confirmar'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmandoPurgarId(null)}
                                    className="px-2 py-1 border border-[#2A2E30] text-[#C8C7C2] font-mono text-[9px] uppercase"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#2A2E30]/80">
                                <button
                                  type="button"
                                  disabled={procesando}
                                  onClick={() => alRestaurarMatera(m)}
                                  className="flex-1 py-1.5 px-3 bg-[#B6A17E] hover:bg-[#D5C8B5] text-[#111313] font-mono text-[10px] uppercase font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>{procesando ? 'Restaurando...' : 'Invocar de nuevo'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={procesando}
                                  onClick={() => setConfirmandoPurgarId(m.id)}
                                  title="Eliminar definitivamente"
                                  aria-label={`Eliminar definitivamente ${m.nombre}`}
                                  className="py-1.5 px-2.5 border border-[#2A2E30] hover:border-red-500/60 text-[#8C8C87] hover:text-red-300 font-mono text-[10px] uppercase inline-flex items-center gap-1 disabled:opacity-50 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {mostrarTamanos && historial.tamanosEliminados.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#B6A17E]">
                        Tamaños eliminados ({totalTamanos})
                      </h3>

                      {historial.tamanosEliminados.map((item) => {
                        const procesando = accionEnCursoId === `tamano:${item.id}`;
                        const stockVar = obtenerStockVariante(item.variante, 0);
                        return (
                          <div
                            key={item.id}
                            className="p-3 bg-[#181B1C] border border-[#2A2E30] hover:border-[#B6A17E]/50 space-y-2 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-mono text-[9px] uppercase text-[#8C7A5E] block truncate">
                                  {item.materaReferencia} · {item.materaNombre}
                                </span>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <Ruler className="w-3.5 h-3.5 text-[#B6A17E] shrink-0" />
                                  <span className="font-serif text-sm text-[#F1F0EB] font-medium">
                                    {formatearEtiquetaTalla(item.variante.size)}
                                  </span>
                                </div>
                              </div>
                              <span className="font-mono text-[9px] text-[#8C8C87] shrink-0">
                                {formatearFechaCorta(item.deletedAt)}
                              </span>
                            </div>

                            <p className="font-mono text-[10px] text-[#A7A7A2]">
                              {item.variante.dimensions} · {item.variante.weightKg} kg ·{' '}
                              ${formatearPrecioCop(item.variante.priceCop)} COP · {stockVar} uds
                            </p>

                            <div className="flex items-center gap-2 pt-1 border-t border-[#2A2E30]/80">
                              <button
                                type="button"
                                disabled={procesando}
                                onClick={() => alRestaurarTamano(item)}
                                className="flex-1 py-1.5 px-3 bg-[#B6A17E]/15 hover:bg-[#B6A17E] border border-[#B6A17E]/60 text-[#F1F0EB] hover:text-[#111313] font-mono text-[10px] uppercase font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>{procesando ? 'Restaurando...' : 'Restaurar tamaño'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={procesando}
                                onClick={() => alDescartarTamano(item)}
                                title="Descartar del historial"
                                aria-label={`Descartar tamaño ${item.variante.size}`}
                                className="py-1.5 px-2.5 border border-[#2A2E30] hover:border-red-500/60 text-[#8C8C87] hover:text-red-300 font-mono text-[10px] uppercase inline-flex items-center gap-1 disabled:opacity-50 transition-colors"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {mostrarMateras &&
                    !mostrarTamanos &&
                    historial.materasEliminadas.length === 0 && (
                      <p className="font-mono text-xs text-[#8C8C87] text-center py-8">
                        No hay materas eliminadas en el historial.
                      </p>
                    )}

                  {mostrarTamanos &&
                    !mostrarMateras &&
                    historial.tamanosEliminados.length === 0 && (
                      <p className="font-mono text-xs text-[#8C8C87] text-center py-8">
                        No hay tamaños eliminados en el historial.
                      </p>
                    )}
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, CheckCircle2, Clock3, LogOut, Package, Plus, ShieldCheck, Sparkles, Tag, X, XCircle } from 'lucide-react';
import {
  calcularPrecioConDescuento,
  formatearEtiquetaTalla,
  obtenerDescuentoVariante,
  obtenerStockPorColor,
  type OpcionAcabadoColor,
  type OpcionVarianteProducto,
  type ProductoCatalogo,
  type TallaProducto,
} from '../compartido/catalogo';
import { TELEFONO_WHATSAPP } from '../compartido/constantes';
import { DrawerChatIa } from './chat/DrawerChatIa';
import { BarraPromociones } from './componentes/BarraPromociones';
import { LimiteError } from './componentes/LimiteError';
import { VitrinaPromocionesDinamica } from './componentes/VitrinaPromocionesDinamica';
import { usarCarrito } from './hooks/usarCarrito';
import { usarCatalogoStl } from './hooks/usarCatalogoStl';
import { usarToast } from './hooks/usarToast';
import { ModalAdmin, type PestanaModalAdmin } from './modales/ModalAdmin';
import { ModalCarrito } from './modales/ModalCarrito';
import { ModalLegal, type TipoDocumentoLegal } from './modales/ModalLegal';
import { ModalProducto } from './modales/ModalProducto';
import { ModalRastreo } from './modales/ModalRastreo';
import { CatalogoSeccion } from './secciones/CatalogoSeccion';
import { ContactoSeccion } from './secciones/ContactoSeccion';
import { Encabezado } from './secciones/Encabezado';
import { PiePagina } from './secciones/PiePagina';
import { PortadaHero } from './secciones/PortadaHero';
import { RedesSeccion } from './secciones/RedesSeccion';
import { verificarPagoWompi } from './servicios/wompiServicio';
import type { RolAcceso } from './servicios/adminServicio';
import type { ArticuloPersonalizadoLab, ResultadoVerificacionWompi } from './tipos/tienda';
import { obtenerMensajeError } from './utilidades/errores';
import { formatearPrecioCop } from './utilidades/formato';
import { navegarA } from './utilidades/navegacion';
import { Laboratorio3D } from './visor3d/Laboratorio3D';

export function App() {
  const { mensajeToast, mostrarToast } = usarToast();
  const {
    materasStl,
    cargadoDesdeServidor,
    urlStlSeleccionado,
    setUrlStlSeleccionado,
    todosLosProductos,
    recargarMateras,
    agregarMateraLocal,
    actualizarMateraLocal,
    eliminarMateraLocal,
  } = usarCatalogoStl();

  const {
    carrito,
    zonaEnvio,
    setZonaEnvio,
    subtotal,
    costoEnvio,
    total,
    cantidadTotal,
    agregarAlCarrito,
    actualizarCantidad,
    eliminarDelCarrito,
    vaciarCarrito,
    sincronizarConCatalogo,
  } = usarCarrito(mostrarToast);

  const [productoActivoId, setProductoActivoId] = useState<string | null>(null);
  const [tallaInicialModal, setTallaInicialModal] = useState<TallaProducto | undefined>(undefined);
  const [acabadoInicialModal, setAcabadoInicialModal] = useState<string | undefined>(undefined);
  const [carritoAbierto, setCarritoAbierto] = useState<boolean>(false);
  const [rastreoAbierto, setRastreoAbierto] = useState<boolean>(false);
  const [adminAbierto, setAdminAbierto] = useState<boolean>(false);
  const [pestanaAdminInicial, setPestanaAdminInicial] = useState<PestanaModalAdmin>('inventario');
  const [activarFiltroOfertasToken, setActivarFiltroOfertasToken] = useState<number>(0);
  const [modoVistaPromociones, setModoVistaPromociones] = useState<'dinamico' | 'clasico'>(() => {
    try {
      const guardado = localStorage.getItem('cruda_promo_view_v1');
      return guardado === 'clasico' ? 'clasico' : 'dinamico';
    } catch {
      return 'dinamico';
    }
  });

  const cambiarModoVistaPromociones = useCallback((modo: 'dinamico' | 'clasico') => {
    setModoVistaPromociones(modo);
    try {
      localStorage.setItem('cruda_promo_view_v1', modo);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, []);

  const productoActivo = useMemo(
    () => (productoActivoId ? todosLosProductos.find((p) => p.id === productoActivoId) ?? null : null),
    [productoActivoId, todosLosProductos]
  );
  const [adminToken, setAdminToken] = useState<string>(() => {
    try {
      return sessionStorage.getItem('cruda_admin_token') || '';
    } catch {
      return '';
    }
  });
  const [abrirCreacionDesdeBarra, setAbrirCreacionDesdeBarra] = useState<number>(0);
  const [chatIaAbierto, setChatIaAbierto] = useState<boolean>(false);
  const [documentoLegal, setDocumentoLegal] = useState<TipoDocumentoLegal | null>(null);
  const [retornoWompi, setRetornoWompi] = useState<{
    cargando: boolean;
    resultado?: ResultadoVerificacionWompi;
    error?: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const txId = params.get('id')?.trim();
    const esRetornoWompi = params.get('wompi_return') === '1' || (Boolean(txId) && params.has('env'));
    if (!esRetornoWompi || !txId) return;

    params.delete('wompi_return');
    params.delete('id');
    params.delete('env');
    const restante = params.toString();
    const nuevaUrl = `${window.location.pathname}${restante ? `?${restante}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nuevaUrl);

    let cancelado = false;
    setRetornoWompi({ cargando: true });

    verificarPagoWompi(txId)
      .then((res) => {
        if (cancelado) return;
        setRetornoWompi({ cargando: false, resultado: res });
        if (res.transaction.status === 'APPROVED' && res.amountMatches) {
          vaciarCarrito();
          recargarMateras();
          mostrarToast('¡Pago aprobado en Wompi!');
        }
      })
      .catch((err: unknown) => {
        if (cancelado) return;
        setRetornoWompi({
          cargando: false,
          error: obtenerMensajeError(err, 'No fue posible confirmar tu pago con Wompi.'),
        });
      });

    return () => {
      cancelado = true;
    };
  }, [vaciarCarrito, recargarMateras, mostrarToast]);

  useEffect(() => {
    if (!cargadoDesdeServidor) return;
    sincronizarConCatalogo(todosLosProductos);
  }, [cargadoDesdeServidor, todosLosProductos, sincronizarConCatalogo]);

  const abrirDetalleProducto = useCallback(
    (prod: ProductoCatalogo, tallaInicial?: TallaProducto, acabadoInicialId?: string) => {
      setProductoActivoId(prod.id);
      setTallaInicialModal(tallaInicial);
      setAcabadoInicialModal(acabadoInicialId);
    },
    []
  );

  const manejarCompraRapida = useCallback(
    (producto: ProductoCatalogo, variante: OpcionVarianteProducto, acabado: OpcionAcabadoColor) => {
      const stockVariante = obtenerStockPorColor(variante, acabado.id, producto.stockCount);
      if (stockVariante <= 0) {
        mostrarToast(
          `"${producto.name}" (${formatearEtiquetaTalla(variante.size)} · ${acabado.name}) está agotado en este momento.`
        );
        return;
      }
      const { activo: descuentoActivo, porcentaje: pct } = obtenerDescuentoVariante(
        variante,
        producto.discountActive,
        producto.discountPercent
      );
      const precioOriginal = variante.priceCop + acabado.surchargeCop;
      const precioFinal = calcularPrecioConDescuento(precioOriginal, descuentoActivo, pct);

      agregarAlCarrito({
        productId: producto.id,
        sku: `${producto.reference}-${variante.size}-${acabado.id}`,
        name: producto.name,
        size: variante.size,
        finish: acabado.name,
        colorHex: acabado.hex,
        unitPrice: precioFinal,
        originalUnitPrice: descuentoActivo ? precioOriginal : undefined,
        discountPercent: descuentoActivo ? pct : undefined,
        maxStock: stockVariante,
        quantity: 1,
        isCustomStl: producto.geometryType === 'stl',
        leadTimeDays: producto.leadTimeDays,
      });
    },
    [agregarAlCarrito, mostrarToast]
  );

  const irAColeccion = useCallback(() => {
    document.getElementById('coleccion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const irAOfertas = useCallback(() => {
    setActivarFiltroOfertasToken((n) => n + 1);
    document.getElementById('coleccion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const abrirPanelAdmin = useCallback((pestana: PestanaModalAdmin) => {
    setPestanaAdminInicial(pestana);
    setAdminAbierto(true);
  }, []);

  const manejarIniciarSesionAdmin = useCallback(
    (token: string, rol: RolAcceso) => {
      setAdminAbierto(false);
      if (rol === 'BACK') {
        try {
          sessionStorage.setItem('cruda_back_token', token);
        } catch {
          // Ignorar en navegación privada
        }
        mostrarToast('Acceso al Mapa del Sistema activado.');
        navegarA('/mapa');
        return;
      }

      setAdminToken(token);
      try {
        sessionStorage.setItem('cruda_admin_token', token);
      } catch {
        // Ignorar en navegación privada
      }
      setTimeout(irAColeccion, 80);
    },
    [irAColeccion, mostrarToast]
  );

  const manejarCerrarSesionAdmin = useCallback(() => {
    setAdminToken('');
    try {
      sessionStorage.removeItem('cruda_admin_token');
    } catch {
      // Ignorar
    }
    mostrarToast('Sesión de administrador cerrada.');
  }, [mostrarToast]);

  const manejarAgregarDesdeLab = useCallback(
    (item: ArticuloPersonalizadoLab) => {
      agregarAlCarrito({
        productId: item.productId,
        sku: item.sku,
        name: item.name,
        size: item.size,
        finish: item.finishName,
        colorHex: item.colorHex,
        unitPrice: item.priceCop,
        originalUnitPrice: item.originalPriceCop,
        discountPercent: item.discountPercent,
        maxStock: item.maxStock,
        quantity: 1,
        isCustomStl: item.isCustomStl,
        leadTimeDays: 3,
      });
      setCarritoAbierto(true);
    },
    [agregarAlCarrito]
  );

  return (
    <LimiteError>
      <div className="min-h-screen bg-[#111313] text-[#F1F0EB] font-sans selection:bg-[#B6A17E]/30 flex flex-col">
        {modoVistaPromociones === 'clasico' && (
          <BarraPromociones
            productos={todosLosProductos}
            alVerOfertas={irAOfertas}
            alSeleccionarProducto={(prod, tallaIni, acabadoIni) =>
              abrirDetalleProducto(prod, tallaIni, acabadoIni)
            }
            alCambiarModo={cambiarModoVistaPromociones}
          />
        )}

        <Encabezado
          cantidadCarrito={cantidadTotal}
          alAbrirChatIa={() => setChatIaAbierto(true)}
          alAbrirCarrito={() => setCarritoAbierto(true)}
        />

        {adminToken && (
          <div className="sticky top-[72px] z-30 bg-[#181B1C]/95 backdrop-blur-md border-b border-[#B6A17E]/50 text-[#F1F0EB]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <ShieldCheck className="w-4 h-4 text-[#B6A17E] shrink-0" />
                <span className="text-[#B6A17E] uppercase tracking-wider font-semibold">Modo Admin Activo</span>
                <span className="hidden md:inline text-[#A7A7A2]">
                  · Crea, edita precios/fotos/STL o elimina materas directo en el catálogo
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono text-[10px] uppercase">
                <button
                  type="button"
                  onClick={() => {
                    setAbrirCreacionDesdeBarra((n) => n + 1);
                    irAColeccion();
                  }}
                  className="px-3 py-1.5 bg-[#B6A17E] hover:bg-[#C7B390] text-[#111313] font-bold inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nueva Matera</span>
                </button>
                <button
                  type="button"
                  onClick={() => abrirPanelAdmin('inventario')}
                  className="px-3 py-1.5 border border-[#D95D24]/70 bg-[#D95D24]/15 hover:bg-[#D95D24] text-[#F1F0EB] inline-flex items-center gap-1 transition-colors"
                >
                  <Tag className="w-3.5 h-3.5 text-[#F38C5C]" />
                  <span>Precios, Stock y Ofertas</span>
                </button>
                <button
                  type="button"
                  onClick={() => abrirPanelAdmin('pedidos')}
                  className="px-3 py-1.5 border border-[#2A2E30] hover:border-[#B6A17E] text-[#F1F0EB] inline-flex items-center gap-1 transition-colors"
                >
                  <Package className="w-3.5 h-3.5 text-[#B6A17E]" />
                  <span>Pedidos</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    cambiarModoVistaPromociones(
                      modoVistaPromociones === 'dinamico' ? 'clasico' : 'dinamico'
                    )
                  }
                  className="px-2.5 py-1.5 border border-[#2A2E30] hover:border-[#B6A17E] text-[#A7A7A2] hover:text-[#F1F0EB] inline-flex items-center gap-1 transition-colors"
                  title="Alternar visualización de promociones entre vitrina dinámica y barra superior clásica"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#D95D24]" />
                  <span>
                    {modoVistaPromociones === 'dinamico' ? 'Ofertas: Vitrina' : 'Ofertas: Clásica'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => navegarA('/mapa')}
                  className="px-3 py-1.5 border border-[#2A2E30] hover:border-emerald-400/70 text-[#F1F0EB] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Mapa Sistema</span>
                </button>
                <button
                  type="button"
                  onClick={manejarCerrarSesionAdmin}
                  className="px-2.5 py-1.5 border border-[#2A2E30] hover:border-red-500/60 text-[#A7A7A2] hover:text-red-300 inline-flex items-center gap-1 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1">
          <PortadaHero />

          {modoVistaPromociones === 'dinamico' && (
            <VitrinaPromocionesDinamica
              productos={todosLosProductos}
              alVerOfertas={irAOfertas}
              alSeleccionarOferta={(prod, tallaIni, acabadoIni) =>
                abrirDetalleProducto(prod, tallaIni, acabadoIni)
              }
              alCambiarModo={cambiarModoVistaPromociones}
            />
          )}

          <Laboratorio3D
            stlMateras={materasStl}
            productosCatalogo={todosLosProductos}
            selectedStlUrl={urlStlSeleccionado}
            onSelectStlUrl={setUrlStlSeleccionado}
            onAddCustomToCart={manejarAgregarDesdeLab}
            whatsappPhone={TELEFONO_WHATSAPP}
          />

          <CatalogoSeccion
            productos={todosLosProductos}
            alSeleccionarProducto={abrirDetalleProducto}
            alComprarRapido={manejarCompraRapida}
            modoAdmin={Boolean(adminToken)}
            adminToken={adminToken}
            abrirCreacionDesdeBarra={abrirCreacionDesdeBarra}
            activarFiltroOfertasToken={activarFiltroOfertasToken}
            alAgregarMatera={agregarMateraLocal}
            alActualizarMatera={actualizarMateraLocal}
            alEliminarMatera={eliminarMateraLocal}
            alTokenExpirado={() => {
              manejarCerrarSesionAdmin();
              abrirPanelAdmin('inventario');
            }}
            notificar={mostrarToast}
          />

          <RedesSeccion />
          <ContactoSeccion />
        </main>

        <PiePagina
          alAbrirRastreo={() => setRastreoAbierto(true)}
          alAbrirAdmin={() => abrirPanelAdmin('inventario')}
          alAbrirLegal={setDocumentoLegal}
          modoAdminActivo={Boolean(adminToken)}
        />

        <ModalProducto
          producto={productoActivo}
          tallaInicial={tallaInicialModal}
          acabadoInicialId={acabadoInicialModal}
          alCerrar={() => {
            setProductoActivoId(null);
            setTallaInicialModal(undefined);
            setAcabadoInicialModal(undefined);
          }}
          alAgregarAlCarrito={agregarAlCarrito}
        />

        <ModalCarrito
          abierto={carritoAbierto}
          alCerrar={() => setCarritoAbierto(false)}
          carrito={carrito}
          zonaEnvio={zonaEnvio}
          alCambiarZonaEnvio={setZonaEnvio}
          subtotal={subtotal}
          costoEnvio={costoEnvio}
          total={total}
          alActualizarCantidad={actualizarCantidad}
          alEliminarItem={eliminarDelCarrito}
          alVaciarCarrito={vaciarCarrito}
          alAbrirLegal={setDocumentoLegal}
          alPedidoCreado={recargarMateras}
          notificar={mostrarToast}
        />

        <ModalLegal
          documento={documentoLegal}
          alCerrar={() => setDocumentoLegal(null)}
        />

        <ModalRastreo
          abierto={rastreoAbierto}
          alCerrar={() => setRastreoAbierto(false)}
        />

        <ModalAdmin
          abierto={adminAbierto}
          alCerrar={() => setAdminAbierto(false)}
          token={adminToken}
          productos={todosLosProductos}
          pestanaInicial={pestanaAdminInicial}
          alIniciarSesion={manejarIniciarSesionAdmin}
          alCerrarSesion={manejarCerrarSesionAdmin}
          alActualizarMatera={actualizarMateraLocal}
          alRecargarCatalogo={recargarMateras}
          notificar={mostrarToast}
        />

        <DrawerChatIa
          isOpen={chatIaAbierto}
          onOpen={() => setChatIaAbierto(true)}
          onClose={() => setChatIaAbierto(false)}
        />

        {mensajeToast && (
          <div
            role="status"
            className="fixed bottom-20 right-6 z-50 bg-[#111313] text-[#FDFCFA] font-mono text-xs px-4 py-2.5 border border-[#B6A17E]/40 shadow-xl"
          >
            {mensajeToast}
          </div>
        )}

        {retornoWompi && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#181B1C] border border-[#B6A17E]/60 text-[#F1F0EB] p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#2A2E30] pb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#B6A17E]">
                  Confirmación Wompi
                </span>
                <button
                  type="button"
                  onClick={() => setRetornoWompi(null)}
                  className="text-[#A7A7A2] hover:text-[#F1F0EB]"
                  aria-label="Cerrar confirmación de pago"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {retornoWompi.cargando ? (
                <div className="py-6 text-center space-y-3">
                  <Clock3 className="w-10 h-10 text-[#B6A17E] mx-auto animate-pulse" />
                  <p className="font-mono text-xs text-[#C8C7C2]">
                    Verificando tu transacción con Wompi...
                  </p>
                </div>
              ) : retornoWompi.error ? (
                <div className="space-y-3 text-center py-2">
                  <XCircle className="w-10 h-10 text-red-400 mx-auto" />
                  <h3 className="font-serif text-xl text-[#F1F0EB]">Error al verificar pago</h3>
                  <p className="font-mono text-xs text-[#A7A7A2]">{retornoWompi.error}</p>
                </div>
              ) : retornoWompi.resultado ? (
                <div className="space-y-3 text-center py-2">
                  {retornoWompi.resultado.transaction.status === 'APPROVED' &&
                    retornoWompi.resultado.amountMatches ? (
                    <>
                      <CheckCircle2 className="w-11 h-11 text-[#25D366] mx-auto" />
                      <h3 className="font-serif text-2xl text-[#F1F0EB]">¡Pago Aprobado!</h3>
                    </>
                  ) : retornoWompi.resultado.transaction.status === 'PENDING' ? (
                    <>
                      <Clock3 className="w-11 h-11 text-[#B6A17E] mx-auto" />
                      <h3 className="font-serif text-2xl text-[#F1F0EB]">Pago en Validación</h3>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-11 h-11 text-red-400 mx-auto" />
                      <h3 className="font-serif text-2xl text-[#F1F0EB]">
                        Pago {retornoWompi.resultado.transaction.status}
                      </h3>
                    </>
                  )}

                  {retornoWompi.resultado.order && (
                    <p className="font-mono text-xs text-[#B6A17E]">
                      Orden: {retornoWompi.resultado.order.orderNumber} ·{' '}
                      ${formatearPrecioCop(retornoWompi.resultado.order.total)} COP
                    </p>
                  )}
                  <p className="font-mono text-[11px] text-[#A7A7A2]">
                    Ref: {retornoWompi.resultado.transaction.reference} · Tx:{' '}
                    {retornoWompi.resultado.transaction.id}
                  </p>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => setRetornoWompi(null)}
                className="w-full py-2.5 bg-[#B6A17E] hover:bg-[#C7B390] text-[#111313] font-mono text-xs uppercase font-semibold transition-colors"
              >
                Continuar en CRUDA
              </button>
            </div>
          </div>
        )}
      </div>
    </LimiteError>
  );
}

export default App;

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock3, X, XCircle } from 'lucide-react';
import type { ProductoCatalogo } from '../compartido/catalogo';
import { TELEFONO_WHATSAPP } from '../compartido/constantes';
import { DrawerChatIa } from './chat/DrawerChatIa';
import { LimiteError } from './componentes/LimiteError';
import { usarCarrito } from './hooks/usarCarrito';
import { usarCatalogoStl } from './hooks/usarCatalogoStl';
import { usarToast } from './hooks/usarToast';
import { ModalAdmin } from './modales/ModalAdmin';
import { ModalCarrito } from './modales/ModalCarrito';
import { ModalProducto } from './modales/ModalProducto';
import { ModalRastreo } from './modales/ModalRastreo';
import { CatalogoSeccion } from './secciones/CatalogoSeccion';
import { ContactoSeccion } from './secciones/ContactoSeccion';
import { Encabezado } from './secciones/Encabezado';
import { FabricacionSeccion } from './secciones/FabricacionSeccion';
import { PiePagina } from './secciones/PiePagina';
import { PortadaHero } from './secciones/PortadaHero';
import { RedesSeccion } from './secciones/RedesSeccion';
import { verificarPagoWompi } from './servicios/wompiServicio';
import type { ArticuloPersonalizadoLab, ResultadoVerificacionWompi } from './tipos/tienda';
import { obtenerMensajeError } from './utilidades/errores';
import { formatearPrecioCop } from './utilidades/formato';
import { Laboratorio3D } from './visor3d/Laboratorio3D';

export function App() {
  const { mensajeToast, mostrarToast } = usarToast();
  const {
    materasStl,
    urlStlSeleccionado,
    setUrlStlSeleccionado,
    todosLosProductos,
    agregarMateraLocal,
    eliminarMateraLocal,
    vaciarMaterasLocal,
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
  } = usarCarrito(mostrarToast);

  const [productoActivo, setProductoActivo] = useState<ProductoCatalogo | null>(null);
  const [carritoAbierto, setCarritoAbierto] = useState<boolean>(false);
  const [rastreoAbierto, setRastreoAbierto] = useState<boolean>(false);
  const [adminAbierto, setAdminAbierto] = useState<boolean>(false);
  const [chatIaAbierto, setChatIaAbierto] = useState<boolean>(false);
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
  }, [vaciarCarrito, mostrarToast]);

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
        quantity: 1,
        isCustomStl: item.isCustomStl,
        leadTimeDays: item.isCustomStl ? 10 : 5,
      });
      setCarritoAbierto(true);
    },
    [agregarAlCarrito]
  );

  return (
    <LimiteError>
      <div className="min-h-screen bg-[#111313] text-[#F1F0EB] font-sans selection:bg-[#B6A17E]/30 flex flex-col">
        <Encabezado
          cantidadCarrito={cantidadTotal}
          alAbrirChatIa={() => setChatIaAbierto(true)}
          alAbrirCarrito={() => setCarritoAbierto(true)}
        />

        <main className="flex-1">
          <PortadaHero />

          <Laboratorio3D
            stlMateras={materasStl}
            selectedStlUrl={urlStlSeleccionado}
            onSelectStlUrl={setUrlStlSeleccionado}
            onAddCustomToCart={manejarAgregarDesdeLab}
            whatsappPhone={TELEFONO_WHATSAPP}
          />

          <CatalogoSeccion
            productos={todosLosProductos}
            alSeleccionarProducto={setProductoActivo}
          />

          <FabricacionSeccion />
          <RedesSeccion />
          <ContactoSeccion />
        </main>

        <PiePagina
          alAbrirRastreo={() => setRastreoAbierto(true)}
          alAbrirAdmin={() => setAdminAbierto(true)}
        />

        <ModalProducto
          producto={productoActivo}
          alCerrar={() => setProductoActivo(null)}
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
          notificar={mostrarToast}
        />

        <ModalRastreo
          abierto={rastreoAbierto}
          alCerrar={() => setRastreoAbierto(false)}
        />

        <ModalAdmin
          abierto={adminAbierto}
          alCerrar={() => setAdminAbierto(false)}
          materasStl={materasStl}
          todosLosProductos={todosLosProductos}
          alAgregarMatera={agregarMateraLocal}
          alEliminarMatera={eliminarMateraLocal}
          alVaciarMateras={vaciarMaterasLocal}
          alAbrirProducto={setProductoActivo}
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

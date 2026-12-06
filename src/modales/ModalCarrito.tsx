import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, Lock, MessageSquare, Minus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { ZONAS_ENVIO, type ZonaEnvioId } from '../../compartido/catalogo';
import { crearPedido } from '../servicios/pedidosServicio';
import { abrirCheckoutWidgetWompi, verificarPagoWompi } from '../servicios/wompiServicio';
import type { FormularioCliente, ItemCarrito, RespuestaPedido } from '../tipos/tienda';
import { obtenerMensajeError } from '../utilidades/errores';
import {
  abrirWhatsapp,
  construirEnlaceWhatsapp,
  crearMensajeCarritoWhatsapp,
  formatearPrecioCop,
} from '../utilidades/formato';

interface PropiedadesModalCarrito {
  abierto: boolean;
  alCerrar: () => void;
  carrito: ItemCarrito[];
  zonaEnvio: ZonaEnvioId;
  alCambiarZonaEnvio: (zona: ZonaEnvioId) => void;
  subtotal: number;
  costoEnvio: number;
  total: number;
  alActualizarCantidad: (cartItemId: string, delta: number) => void;
  alEliminarItem: (cartItemId: string) => void;
  alVaciarCarrito: () => void;
  notificar: (mensaje: string) => void;
}

const CLIENTE_INICIAL: FormularioCliente = {
  fullName: '',
  email: '',
  phone: '',
  city: 'Bogotá D.C.',
  address: '',
  notes: '',
  acceptedPrivacyPolicy: true,
  acceptedTerms: true,
};

export const ModalCarrito: React.FC<PropiedadesModalCarrito> = ({
  abierto,
  alCerrar,
  carrito,
  zonaEnvio,
  alCambiarZonaEnvio,
  subtotal,
  costoEnvio,
  total,
  alActualizarCantidad,
  alEliminarItem,
  alVaciarCarrito,
  notificar,
}) => {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const claveIdempotenciaRef = useRef<string | null>(null);
  const ocultandoParaWompiRef = useRef<boolean>(false);

  const [paso, setPaso] = useState<'cart' | 'shipping' | 'confirmation'>('cart');
  const [cliente, setCliente] = useState<FormularioCliente>(CLIENTE_INICIAL);
  const [enviando, setEnviando] = useState<boolean>(false);
  const [verificandoPago, setVerificandoPago] = useState<boolean>(false);
  const [errorCheckout, setErrorCheckout] = useState<string | null>(null);
  const [pedidoCreado, setPedidoCreado] = useState<RespuestaPedido | null>(null);
  const [estadoPagoWompi, setEstadoPagoWompi] = useState<{
    status: 'APPROVED' | 'PENDING' | 'UNCONFIGURED';
    transactionId?: string;
    paymentMethodType?: string;
  } | null>(null);

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    if (abierto) {
      setPaso('cart');
      setErrorCheckout(null);
      setEstadoPagoWompi(null);
      if (!dialogo.open) dialogo.showModal();
    } else if (dialogo.open) {
      dialogo.close();
    }
  }, [abierto]);

  const manejarCierreDialogo = () => {
    if (ocultandoParaWompiRef.current) return;
    alCerrar();
  };

  const manejarCheckoutWhatsapp = () => {
    if (carrito.length === 0) return;
    const etiquetaZona = ZONAS_ENVIO.find((z) => z.id === zonaEnvio)?.label || zonaEnvio;
    abrirWhatsapp(
      crearMensajeCarritoWhatsapp({
        items: carrito,
        subtotal,
        costoEnvio,
        total,
        etiquetaZona,
        cliente,
      })
    );
  };

  const manejarCrearPedido = async (e: React.FormEvent) => {
    e.preventDefault();
    if (carrito.length === 0 || enviando || verificandoPago) return;

    setEnviando(true);
    setErrorCheckout(null);

    if (!claveIdempotenciaRef.current) {
      claveIdempotenciaRef.current = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    const clienteLimpio = {
      ...cliente,
      fullName: cliente.fullName.trim(),
      email: cliente.email.trim(),
      phone: cliente.phone.trim(),
      city: cliente.city.trim(),
      address: cliente.address.trim(),
      notes: cliente.notes.trim(),
    };

    try {
      const { order: orden, wompiCheckout } = await crearPedido(
        {
          customer: clienteLimpio,
          items: carrito.map((it) => ({
            productId: it.productId,
            sku: it.sku,
            name: it.name,
            size: it.size,
            finish: it.finish,
            colorHex: it.colorHex,
            unitPrice: it.unitPrice,
            quantity: it.quantity,
            isCustomStl: Boolean(it.isCustomStl),
            leadTimeDays: it.leadTimeDays || 5,
          })),
          shippingZone: zonaEnvio,
          shippingMethod: zonaEnvio,
          paymentMethod: 'WOMPI',
        },
        claveIdempotenciaRef.current
      );

      if (!wompiCheckout) {
        claveIdempotenciaRef.current = null;
        setPedidoCreado(orden);
        setEstadoPagoWompi({ status: 'UNCONFIGURED' });
        alVaciarCarrito();
        setPaso('confirmation');
        notificar('Pedido registrado. Coordina el pago por WhatsApp.');
        return;
      }

      const dialogo = dialogoRef.current;
      if (dialogo?.open) {
        ocultandoParaWompiRef.current = true;
        dialogo.close();
      }

      let resultadoWidget;
      try {
        resultadoWidget = await abrirCheckoutWidgetWompi(wompiCheckout, {
          fullName: clienteLimpio.fullName,
          email: clienteLimpio.email,
          phone: clienteLimpio.phone,
        });
      } finally {
        ocultandoParaWompiRef.current = false;
        if (dialogo && !dialogo.open) {
          dialogo.showModal();
        }
      }

      const txId = resultadoWidget?.transaction?.id;
      if (!txId) {
        setErrorCheckout('No se completó el pago en Wompi. Puedes intentarlo de nuevo o comprar por WhatsApp.');
        return;
      }

      setVerificandoPago(true);
      const verificacion = await verificarPagoWompi(txId);
      const estadoTx = verificacion.transaction.status;

      if (estadoTx === 'APPROVED' && verificacion.amountMatches) {
        claveIdempotenciaRef.current = null;
        setPedidoCreado(orden);
        setEstadoPagoWompi({
          status: 'APPROVED',
          transactionId: txId,
          paymentMethodType: verificacion.transaction.paymentMethodType,
        });
        alVaciarCarrito();
        setPaso('confirmation');
        notificar('¡Pago aprobado con Wompi!');
        return;
      }

      if (estadoTx === 'PENDING') {
        claveIdempotenciaRef.current = null;
        setPedidoCreado(orden);
        setEstadoPagoWompi({
          status: 'PENDING',
          transactionId: txId,
          paymentMethodType: verificacion.transaction.paymentMethodType,
        });
        alVaciarCarrito();
        setPaso('confirmation');
        notificar('Pago en validación bancaria (PSE/Nequi).');
        return;
      }

      setErrorCheckout(
        `El pago en Wompi finalizó en estado ${estadoTx}. Puedes intentarlo nuevamente o finalizar por WhatsApp.`
      );
    } catch (err: unknown) {
      setErrorCheckout(obtenerMensajeError(err, 'Error al procesar el pago con Wompi.'));
    } finally {
      setEnviando(false);
      setVerificandoPago(false);
    }
  };

  return (
    <dialog
      ref={dialogoRef}
      onClose={manejarCierreDialogo}
      className="w-full max-w-lg bg-[#FDFCFA] text-[#191B1B] border border-[#111313] p-6 shadow-2xl m-auto"
    >
      <div className="flex items-center justify-between pb-4 border-b border-[#EAE5DC] mb-4">
        <h3 className="font-serif text-2xl text-[#111313]">Carrito de Compras</h3>
        <button type="button" onClick={alCerrar} className="p-1 hover:text-[#B6A17E]" aria-label="Cerrar carrito">
          <X className="w-5 h-5" />
        </button>
      </div>

      {paso === 'cart' && (
        <div className="space-y-4">
          {carrito.length === 0 ? (
            <p className="font-mono text-xs text-[#8C8C87] py-8 text-center">Tu carrito está vacío.</p>
          ) : (
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {carrito.map((item) => (
                <div
                  key={item.cartItemId}
                  className="flex items-center justify-between border-b border-[#EAE5DC] pb-2 text-xs"
                >
                  <div>
                    <h4 className="font-serif font-bold text-sm text-[#111313]">{item.name}</h4>
                    <p className="font-mono text-[10px] text-[#8C8C87]">
                      Escala {item.size} · {item.finish}
                    </p>
                    <span className="font-mono text-xs font-semibold text-[#111313]">
                      ${formatearPrecioCop(item.unitPrice * item.quantity)} COP
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center border border-[#EAE5DC]">
                      <button
                        type="button"
                        onClick={() => alActualizarCantidad(item.cartItemId, -1)}
                        className="px-2 py-0.5 hover:bg-[#EAE5DC]"
                        aria-label="Restar unidad"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2 font-mono">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => alActualizarCantidad(item.cartItemId, 1)}
                        className="px-2 py-0.5 hover:bg-[#EAE5DC]"
                        aria-label="Sumar unidad"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => alEliminarItem(item.cartItemId)}
                      className="text-red-700 hover:text-red-900 p-1"
                      aria-label="Eliminar del carrito"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {carrito.length > 0 && (
            <div className="pt-2 border-t border-[#EAE5DC] space-y-3">
              <div className="flex justify-between font-serif text-lg font-bold text-[#111313]">
                <span>Subtotal</span>
                <span>${formatearPrecioCop(subtotal)} COP</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={manejarCheckoutWhatsapp}
                  className="w-full py-3 bg-[#25D366] hover:bg-[#20ba5a] text-[#111313] font-mono text-xs uppercase tracking-wider font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Comprar vía WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    claveIdempotenciaRef.current = null;
                    setPaso('shipping');
                  }}
                  className="w-full py-3 bg-[#111313] hover:bg-[#2B2D2D] text-[#FDFCFA] font-mono text-xs uppercase tracking-wider font-bold transition-colors"
                >
                  Checkout en Línea
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {paso === 'shipping' && (
        <form onSubmit={manejarCrearPedido} className="space-y-4">
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">Zona de Envío</label>
            <select
              value={zonaEnvio}
              onChange={(e) => alCambiarZonaEnvio(e.target.value as ZonaEnvioId)}
              className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2 text-xs font-mono"
            >
              {ZONAS_ENVIO.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label} (+${formatearPrecioCop(z.cost)} COP)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">Nombre Completo *</label>
            <input
              type="text"
              required
              value={cliente.fullName}
              onChange={(e) => setCliente({ ...cliente, fullName: e.target.value })}
              className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2 text-xs"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">Correo Electrónico *</label>
            <input
              type="email"
              required
              value={cliente.email}
              onChange={(e) => setCliente({ ...cliente, email: e.target.value })}
              placeholder="cliente@correo.com"
              className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">Celular *</label>
              <input
                type="tel"
                required
                value={cliente.phone}
                onChange={(e) => setCliente({ ...cliente, phone: e.target.value })}
                className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">Ciudad *</label>
              <input
                type="text"
                required
                value={cliente.city}
                onChange={(e) => setCliente({ ...cliente, city: e.target.value })}
                className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">Dirección de Entrega *</label>
            <input
              type="text"
              required
              value={cliente.address}
              onChange={(e) => setCliente({ ...cliente, address: e.target.value })}
              className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2 text-xs"
            />
          </div>

          <div className="space-y-1.5 pt-1 text-[11px] text-[#5C5C57]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={cliente.acceptedPrivacyPolicy}
                onChange={(e) => setCliente({ ...cliente, acceptedPrivacyPolicy: e.target.checked })}
                className="accent-[#111313]"
              />
              <span>Acepto la Política de Tratamiento de Datos (Ley 1581/2012) *</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={cliente.acceptedTerms}
                onChange={(e) => setCliente({ ...cliente, acceptedTerms: e.target.checked })}
                className="accent-[#111313]"
              />
              <span>Acepto los Términos y Condiciones Comerciales *</span>
            </label>
          </div>

          {errorCheckout && (
            <div className="p-2.5 bg-red-50 border border-red-300 text-red-700 font-mono text-[11px]">
              {errorCheckout}
            </div>
          )}

          <div className="p-2.5 bg-[#FAF8F5] border border-[#EAE5DC] flex items-center gap-2 text-[11px] font-mono text-[#5C5C57]">
            <ShieldCheck className="w-4 h-4 text-[#B6A17E] shrink-0" />
            <span>Pago protegido con Wompi · Tarjetas, PSE, Nequi y Bancolombia</span>
          </div>

          <div className="pt-2 border-t border-[#EAE5DC] space-y-1">
            <div className="flex justify-between font-mono text-[11px] text-[#5C5C57]">
              <span>Envío</span>
              <span>{costoEnvio === 0 ? 'Gratis' : `$${formatearPrecioCop(costoEnvio)} COP`}</span>
            </div>
            <div className="flex justify-between font-serif text-lg font-bold">
              <span>Total con Envío</span>
              <span>${formatearPrecioCop(total)} COP</span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={enviando || verificandoPago}
              onClick={() => setPaso('cart')}
              className="w-1/3 py-2.5 border border-[#EAE5DC] font-mono text-xs uppercase disabled:opacity-50"
            >
              Volver
            </button>
            <button
              type="submit"
              disabled={enviando || verificandoPago}
              className="w-2/3 py-2.5 bg-[#111313] hover:bg-[#2B2D2D] disabled:opacity-50 text-[#FDFCFA] font-mono text-xs uppercase font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 text-[#B6A17E]" />
              <span>
                {verificandoPago
                  ? 'Verificando pago...'
                  : enviando
                  ? 'Abriendo Wompi...'
                  : 'Pagar con Wompi'}
              </span>
            </button>
          </div>
        </form>
      )}

      {paso === 'confirmation' && pedidoCreado && (
        <div className="space-y-4 py-4 text-center">
          {estadoPagoWompi?.status === 'APPROVED' ? (
            <>
              <CheckCircle2 className="w-12 h-12 text-[#25D366] mx-auto" />
              <h4 className="font-serif text-2xl text-[#111313]">¡Pago Aprobado!</h4>
            </>
          ) : (
            <>
              <Clock3 className="w-12 h-12 text-[#B6A17E] mx-auto" />
              <h4 className="font-serif text-2xl text-[#111313]">
                {estadoPagoWompi?.status === 'PENDING'
                  ? 'Pago en Verificación'
                  : 'Pedido Registrado'}
              </h4>
            </>
          )}
          <p className="font-mono text-xs text-[#8C8C87]">
            Número de orden: <strong className="text-[#111313]">{pedidoCreado.orderNumber}</strong>
          </p>
          {estadoPagoWompi?.transactionId && (
            <p className="font-mono text-[11px] text-[#5C5C57]">
              Transacción Wompi: <strong className="text-[#111313]">{estadoPagoWompi.transactionId}</strong>
            </p>
          )}
          <p className="text-xs text-[#5C5C57]">
            {estadoPagoWompi?.status === 'APPROVED'
              ? `Total pagado: $${formatearPrecioCop(pedidoCreado.total)} COP. Ya recibimos la confirmación y tu pieza entra a programación de taller.`
              : estadoPagoWompi?.status === 'PENDING'
              ? `Total: $${formatearPrecioCop(pedidoCreado.total)} COP. Tu pago (${estadoPagoWompi.paymentMethodType || 'PSE/Nequi'}) está en validación bancaria; te notificaremos apenas se apruebe.`
              : `Total del pedido: $${formatearPrecioCop(pedidoCreado.total)} COP. Finaliza el pago directamente con nuestro taller por WhatsApp.`}
          </p>
          {estadoPagoWompi?.status === 'UNCONFIGURED' && (
            <a
              href={construirEnlaceWhatsapp(
                `Hola CRUDA, registré mi orden ${pedidoCreado.orderNumber} por $${formatearPrecioCop(
                  pedidoCreado.total
                )} COP y quiero completar el pago.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-[#25D366] hover:bg-[#20ba5a] text-[#111313] font-mono text-xs uppercase font-bold"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Completar Pago por WhatsApp</span>
            </a>
          )}
          <button
            type="button"
            onClick={alCerrar}
            className="w-full py-2.5 bg-[#111313] text-[#FDFCFA] font-mono text-xs uppercase"
          >
            Cerrar
          </button>
        </div>
      )}
    </dialog>
  );
};

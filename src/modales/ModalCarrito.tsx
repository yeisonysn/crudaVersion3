import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Lock,
  MessageSquare,
  Minus,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { ZONAS_ENVIO, formatearEtiquetaTalla, type ZonaEnvioId } from '../../compartido/catalogo';
import { UMBRAL_ENVIO_GRATIS_COP } from '../../compartido/constantes';
import { SelectorMapaDireccion } from '../componentes/SelectorMapaDireccion';
import { crearPedido } from '../servicios/pedidosServicio';
import {
  abrirCheckoutWidgetWompi,
  construirUrlWebCheckoutWompi,
  obtenerEstadoWompi,
  verificarPagoWompi,
} from '../servicios/wompiServicio';
import type { FormularioCliente, ItemCarrito, RespuestaPedido } from '../tipos/tienda';
import { obtenerMensajeError } from '../utilidades/errores';
import {
  abrirWhatsapp,
  construirEnlaceWhatsapp,
  crearMensajeCarritoWhatsapp,
  formatearPrecioCop,
} from '../utilidades/formato';
import type { TipoDocumentoLegal } from './ModalLegal';

interface PropiedadesModalCarrito {
  abierto: boolean;
  pasoInicial?: 'cart' | 'shipping';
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
  alAbrirLegal: (doc: TipoDocumentoLegal) => void;
  alPedidoCreado?: () => void;
  notificar: (mensaje: string) => void;
}

const CLIENTE_INICIAL: FormularioCliente = {
  fullName: '',
  email: '',
  phone: '',
  city: 'Bogotá D.C.',
  address: '',
  addressReference: '',
  locationConfirmed: false,
  notes: '',
  acceptedPrivacyPolicy: false,
  acceptedTerms: false,
};

export const ModalCarrito: React.FC<PropiedadesModalCarrito> = ({
  abierto,
  pasoInicial = 'cart',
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
  alAbrirLegal,
  alPedidoCreado,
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
  const [urlFallbackWompi, setUrlFallbackWompi] = useState<string | null>(null);
  const [pedidoCreado, setPedidoCreado] = useState<RespuestaPedido | null>(null);
  const [estadoPagoWompi, setEstadoPagoWompi] = useState<{
    status: 'APPROVED' | 'PENDING' | 'UNCONFIGURED';
    transactionId?: string;
    paymentMethodType?: string;
  } | null>(null);
  const [estadoWompiServidor, setEstadoWompiServidor] = useState<{
    configured: boolean;
    sandbox: boolean;
    eventsConfigured: boolean;
    keyValid?: boolean;
    envMismatch?: boolean;
  } | null>(null);

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    if (abierto) {
      setPaso(pasoInicial);
      setErrorCheckout(null);
      setUrlFallbackWompi(null);
      setEstadoPagoWompi(null);
      if (!dialogo.open) dialogo.showModal();
    } else if (dialogo.open) {
      dialogo.close();
    }
  }, [abierto, pasoInicial]);

  useEffect(() => {
    if (!abierto || estadoWompiServidor) return;
    obtenerEstadoWompi()
      .then(setEstadoWompiServidor)
      .catch(() => { });
  }, [abierto, estadoWompiServidor]);

  const ahorroTotal = carrito.reduce((acc, it) => {
    if (it.originalUnitPrice && it.originalUnitPrice > it.unitPrice) {
      return acc + (it.originalUnitPrice - it.unitPrice) * it.quantity;
    }
    return acc;
  }, 0);

  const faltaEnvioGratis = Math.max(0, UMBRAL_ENVIO_GRATIS_COP - subtotal);
  const calificaEnvioGratisBogota = subtotal >= UMBRAL_ENVIO_GRATIS_COP;
  const progresoEnvioGratis = Math.min(100, Math.round((subtotal / UMBRAL_ENVIO_GRATIS_COP) * 100));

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

    const digitosTelefono = cliente.phone.replace(/\D/g, '');
    if (digitosTelefono.length < 10) {
      setErrorCheckout(
        'Ingresa un número de celular colombiano válido de al menos 10 dígitos (ej. 300 123 4567) para coordinar tu entrega.'
      );
      return;
    }

    setEnviando(true);
    setErrorCheckout(null);

    if (!claveIdempotenciaRef.current) {
      const uuid =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      claveIdempotenciaRef.current = `ord-${uuid}`;
    }

    const clienteLimpio = {
      ...cliente,
      fullName: cliente.fullName.trim(),
      email: cliente.email.trim(),
      phone: cliente.phone.trim(),
      city: cliente.city.trim(),
      address: cliente.address.trim(),
      addressReference: (cliente.addressReference || '').trim(),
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
        alPedidoCreado?.();
        setPaso('confirmation');
        notificar('Pedido registrado. Coordina el pago por WhatsApp.');
        return;
      }

      alPedidoCreado?.();

      const urlDirecta = construirUrlWebCheckoutWompi(wompiCheckout, clienteLimpio);
      setUrlFallbackWompi(urlDirecta);

      const dialogo = dialogoRef.current;
      let resultadoWidget;
      try {
        resultadoWidget = await abrirCheckoutWidgetWompi(
          wompiCheckout,
          {
            fullName: clienteLimpio.fullName,
            email: clienteLimpio.email,
            phone: clienteLimpio.phone,
          },
          () => {
            if (dialogo?.open) {
              ocultandoParaWompiRef.current = true;
              dialogo.close();
            }
          }
        );
      } finally {
        if (dialogo && !dialogo.open && abierto) {
          dialogo.showModal();
        }
        window.setTimeout(() => {
          ocultandoParaWompiRef.current = false;
        }, 50);
      }

      if (resultadoWidget?.blocked) {
        setErrorCheckout(
          'La ventana emergente de Wompi tardó en responder o fue bloqueada por el navegador. Usa el botón de pago directo aquí abajo.'
        );
        return;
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
      aria-labelledby="cruda-carrito-titulo"
      className={`${
        paso === 'shipping' ? 'w-[min(94vw,72rem)]' : 'w-[min(94vw,34rem)]'
      } max-w-none max-h-[92vh] overflow-y-auto bg-[#FDFCFA] text-[#191B1B] border border-[#111313] p-5 sm:p-6 shadow-2xl inset-0 m-auto transition-[width] duration-200`}
    >
      <div className="flex items-center justify-between pb-4 border-b border-[#EAE5DC] mb-4">
        <div className="flex items-center gap-3">
          {paso === 'shipping' && (
            <button
              type="button"
              disabled={enviando || verificandoPago}
              onClick={() => setPaso('cart')}
              className="p-1.5 border border-[#EAE5DC] hover:border-[#111313] text-[#111313] disabled:opacity-50"
              aria-label="Volver al carrito"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h3 id="cruda-carrito-titulo" className="font-serif text-2xl text-[#111313] leading-tight">
              {paso === 'shipping'
                ? 'Check de Pago'
                : paso === 'confirmation'
                  ? 'Confirmación de Pedido'
                  : 'Carrito de Compras'}
            </h3>
            {paso === 'shipping' && (
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#8C7A5E]">
                Taller CRUDA · Envío y pago protegido
              </p>
            )}
          </div>
        </div>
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
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="font-serif font-bold text-sm text-[#111313]">{item.name}</h4>
                      {item.discountPercent && item.discountPercent > 0 && (
                        <span className="px-1.5 py-0.5 bg-[#D95D24] text-[#FDFCFA] font-mono text-[9px] font-bold">
                          -{item.discountPercent}%
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[10px] text-[#8C8C87]">
                      {formatearEtiquetaTalla(item.size)} · {item.finish}
                    </p>
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      {item.originalUnitPrice && item.originalUnitPrice > item.unitPrice && (
                        <span className="font-mono text-[10px] text-[#8C8C87] line-through decoration-[#D95D24]">
                          ${formatearPrecioCop(item.originalUnitPrice * item.quantity)}
                        </span>
                      )}
                      <span className="font-mono text-xs font-semibold text-[#111313]">
                        ${formatearPrecioCop(item.unitPrice * item.quantity)} COP
                      </span>
                    </div>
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
                        disabled={
                          item.maxStock !== undefined &&
                          carrito
                            .filter((i) => i.productId === item.productId && i.size === item.size)
                            .reduce((acc, i) => acc + i.quantity, 0) >= item.maxStock
                        }
                        onClick={() => alActualizarCantidad(item.cartItemId, 1)}
                        className="px-2 py-0.5 hover:bg-[#EAE5DC] disabled:opacity-35"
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
              <div className="p-2.5 bg-[#FAF8F5] border border-[#EAE5DC] space-y-1.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#5C5C57]">
                  <Truck className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0" />
                  <span>
                    {calificaEnvioGratisBogota
                      ? '¡Tu pedido califica para envío gratis en Bogotá D.C.!'
                      : `Agrega $${formatearPrecioCop(faltaEnvioGratis)} COP más para obtener envío gratis en Bogotá D.C.`}
                  </span>
                </div>
                <div className="w-full h-1 bg-[#EAE5DC] overflow-hidden">
                  <div
                    className="h-full bg-[#B6A17E] transition-all duration-300"
                    style={{ width: `${progresoEnvioGratis}%` }}
                  />
                </div>
              </div>

              {ahorroTotal > 0 && (
                <div className="flex justify-between font-mono text-[11px] text-[#B54210] font-semibold">
                  <span>Ahorro por promociones</span>
                  <span>-${formatearPrecioCop(ahorroTotal)} COP</span>
                </div>
              )}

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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Columna Izquierda: Datos de Envío, Dirección y Autorizaciones */}
          <form
            id="cruda-checkout-form"
            onSubmit={manejarCrearPedido}
            className="lg:col-span-7 space-y-4"
          >
            <div className="p-3.5 bg-[#FAF8F5] border border-[#EAE5DC] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="cruda-checkout-zona"
                  className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#111313]"
                >
                  1. Zona y Método de Envío
                </label>
                {calificaEnvioGratisBogota && (
                  <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-700/30 font-mono text-[9px] uppercase font-bold text-emerald-800">
                    Envío gratis Bogotá activo
                  </span>
                )}
              </div>
              <select
                id="cruda-checkout-zona"
                value={zonaEnvio}
                onChange={(e) => alCambiarZonaEnvio(e.target.value as ZonaEnvioId)}
                className="w-full bg-[#FDFCFA] border border-[#D4CFC5] p-2.5 text-[13px] text-[#111313] font-mono focus:border-[#111313] outline-none"
              >
                {ZONAS_ENVIO.map((z) => {
                  const etiquetaCosto =
                    z.id === 'PICKUP'
                      ? '(Sin costo)'
                      : z.id === 'BOGOTA' && calificaEnvioGratisBogota
                        ? '(Gratis)'
                        : `(+$${formatearPrecioCop(z.cost)} COP)`;
                  return (
                    <option key={z.id} value={z.id}>
                      {z.label} {etiquetaCosto}
                    </option>
                  );
                })}
              </select>
              <p className="font-mono text-[10px] text-[#5C5C57]">
                {calificaEnvioGratisBogota
                  ? 'Tu pedido califica para envío gratuito en Bogotá D.C. y Sabana.'
                  : `Envío gratis en Bogotá D.C. desde $${formatearPrecioCop(UMBRAL_ENVIO_GRATIS_COP)} COP.`}
              </p>
            </div>

            <div className="p-3.5 bg-[#FAF8F5] border border-[#EAE5DC] space-y-3">
              <span className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111313]">
                2. Datos del Comprador
              </span>

              <div>
                <label htmlFor="cruda-checkout-nombre" className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2A2D2E] mb-1">
                  Nombre Completo *
                </label>
                <input
                  id="cruda-checkout-nombre"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={cliente.fullName}
                  onChange={(e) => setCliente({ ...cliente, fullName: e.target.value })}
                  className="w-full bg-[#FDFCFA] border border-[#D4CFC5] p-2.5 text-[13px] text-[#111313] placeholder:text-[#8C8C87] focus:border-[#111313] outline-none"
                />
              </div>

              <div>
                <label htmlFor="cruda-checkout-email" className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2A2D2E] mb-1">
                  Correo Electrónico *
                </label>
                <input
                  id="cruda-checkout-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={cliente.email}
                  onChange={(e) => setCliente({ ...cliente, email: e.target.value })}
                  placeholder="cliente@correo.com"
                  className="w-full bg-[#FDFCFA] border border-[#D4CFC5] p-2.5 text-[13px] text-[#111313] placeholder:text-[#8C8C87] focus:border-[#111313] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="cruda-checkout-phone" className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2A2D2E] mb-1">
                    Celular (10 dígitos) *
                  </label>
                  <input
                    id="cruda-checkout-phone"
                    name="tel"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    required
                    value={cliente.phone}
                    onChange={(e) => setCliente({ ...cliente, phone: e.target.value })}
                    placeholder="300 123 4567"
                    className="w-full bg-[#FDFCFA] border border-[#D4CFC5] p-2.5 text-[13px] text-[#111313] placeholder:text-[#8C8C87] font-mono focus:border-[#111313] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cruda-checkout-city" className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2A2D2E] mb-1">
                    Ciudad *
                  </label>
                  <input
                    id="cruda-checkout-city"
                    name="city"
                    type="text"
                    autoComplete="address-level2"
                    required
                    value={cliente.city}
                    onChange={(e) => setCliente({ ...cliente, city: e.target.value })}
                    className="w-full bg-[#FDFCFA] border border-[#D4CFC5] p-2.5 text-[13px] text-[#111313] placeholder:text-[#8C8C87] focus:border-[#111313] outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-[#FAF8F5] border border-[#EAE5DC] space-y-3">
              <span className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111313]">
                3. Dirección de Entrega
              </span>

              <SelectorMapaDireccion
                ciudad={cliente.city}
                direccion={cliente.address}
                referencia={cliente.addressReference}
                lat={cliente.lat}
                lng={cliente.lng}
                ubicacionConfirmada={cliente.locationConfirmed}
                alCambiar={(datos) =>
                  setCliente((prev) => ({
                    ...prev,
                    address: datos.address,
                    addressReference: datos.addressReference,
                    lat: datos.lat,
                    lng: datos.lng,
                    locationConfirmed: datos.locationConfirmed,
                  }))
                }
              />

              <div>
                <label htmlFor="cruda-checkout-notes" className="block font-mono text-[10px] font-semibold uppercase tracking-wide text-[#2A2D2E] mb-1">
                  Observaciones de Entrega (Opcional)
                </label>
                <textarea
                  id="cruda-checkout-notes"
                  rows={2}
                  value={cliente.notes}
                  onChange={(e) => setCliente({ ...cliente, notes: e.target.value })}
                  placeholder="Ej. Entregar después de las 2 p.m., timbre dañado, llamar al llegar o es un regalo"
                  className="w-full bg-[#FDFCFA] border border-[#D4CFC5] p-2.5 text-[13px] text-[#111313] placeholder:text-[#8C8C87] focus:border-[#111313] outline-none"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1 text-xs text-[#2A2D2E]">
              <div className="flex items-start gap-2">
                <input
                  id="cruda-checkout-privacidad"
                  type="checkbox"
                  required
                  checked={cliente.acceptedPrivacyPolicy}
                  onChange={(e) => setCliente({ ...cliente, acceptedPrivacyPolicy: e.target.checked })}
                  className="accent-[#111313] mt-0.5 shrink-0"
                />
                <span>
                  <label htmlFor="cruda-checkout-privacidad" className="cursor-pointer">
                    Acepto la{' '}
                  </label>
                  <button
                    type="button"
                    onClick={() => alAbrirLegal('privacidad')}
                    className="underline font-medium text-[#111313] hover:text-[#8C7A5E]"
                  >
                    Política de Tratamiento de Datos (Ley 1581/2012)
                  </button>{' '}
                  *
                </span>
              </div>
              <div className="flex items-start gap-2">
                <input
                  id="cruda-checkout-terminos"
                  type="checkbox"
                  required
                  checked={cliente.acceptedTerms}
                  onChange={(e) => setCliente({ ...cliente, acceptedTerms: e.target.checked })}
                  className="accent-[#111313] mt-0.5 shrink-0"
                />
                <span>
                  <label htmlFor="cruda-checkout-terminos" className="cursor-pointer">
                    Acepto los{' '}
                  </label>
                  <button
                    type="button"
                    onClick={() => alAbrirLegal('terminos')}
                    className="underline font-medium text-[#111313] hover:text-[#8C7A5E]"
                  >
                    Términos y Condiciones Comerciales
                  </button>{' '}
                  *
                </span>
              </div>
            </div>

            {errorCheckout && (
              <div className="p-3 bg-red-50 border border-red-300 text-red-700 font-mono text-[11px] space-y-2">
                <p>{errorCheckout}</p>
                {urlFallbackWompi && (
                  <a
                    href={urlFallbackWompi}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block underline font-bold text-[#111313] hover:text-[#8C7A5E]"
                  >
                    Abrir pago en Wompi (pestaña directa)
                  </a>
                )}
              </div>
            )}
          </form>

          {/* Columna Derecha: Buy Box estilo AliExpress con temática CRUDA */}
          <aside className="lg:col-span-5 lg:sticky lg:top-0 space-y-3">
            <div className="border border-[#111313] bg-[#FAF8F5] p-4 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#EAE5DC]">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-[#8C7A5E]" />
                  <div>
                    <span className="block font-mono text-[9px] uppercase tracking-widest text-[#8C7A5E]">
                      Vendido y fabricado por
                    </span>
                    <span className="font-serif text-sm font-bold text-[#111313]">
                      Taller CRUDA · Bogotá D.C.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={manejarCheckoutWhatsapp}
                  className="inline-flex items-center gap-1 px-2 py-1 border border-[#D4CFC5] bg-[#FDFCFA] hover:border-[#111313] font-mono text-[10px] text-[#111313] transition-colors"
                >
                  <MessageSquare className="w-3 h-3 text-[#25D366]" />
                  <span>Chat</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#5C5C57]">
                  <span>Tu pedido ({carrito.reduce((acc, it) => acc + it.quantity, 0)} uds.)</span>
                  <button
                    type="button"
                    disabled={enviando || verificandoPago}
                    onClick={() => setPaso('cart')}
                    className="underline hover:text-[#111313] disabled:opacity-50"
                  >
                    Editar
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {carrito.map((item) => (
                    <div
                      key={item.cartItemId}
                      className="flex items-start justify-between gap-2 p-2 bg-[#FDFCFA] border border-[#EAE5DC] text-xs"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0 mt-0.5"
                          style={{ backgroundColor: item.colorHex }}
                        />
                        <div className="min-w-0">
                          <p className="font-serif font-bold text-[#111313] truncate">{item.name}</p>
                          <p className="font-mono text-[10px] text-[#8C8C87]">
                            {formatearEtiquetaTalla(item.size)} · {item.finish} · ×{item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-[#111313] shrink-0">
                        ${formatearPrecioCop(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#EAE5DC] space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between text-[#5C5C57]">
                  <span>Subtotal piezas</span>
                  <span>${formatearPrecioCop(subtotal)} COP</span>
                </div>
                {ahorroTotal > 0 && (
                  <div className="flex justify-between text-[#B54210] font-semibold">
                    <span>Ahorro por promociones</span>
                    <span>-${formatearPrecioCop(ahorroTotal)} COP</span>
                  </div>
                )}
                <div className="flex justify-between text-[#5C5C57]">
                  <span>Envío ({ZONAS_ENVIO.find((z) => z.id === zonaEnvio)?.label})</span>
                  <span className={costoEnvio === 0 ? 'text-emerald-700 font-bold' : ''}>
                    {costoEnvio === 0 ? 'Gratis' : `$${formatearPrecioCop(costoEnvio)} COP`}
                  </span>
                </div>
                <div className="flex justify-between items-baseline pt-2 border-t border-[#EAE5DC] font-serif text-xl font-bold text-[#111313]">
                  <span>Total a Pagar</span>
                  <span>${formatearPrecioCop(total)} COP</span>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="submit"
                  form="cruda-checkout-form"
                  disabled={enviando || verificandoPago}
                  className="w-full py-3 px-4 bg-[#111313] hover:bg-[#2B2D2D] disabled:opacity-50 text-[#FDFCFA] font-mono text-xs uppercase tracking-wider font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5 text-[#B6A17E]" />
                  <span>
                    {verificandoPago
                      ? 'Verificando pago...'
                      : enviando
                        ? estadoWompiServidor && !estadoWompiServidor.configured
                          ? 'Registrando pedido...'
                          : 'Abriendo Wompi...'
                        : estadoWompiServidor && !estadoWompiServidor.configured
                          ? 'Confirmar y Registrar Pedido'
                          : estadoWompiServidor?.configured && estadoWompiServidor.sandbox
                            ? 'Pagar con Wompi (Pruebas)'
                            : 'Pagar Ahora con Wompi'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={enviando || verificandoPago}
                  onClick={manejarCheckoutWhatsapp}
                  className="w-full py-2.5 px-4 bg-[#25D366] hover:bg-[#20ba5a] disabled:opacity-50 text-[#111313] font-mono text-[11px] uppercase tracking-wider font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Coordinar pago por WhatsApp</span>
                </button>
              </div>
            </div>

            {/* Bloque Compromiso CRUDA (equivalente al Compromiso AliExpress) */}
            <div className="border border-[#EAE5DC] bg-[#FDFCFA] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="px-1.5 py-0.5 bg-[#B6A17E]/25 text-[#111313] font-mono text-[9px] uppercase tracking-wider font-bold">
                  Taller
                </span>
                <span className="font-serif text-xs font-bold text-[#111313]">
                  Compromiso de Calidad CRUDA
                </span>
              </div>

              <ul className="space-y-2 font-mono text-[10px] text-[#5C5C57]">
                <li className="flex items-start gap-2">
                  <PackageCheck className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#111313]">Empaque anti-impacto:</strong> Protección arquitectónica reforzada para piezas de concreto y PLA.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#111313]">Reposición por daños:</strong> Si tu matera llega fisurada en tránsito, la reponemos sin costo.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#111313]">Seguridad & Privacidad:</strong>{' '}
                    {estadoWompiServidor && !estadoWompiServidor.configured
                      ? 'Registro de orden seguro y coordinación directa por WhatsApp.'
                      : estadoWompiServidor?.configured && estadoWompiServidor.sandbox
                        ? 'Wompi Sandbox · Tarjetas, PSE y Nequi protegidos.'
                        : 'Pasarela Wompi (Tarjetas, PSE, Nequi, Bancolombia) · Ley 1581/2012.'}
                  </span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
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

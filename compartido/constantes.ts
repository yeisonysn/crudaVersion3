export const TELEFONO_WHATSAPP = '573043895930';
export const CORREO_CONTACTO = 'crudacrd@gmail.com';
export const INSTAGRAM_HANDLE = '@crudacol';
export const INSTAGRAM_URL = 'https://www.instagram.com/crudacol/';
export const FACEBOOK_NOMBRE = 'Cruda Col';
export const FACEBOOK_URL = 'https://www.facebook.com/1478627868667191';
export const ID_TIENDA_PRINCIPAL = 'store_cruda_main';
export const UMBRAL_ENVIO_GRATIS_COP = 450000;
export const TASA_IVA = 0.19;

export type EstadoPedido =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'IN_PRODUCTION'
  | 'READY'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export const TRANSICIONES_PEDIDO_VALIDAS: Record<EstadoPedido, EstadoPedido[]> = {
  PENDING_PAYMENT: ['PAID', 'CANCELLED'],
  PAID: ['IN_PRODUCTION', 'REFUNDED'],
  IN_PRODUCTION: ['READY', 'REFUNDED'],
  READY: ['SHIPPED', 'REFUNDED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
};

export const ETIQUETAS_ESTADO_PEDIDO: Record<EstadoPedido, { etiqueta: string; descripcion: string }> = {
  PENDING_PAYMENT: {
    etiqueta: 'Pendiente de pago',
    descripcion: 'Tu orden quedó registrada y está pendiente de confirmación de pago.',
  },
  PAID: {
    etiqueta: 'Pago confirmado',
    descripcion: 'Confirmamos tu pago. Reservamos tus piezas de inventario y pasan a alistamiento.',
  },
  IN_PRODUCTION: {
    etiqueta: 'En alistamiento y sellado',
    descripcion: 'Estamos revisando acabado, sellado y empaque en huacal de tus piezas en stock.',
  },
  READY: {
    etiqueta: 'Listas para despacho',
    descripcion: 'Tus piezas pasaron control de calidad y se están empacando en huacal.',
  },
  SHIPPED: {
    etiqueta: 'Enviado',
    descripcion: 'Tu pedido ya va en camino. Te compartiremos cualquier novedad por WhatsApp.',
  },
  DELIVERED: {
    etiqueta: 'Entregado',
    descripcion: '¡Tu pedido fue entregado! Gracias por elegir diseño en concreto CRUDA.',
  },
  CANCELLED: {
    etiqueta: 'Cancelado',
    descripcion: 'Esta orden fue cancelada. Si tienes dudas contáctanos por WhatsApp.',
  },
  REFUNDED: {
    etiqueta: 'Reembolsado',
    descripcion: 'Se procesó el reembolso correspondiente a esta orden.',
  },
};

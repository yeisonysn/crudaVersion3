import type { OpcionVarianteProducto, TipoGeometria } from '../../compartido/catalogo.js';
import type { EstadoPedido } from '../../compartido/constantes.js';

export interface VarianteEliminadaRegistro {
  id: string;
  deletedAt: string;
  variante: OpcionVarianteProducto;
}

export interface Matera {
  id: string;
  storeId?: string;
  sku?: string;
  referencia?: string;
  slug?: string;
  nombre: string;
  subtitulo?: string;
  descripcion: string;
  notasArquitectonicas?: string;
  precio: number;
  descuentoActivo?: boolean;
  porcentajeDescuento?: number;
  color?: string;
  coloresDisponibles?: string[];
  categoria?: string;
  acabado?: string;
  dimensiones?: string;
  pesoKg?: number;
  bajoPedido?: boolean;
  tiempoFabricacionDias?: number;
  stock?: number;
  isActive?: boolean;
  deletedAt?: string | null;
  purgedAt?: string | null;
  geometryType?: TipoGeometria;
  esBaseCatalogo?: boolean;
  variantes?: OpcionVarianteProducto[];
  variantesEliminadas?: VarianteEliminadaRegistro[];
  archivo?: string;
  archivoUrl?: string;
  imagen?: string;
  imagenUrl?: string;
  imagenes?: string[];
  imagenesUrls?: string[];
  creadoEn: string;
}

export interface ItemPedidoRegistro {
  productId: string;
  sku: string;
  name: string;
  size: string;
  finish: string;
  colorHex: string;
  unitPrice: number;
  originalUnitPrice?: number;
  discountPercent?: number;
  quantity: number;
  imageUrl?: string;
  slug?: string;
  isCustomStl?: boolean;
  leadTimeDays?: number;
}

export interface HistorialEstadoPedido {
  fromStatus: EstadoPedido | null;
  toStatus: EstadoPedido;
  changedBy: string;
  note: string;
  timestamp: string;
}

export interface ClientePedido {
  fullName: string;
  email: string;
  phone: string;
  documentType?: string;
  documentNumber?: string;
  city: string;
  department?: string;
  address: string;
  addressReference?: string;
  lat?: number;
  lng?: number;
  locationConfirmed?: boolean;
  notes?: string;
  acceptedPrivacyPolicy: boolean;
  acceptedTerms: boolean;
}

export interface PedidoRegistro {
  id: string;
  orderNumber: string;
  storeId: string;
  idempotencyKey?: string;
  customer: ClientePedido;
  shippingMethod: string;
  shippingZone: string;
  shippingCost: number;
  subtotal: number;
  taxIncluded: number;
  total: number;
  paymentMethod: string;
  paymentReference: string;
  wompiTransactionId?: string;
  wompiStatus?: string;
  status: EstadoPedido;
  items: ItemPedidoRegistro[];
  history: HistorialEstadoPedido[];
  stockDescontado?: boolean;
  stockRestaurado?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RegistroContacto {
  id: string;
  storeId: string;
  recipientEmail: string;
  name: string;
  email: string;
  phone: string;
  projectType: string;
  city: string;
  message: string;
  acceptedPrivacy: boolean;
  createdAt: string;
}

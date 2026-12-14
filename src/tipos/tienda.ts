import type { EstadoPedido } from '../../compartido/constantes';
import type {
  ColeccionProducto,
  OpcionVarianteProducto,
  TallaProducto,
  TipoGeometria,
  ZonaEnvioId,
} from '../../compartido/catalogo';

export interface MateraStlServidor {
  id: string;
  sku?: string;
  referencia?: string;
  slug?: string;
  nombre: string;
  subtitulo?: string;
  descripcion?: string;
  notasArquitectonicas?: string;
  precio: number;
  descuentoActivo?: boolean;
  porcentajeDescuento?: number;
  color?: string;
  coloresDisponibles?: string[];
  categoria?: ColeccionProducto | string;
  dimensiones?: string;
  pesoKg?: number;
  bajoPedido?: boolean;
  tiempoFabricacionDias?: number;
  stock?: number;
  geometryType?: TipoGeometria;
  esBaseCatalogo?: boolean;
  variantes?: OpcionVarianteProducto[];
  archivo?: string;
  archivoUrl?: string;
  imagen?: string;
  imagenUrl?: string;
  imagenes?: string[];
  imagenesUrls?: string[];
  deletedAt?: string | null;
  creadoEn?: string;
}

export interface ItemCarrito {
  cartItemId: string;
  productId: string;
  sku: string;
  name: string;
  size: TallaProducto;
  finish: string;
  colorHex: string;
  unitPrice: number;
  originalUnitPrice?: number;
  discountPercent?: number;
  maxStock?: number;
  quantity: number;
  isCustomStl?: boolean;
  leadTimeDays: number;
}

export interface RespuestaPedido {
  id: string;
  orderNumber: string;
  status: EstadoPedido | string;
  subtotal: number;
  shippingCost: number;
  taxIncluded: number;
  total: number;
  shippingMethod: string;
  paymentMethod: string;
  paymentReference: string;
  wompiTransactionId?: string;
  wompiStatus?: string;
  createdAt: string;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    city: string;
    address: string;
    addressReference?: string;
    lat?: number;
    lng?: number;
    locationConfirmed?: boolean;
    notes?: string;
  };
  items: Array<{
    sku: string;
    name: string;
    size: string;
    finish: string;
    unitPrice: number;
    quantity: number;
  }>;
  history: Array<{
    fromStatus: string | null;
    toStatus: string;
    changedBy: string;
    note: string;
    timestamp: string;
  }>;
}

export interface FormularioCliente {
  fullName: string;
  email: string;
  phone: string;
  documentType?: string;
  documentNumber?: string;
  city: string;
  address: string;
  addressReference?: string;
  lat?: number;
  lng?: number;
  locationConfirmed?: boolean;
  notes: string;
  acceptedPrivacyPolicy: boolean;
  acceptedTerms: boolean;
}

export interface FormularioContacto {
  name: string;
  phone: string;
  email: string;
  message: string;
}

export interface ArticuloPersonalizadoLab {
  productId: string;
  name: string;
  sku: string;
  priceCop: number;
  originalPriceCop?: number;
  discountPercent?: number;
  maxStock?: number;
  colorHex: string;
  finishName: string;
  size: TallaProducto;
  isCustomStl: boolean;
}

export interface PayloadCrearPedido {
  customer: FormularioCliente;
  items: Array<Omit<ItemCarrito, 'cartItemId'>>;
  shippingZone: ZonaEnvioId;
  shippingMethod: ZonaEnvioId;
  paymentMethod: string;
}

export interface ConfiguracionCheckoutWompi {
  publicKey: string;
  currency: 'COP';
  amountInCents: number;
  reference: string;
  integritySignature: string;
  sandbox: boolean;
  redirectUrl: string;
}

export interface TransaccionWompiVerificada {
  id: string;
  status: string;
  reference: string;
  amountInCents: number;
  currency: string;
  paymentMethodType: string;
  finalizedAt: string | null;
}

export interface ResultadoVerificacionWompi {
  verified: boolean;
  amountMatches: boolean;
  transaction: TransaccionWompiVerificada;
  order: {
    id: string;
    orderNumber: string;
    status: string;
    total: number;
    paymentReference: string;
    wompiTransactionId?: string;
    wompiStatus?: string;
  } | null;
}

export interface TamanoEliminadoHistorial {
  id: string;
  materaId: string;
  materaNombre: string;
  materaReferencia: string;
  deletedAt: string;
  variante: OpcionVarianteProducto;
}

export interface HistorialEliminadosAdmin {
  materasEliminadas: MateraStlServidor[];
  tamanosEliminados: TamanoEliminadoHistorial[];
}

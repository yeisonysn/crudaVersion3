import { formatearEtiquetaTalla } from '../../compartido/catalogo';
import { TELEFONO_WHATSAPP } from '../../compartido/constantes';
import type { ItemCarrito, FormularioCliente } from '../tipos/tienda';

export function formatearPrecioCop(valor: number): string {
  return valor.toLocaleString('es-CO');
}

export function construirEnlaceWhatsapp(mensaje: string, telefono = TELEFONO_WHATSAPP): string {
  return `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;
}

export function abrirWhatsapp(mensaje: string, telefono = TELEFONO_WHATSAPP): void {
  window.open(construirEnlaceWhatsapp(mensaje, telefono), '_blank', 'noopener,noreferrer');
}

export function crearMensajeProductoWhatsapp(params: {
  nombre: string;
  referencia: string;
  escala: string;
  dimensiones?: string;
  acabadoNombre: string;
  acabadoHex: string;
  cantidad: number;
  totalCop: number;
  urlProducto?: string;
}): string {
  const lineaEnlace = params.urlProducto ? `\n• Enlace: ${params.urlProducto}` : '';
  return `Hola CRUDA, estoy interesado en adquirir la matera:
• Modelo: ${params.nombre} (${params.referencia})
• Escala: ${formatearEtiquetaTalla(params.escala)}${params.dimensiones ? ` (${params.dimensiones})` : ''}
• Acabado: ${params.acabadoNombre} (${params.acabadoHex})
• Cantidad: ${params.cantidad}
• Total estimado: $${formatearPrecioCop(params.totalCop)} COP${lineaEnlace}
¿Podrían confirmarme disponibilidad y tiempo de entrega?`;
}

export function crearMensajeLaboratorioWhatsapp(params: {
  titulo: string;
  codigo: string;
  acabadoNombre: string;
  colorHex: string;
  escala: string;
  dimensiones: string;
  precioCop: number;
}): string {
  return `Hola CRUDA, estoy interesado en adquirir/cotizar esta pieza del Estudio 3D:
• Modelo: ${params.titulo} (${params.codigo})
• Acabado: ${params.acabadoNombre} (${params.colorHex})
• Escala: ${formatearEtiquetaTalla(params.escala)} (${params.dimensiones})
• Precio estimado: $${formatearPrecioCop(params.precioCop)} COP
¿Podrían confirmarme disponibilidad y tiempo de entrega?`;
}

export function crearMensajeCarritoWhatsapp(params: {
  items: ItemCarrito[];
  subtotal: number;
  costoEnvio: number;
  total: number;
  etiquetaZona: string;
  cliente: FormularioCliente;
}): string {
  const listaItems = params.items
    .map(
      (i) =>
        `• ${i.name} (${formatearEtiquetaTalla(i.size)}, Acabado ${i.finish}) × ${i.quantity} = $${formatearPrecioCop(i.unitPrice * i.quantity)} COP`
    )
    .join('\n');

  return `Hola CRUDA, deseo procesar el siguiente pedido desde la web:

${listaItems}

• Subtotal: $${formatearPrecioCop(params.subtotal)} COP
• Envío (${params.etiquetaZona}): $${formatearPrecioCop(params.costoEnvio)} COP
• Total: $${formatearPrecioCop(params.total)} COP

Datos de entrega:
Nombre: ${params.cliente.fullName || 'Por definir'}
Celular: ${params.cliente.phone || 'Por definir'}
Ciudad: ${params.cliente.city || 'Bogotá'}
Dirección: ${params.cliente.address || 'Por definir'}

¿Cómo procedemos con el pago?`;
}

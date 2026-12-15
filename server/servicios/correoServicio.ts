import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer, { type Transporter } from 'nodemailer';
import {
  COLECCION_PERMANENTE,
  formatearEtiquetaTalla,
  generarSlugProducto,
  resolverIdAcabado,
} from '../../compartido/catalogo.js';
import { ETIQUETAS_ESTADO_PEDIDO, type EstadoPedido } from '../../compartido/constantes.js';
import {
  CORREO_OFICIAL,
  DIRECTORIO_UPLOADS,
  DIRECTORIO_UPLOADS_ESTATICO,
  ES_PRODUCCION,
  URL_PUBLICA_SITIO,
} from '../configuracion/entorno.js';
import { leerMateras } from '../datos/almacenJson.js';
import { obtenerMensajeError } from '../middlewares/manejoErrores.js';
import {
  envolverPlantillaCruda,
  escaparHtml,
  formatearCop,
  formatearMarkdownEnLinea,
  markdownSimpleAHtml,
} from './plantillasCorreo.js';

const CLAVE_APLICACION_GMAIL = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');

export const DESTINATARIOS_INFORMES_DEFECTO = (
  process.env.CRUDA_REPORT_RECIPIENTS || 'yeisonysn@gmail.com,jesusestenu@gmail.com'
)
  .split(',')
  .map((correo) => correo.trim())
  .filter(Boolean);

const DESTINATARIOS_PERMITIDOS_SET = new Set(
  [CORREO_OFICIAL, ...DESTINATARIOS_INFORMES_DEFECTO]
    .map((correo) => correo.trim().toLowerCase())
    .filter(Boolean)
);

function filtrarDestinatariosPermitidos(lista: string[]): string[] {
  return lista
    .map((correo) => correo.trim())
    .filter((correo) => Boolean(correo) && DESTINATARIOS_PERMITIDOS_SET.has(correo.toLowerCase()));
}

export const estaCorreoConfigurado = (): boolean => Boolean(CORREO_OFICIAL && CLAVE_APLICACION_GMAIL);

let transportadorCacheado: Transporter | null = null;

function obtenerTransportador(): Transporter | null {
  if (!estaCorreoConfigurado()) return null;
  if (!transportadorCacheado) {
    transportadorCacheado = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: CORREO_OFICIAL,
        pass: CLAVE_APLICACION_GMAIL,
      },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
  }
  return transportadorCacheado;
}

async function ejecutarEnviosMultiples(
  tareas: Promise<unknown>[],
  contextoLog: string
): Promise<{ sent: boolean; reason?: string }> {
  const resultados = await Promise.allSettled(tareas);
  const exitosos = resultados.filter((r) => r.status === 'fulfilled').length;
  const fallidos = resultados.filter((r): r is PromiseRejectedResult => r.status === 'rejected');

  if (fallidos.length > 0) {
    const detalle = fallidos.map((f) => obtenerMensajeError(f.reason, 'Error SMTP')).join(' | ');
    console.error(`[CRUDA Correo] Fallo en ${contextoLog}:`, detalle);
    if (exitosos === 0) {
      return { sent: false, reason: detalle };
    }
  }

  return { sent: exitosos > 0 };
}

export interface DatosCorreoContacto {
  id: string;
  name: string;
  email: string;
  phone: string;
  projectType: string;
  city: string;
  message: string;
  createdAt: string;
}

export interface ItemCorreoPedido {
  productId?: string;
  sku?: string;
  name: string;
  size: string;
  finish: string;
  colorHex?: string;
  imageUrl?: string;
  slug?: string;
  quantity: number;
  unitPrice: number;
  lineTotal?: number;
}

export interface DatosCorreoPedido {
  orderNumber: string;
  status: string;
  subtotal: number;
  shippingCost: number;
  total: number;
  shippingMethod: string;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    city: string;
    address: string;
    addressReference?: string;
    lat?: number;
    lng?: number;
    notes?: string;
  };
  items: ItemCorreoPedido[];
}

export interface DatosCorreoInformeIa {
  title: string;
  markdownBody: string;
  summary?: string;
  agentName?: string;
  category?: string;
  recipients?: string[];
}

export async function enviarCorreosContacto(
  entrada: DatosCorreoContacto
): Promise<{ sent: boolean; reason?: string }> {
  const transportador = obtenerTransportador();
  if (!transportador) {
    return { sent: false, reason: 'GMAIL_APP_PASSWORD no configurada' };
  }

  const digitos = entrada.phone.replace(/\D/g, '');
  const telWa = digitos.startsWith('57') ? digitos : digitos ? `57${digitos}` : '';
  const enlaceWa = telWa
    ? `https://wa.me/${telWa}?text=${encodeURIComponent(`Hola ${entrada.name}, te escribimos desde CRUDA respecto a tu consulta.`)}`
    : '';

  const htmlAdmin = envolverPlantillaCruda(
    `Nueva consulta de ${entrada.name}`,
    'Nuevo Lead · Formulario Web',
    `
      <p style="font-size:14px;line-height:1.6;margin:0 0 16px 0;color:#5C5C57;">
        Se recibió un nuevo mensaje desde la página web de CRUDA.
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
        <tr><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;color:#8C8C87;width:130px;">Nombre</td><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;font-weight:600;">${escaparHtml(entrada.name)}</td></tr>
        <tr><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;color:#8C8C87;">WhatsApp / Tel</td><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;">${escaparHtml(entrada.phone || 'No indicado')}</td></tr>
        <tr><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;color:#8C8C87;">Correo</td><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;">${escaparHtml(entrada.email || 'No indicado')}</td></tr>
        <tr><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;color:#8C8C87;">Ciudad</td><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;">${escaparHtml(entrada.city)}</td></tr>
        <tr><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;color:#8C8C87;">Proyecto</td><td style="padding:8px 0;border-bottom:1px solid #EAE5DC;">${escaparHtml(entrada.projectType)}</td></tr>
      </table>
      <div style="background-color:#FAF8F5;border-left:3px solid #B6A17E;padding:14px 16px;font-size:13px;line-height:1.6;margin-bottom:20px;white-space:pre-wrap;">${escaparHtml(entrada.message)}</div>
      ${enlaceWa
      ? `<a href="${enlaceWa}" style="display:inline-block;padding:12px 20px;background-color:#25D366;color:#111313;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">Responder por WhatsApp</a>`
      : ''
    }
    `,
    CORREO_OFICIAL
  );

  const tareas: Promise<unknown>[] = [
    transportador.sendMail({
      from: `"CRUDA Web" <${CORREO_OFICIAL}>`,
      to: CORREO_OFICIAL,
      cc: DESTINATARIOS_INFORMES_DEFECTO,
      replyTo: entrada.email || undefined,
      subject: `[CRUDA Lead] Nueva consulta de ${entrada.name}`,
      html: htmlAdmin,
    }),
  ];

  // Seguridad CRUDA-005: no enviar auto-respuestas con texto libre del usuario hacia correos arbitrarios.
  return ejecutarEnviosMultiples(tareas, 'enviarCorreosContacto');
}

interface AdjuntoInlineCorreo {
  filename: string;
  path: string;
  cid: string;
  contentDisposition: 'inline';
}

const __filenameCorreo = fileURLToPath(import.meta.url);
const __dirnameCorreo = path.dirname(__filenameCorreo);
const DIRECTORIO_PUBLICO_CORREO = path.resolve(__dirnameCorreo, '../../public');
const EXTENSIONES_IMAGEN_CORREO = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif']);

function resolverArchivoImagenConfinado(rutaBase: string, rutaRelativa: string): string | null {
  if (!rutaRelativa || rutaRelativa.includes('..') || rutaRelativa.includes('\\') || rutaRelativa.includes('\0')) {
    return null;
  }
  const ext = path.extname(rutaRelativa).toLowerCase();
  if (!EXTENSIONES_IMAGEN_CORREO.has(ext)) {
    return null;
  }

  try {
    const baseReal = fs.realpathSync(rutaBase);
    const candidato = path.resolve(baseReal, rutaRelativa);
    if (!candidato.startsWith(`${baseReal}${path.sep}`)) {
      return null;
    }
    const archivoReal = fs.realpathSync(candidato);
    if (!archivoReal.startsWith(`${baseReal}${path.sep}`)) {
      return null;
    }
    if (!fs.statSync(archivoReal).isFile()) {
      return null;
    }
    return archivoReal;
  } catch {
    return null;
  }
}

function resolverImagenParaCorreo(
  imageUrl: string | undefined,
  indice: number,
  adjuntos: AdjuntoInlineCorreo[]
): string | null {
  const urlLimpia = (imageUrl || '').trim();
  if (!urlLimpia) return null;

  if (/^https?:\/\//i.test(urlLimpia)) {
    if (!/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(urlLimpia)) {
      return urlLimpia;
    }
    try {
      const parsed = new URL(urlLimpia);
      return resolverImagenParaCorreo(parsed.pathname, indice, adjuntos);
    } catch {
      return null;
    }
  }

  const rutaSinQuery = urlLimpia.split('?')[0].split('#')[0];
  if (rutaSinQuery.includes('..') || rutaSinQuery.includes('\\') || rutaSinQuery.includes('\0')) {
    return null;
  }

  let rutaConfinada: string | null = null;

  if (rutaSinQuery.startsWith('/uploads/')) {
    const relativo = path.basename(rutaSinQuery);
    rutaConfinada =
      resolverArchivoImagenConfinado(DIRECTORIO_UPLOADS, relativo) ||
      resolverArchivoImagenConfinado(DIRECTORIO_UPLOADS_ESTATICO, relativo);
  } else if (rutaSinQuery.startsWith('/')) {
    const relativoLimpio = rutaSinQuery.replace(/^\/+/, '');
    rutaConfinada = resolverArchivoImagenConfinado(DIRECTORIO_PUBLICO_CORREO, relativoLimpio);
  }

  if (rutaConfinada) {
    const cid = `cruda-item-${indice}@cruda`;
    adjuntos.push({
      filename: path.basename(rutaConfinada),
      path: rutaConfinada,
      cid,
      contentDisposition: 'inline',
    });
    return `cid:${cid}`;
  }

  if (
    ES_PRODUCCION &&
    rutaSinQuery.startsWith('/') &&
    EXTENSIONES_IMAGEN_CORREO.has(path.extname(rutaSinQuery).toLowerCase())
  ) {
    return `${URL_PUBLICA_SITIO}${rutaSinQuery}`;
  }

  return null;
}

function construirEnlaceMenuCompraCorreo(item: ItemCorreoPedido): string {
  let slug = (item.slug || '').trim();

  if (!slug) {
    const productId = (item.productId || '').trim();
    const skuUpper = (item.sku || '').trim().toUpperCase();
    const nombreLower = (item.name || '').trim().toLowerCase();

    try {
      const materas = leerMateras();
      const encontrada = materas.find((m) => {
        if (productId && m.id === productId) return true;
        const ref = (m.referencia || m.sku || '').trim().toUpperCase();
        if (ref && skuUpper && (skuUpper === ref || skuUpper.startsWith(`${ref}-`))) return true;
        return Boolean(nombreLower && (m.nombre || '').trim().toLowerCase() === nombreLower);
      });
      if (encontrada) {
        slug =
          encontrada.slug ||
          generarSlugProducto(encontrada.nombre, encontrada.id.slice(-4));
      }
    } catch {
      // Continuar con catálogo base si no hay JSON local
    }

    if (!slug) {
      const base = COLECCION_PERMANENTE.find((p) => {
        if (productId && p.id === productId) return true;
        const ref = p.reference.toUpperCase();
        if (skuUpper && (skuUpper === ref || skuUpper.startsWith(`${ref}-`))) return true;
        return Boolean(nombreLower && p.name.trim().toLowerCase() === nombreLower);
      });
      if (base) {
        slug = base.slug;
      }
    }

    if (!slug) {
      slug = productId || (item.name ? generarSlugProducto(item.name) : '');
    }
  }

  if (!slug) return URL_PUBLICA_SITIO;

  const params = new URLSearchParams();
  if (item.size?.trim()) {
    params.set('talla', item.size.trim());
  }
  const colorId =
    resolverIdAcabado(item.finish) ||
    (item.colorHex ? resolverIdAcabado(item.colorHex) : null);
  if (colorId) {
    params.set('color', colorId);
  }
  params.set('vista', 'compra');

  return `${URL_PUBLICA_SITIO}/producto/${encodeURIComponent(slug)}?${params.toString()}`;
}

export function construirTablaResumenPedido(pedido: DatosCorreoPedido): {
  html: string;
  attachments: AdjuntoInlineCorreo[];
} {
  const attachments: AdjuntoInlineCorreo[] = [];

  const filasItems = pedido.items
    .map((item, idx) => {
      const srcImagen = resolverImagenParaCorreo(item.imageUrl, idx, attachments);
      const colorMuestra = /^#[0-9a-f]{3,8}$/i.test(item.colorHex || '')
        ? String(item.colorHex)
        : '#B6A17E';
      const enlaceProducto = construirEnlaceMenuCompraCorreo(item);
      const enlaceSeguro = escaparHtml(enlaceProducto);

      const miniaturaHtml = srcImagen
        ? `<a href="${enlaceSeguro}" target="_blank" rel="noopener noreferrer" style="display:block;width:64px;height:64px;border:1px solid #EAE5DC;background-color:#FAF8F5;overflow:hidden;text-decoration:none;">
             <img src="${escaparHtml(srcImagen)}" alt="${escaparHtml(item.name)}" width="64" height="64" style="display:block;width:64px;height:64px;object-fit:cover;border:0;" />
           </a>`
        : `<div style="width:64px;height:64px;border:1px solid #EAE5DC;background-color:#FAF8F5;text-align:center;line-height:64px;">
             <span style="display:inline-block;width:24px;height:24px;vertical-align:middle;border-radius:50%;background-color:${escaparHtml(colorMuestra)};border:1px solid #D5CFC4;"></span>
           </div>`;

      return `
      <tr>
        <td style="padding:10px 12px 10px 0;border-bottom:1px solid #EAE5DC;width:64px;vertical-align:top;">
          ${miniaturaHtml}
        </td>
        <td style="padding:10px 8px 10px 0;border-bottom:1px solid #EAE5DC;vertical-align:top;">
          <a href="${enlaceSeguro}" target="_blank" rel="noopener noreferrer" style="color:#111313;text-decoration:none;font-weight:700;font-size:13px;">
            ${escaparHtml(item.name)}
          </a><br />
          <span style="font-size:11px;color:#5C5C57;display:inline-block;margin-top:2px;">
            ${escaparHtml(formatearEtiquetaTalla(item.size))} ·
            <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:${escaparHtml(colorMuestra)};vertical-align:middle;margin:0 3px;"></span>
            ${escaparHtml(item.finish)} × ${item.quantity}
          </span><br />
          <span style="font-size:11px;color:#8C8C87;font-family:monospace;">
            ${escaparHtml(formatearCop(item.unitPrice))} c/u
          </span><br />
          <a href="${enlaceSeguro}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:5px;font-size:11px;font-family:monospace;color:#8C7A5E;text-decoration:underline;">
            Ver menú de compra →
          </a>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #EAE5DC;text-align:right;font-family:monospace;font-weight:600;vertical-align:top;white-space:nowrap;">
          ${escaparHtml(formatearCop(item.lineTotal ?? item.unitPrice * item.quantity))}
        </td>
      </tr>`;
    })
    .join('');

  const html = `
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin:16px 0;">
      ${filasItems}
      <tr>
        <td colspan="2" style="padding:10px 0 6px 0;color:#5C5C57;">Envío (${escaparHtml(pedido.shippingMethod)})</td>
        <td style="padding:10px 0 6px 0;text-align:right;font-family:monospace;white-space:nowrap;">${escaparHtml(formatearCop(pedido.shippingCost))}</td>
      </tr>
      <tr>
        <td colspan="2" style="padding:10px 0;font-weight:700;font-size:15px;border-top:2px solid #111313;">Total (IVA incl.)</td>
        <td style="padding:10px 0;text-align:right;font-weight:700;font-size:15px;font-family:monospace;border-top:2px solid #111313;white-space:nowrap;">${escaparHtml(formatearCop(pedido.total))}</td>
      </tr>
    </table>`;

  return { html, attachments };
}

export async function enviarCorreosPedidoCreado(
  pedido: DatosCorreoPedido
): Promise<{ sent: boolean; reason?: string }> {
  const transportador = obtenerTransportador();
  if (!transportador) {
    return { sent: false, reason: 'GMAIL_APP_PASSWORD no configurada' };
  }

  const { html: tablaResumen, attachments } = construirTablaResumenPedido(pedido);
  const esPendientePago = pedido.status === 'PENDING_PAYMENT';

  const infoEstado = ETIQUETAS_ESTADO_PEDIDO[pedido.status as EstadoPedido] ?? {
    etiqueta: pedido.status,
    descripcion: '',
  };

  const htmlCliente = envolverPlantillaCruda(
    `Confirmación de pedido ${pedido.orderNumber}`,
    `Orden ${pedido.orderNumber} · ${infoEstado.etiqueta}`,
    `
      <p style="font-size:14px;line-height:1.6;margin:0 0 12px 0;color:#5C5C57;">
        Hola <strong>${escaparHtml(pedido.customer.fullName)}</strong>, ${escaparHtml(infoEstado.descripcion)}
      </p>
      ${tablaResumen}
      <div style="background-color:#FAF8F5;border:1px solid #EAE5DC;padding:12px 14px;font-size:12px;color:#5C5C57;">
        <strong>Dirección de entrega:</strong> ${escaparHtml(pedido.customer.address)}${pedido.customer.addressReference ? ` (${escaparHtml(pedido.customer.addressReference)})` : ''}, ${escaparHtml(pedido.customer.city)}
        ${pedido.customer.notes ? `<br /><strong>Observaciones:</strong> ${escaparHtml(pedido.customer.notes)}` : ''}
      </div>
    `,
    CORREO_OFICIAL
  );

  const avisoPendientePago = esPendientePago
    ? `<div style="background-color:#FEF3C7;border-left:4px solid #D97706;padding:12px 14px;font-size:13px;color:#92400E;margin-bottom:14px;">
         <strong>Orden pendiente de pago:</strong> NO iniciar fabricación hasta recibir confirmación de pago aprobado (Wompi).
       </div>`
    : '';

  const htmlAdmin = envolverPlantillaCruda(
    `Nuevo pedido ${pedido.orderNumber} (${formatearCop(pedido.total)})`,
    `Nueva Orden · ${infoEstado.etiqueta}`,
    `
      ${avisoPendientePago}
      <p style="font-size:13px;color:#5C5C57;margin:0 0 12px 0;">
        <strong>Cliente:</strong> ${escaparHtml(pedido.customer.fullName)}<br />
        <strong>WhatsApp:</strong> ${escaparHtml(pedido.customer.phone)}<br />
        <strong>Correo:</strong> ${escaparHtml(pedido.customer.email)}<br />
        <strong>Dirección:</strong> ${escaparHtml(pedido.customer.address)}${pedido.customer.addressReference ? ` (${escaparHtml(pedido.customer.addressReference)})` : ''}, ${escaparHtml(pedido.customer.city)}
        ${pedido.customer.notes ? `<br /><strong>Observaciones:</strong> ${escaparHtml(pedido.customer.notes)}` : ''}
        ${typeof pedido.customer.lat === 'number' && typeof pedido.customer.lng === 'number'
      ? `<br /><a href="https://www.google.com/maps/search/?api=1&query=${pedido.customer.lat},${pedido.customer.lng}" style="color:#8C7A5E;font-weight:700;">Ver punto exacto en Google Maps</a>`
      : ''
    }
      </p>
      ${tablaResumen}
    `,
    CORREO_OFICIAL
  );

  const asuntoAdmin = esPendientePago
    ? `[CRUDA Pedido · Pendiente Pago] ${pedido.orderNumber} · ${formatearCop(pedido.total)}`
    : `[CRUDA Pedido] ${pedido.orderNumber} · ${formatearCop(pedido.total)}`;

  const tareas: Promise<unknown>[] = [
    transportador.sendMail({
      from: `"CRUDA Pedidos" <${CORREO_OFICIAL}>`,
      to: CORREO_OFICIAL,
      cc: DESTINATARIOS_INFORMES_DEFECTO,
      replyTo: pedido.customer.email || undefined,
      subject: asuntoAdmin,
      html: htmlAdmin,
      attachments,
    }),
  ];

  if (pedido.customer.email && pedido.customer.email.includes('@')) {
    tareas.push(
      transportador.sendMail({
        from: `"CRUDA" <${CORREO_OFICIAL}>`,
        to: pedido.customer.email,
        subject: `Confirmación de pedido ${pedido.orderNumber} — CRUDA`,
        html: htmlCliente,
        attachments,
      })
    );
  }

  return ejecutarEnviosMultiples(tareas, 'enviarCorreosPedidoCreado');
}

/**
 * Notifica internamente al taller y socios cuando un pago pasa a APPROVED en Wompi.
 */
export async function enviarAlertaFabricacionPagada(
  pedido: DatosCorreoPedido,
  transactionId: string,
  paymentMethodType?: string
): Promise<{ sent: boolean; reason?: string }> {
  const transportador = obtenerTransportador();
  if (!transportador) {
    return { sent: false, reason: 'GMAIL_APP_PASSWORD no configurada' };
  }

  const { html: tablaResumen, attachments } = construirTablaResumenPedido(pedido);
  const metodoTexto = paymentMethodType ? ` (${escaparHtml(paymentMethodType)})` : '';

  const htmlTaller = envolverPlantillaCruda(
    `Orden lista para fabricar: ${pedido.orderNumber}`,
    'Pago Aprobado · Orden de Fabricación',
    `
      <div style="background-color:#ECFDF5;border-left:4px solid #16A34A;padding:12px 14px;font-size:13px;color:#166534;margin-bottom:14px;">
        <strong>Pago confirmado en Wompi:</strong> Transacción <code>${escaparHtml(transactionId)}</code>${metodoTexto}. El pedido pasa a programación de taller.
      </div>
      <p style="font-size:13px;color:#5C5C57;margin:0 0 12px 0;">
        <strong>Cliente:</strong> ${escaparHtml(pedido.customer.fullName)}<br />
        <strong>WhatsApp:</strong> ${escaparHtml(pedido.customer.phone)}<br />
        <strong>Correo:</strong> ${escaparHtml(pedido.customer.email)}<br />
        <strong>Dirección:</strong> ${escaparHtml(pedido.customer.address)}${pedido.customer.addressReference ? ` (${escaparHtml(pedido.customer.addressReference)})` : ''}, ${escaparHtml(pedido.customer.city)}
        ${pedido.customer.notes ? `<br /><strong>Observaciones:</strong> ${escaparHtml(pedido.customer.notes)}` : ''}
        ${typeof pedido.customer.lat === 'number' && typeof pedido.customer.lng === 'number'
      ? `<br /><a href="https://www.google.com/maps/search/?api=1&query=${pedido.customer.lat},${pedido.customer.lng}" style="color:#8C7A5E;font-weight:700;">Ver punto exacto en Google Maps</a>`
      : ''
    }
      </p>
      ${tablaResumen}
    `,
    CORREO_OFICIAL
  );

  try {
    await transportador.sendMail({
      from: `"CRUDA Taller" <${CORREO_OFICIAL}>`,
      to: CORREO_OFICIAL,
      cc: DESTINATARIOS_INFORMES_DEFECTO,
      replyTo: pedido.customer.email || undefined,
      subject: `[CRUDA FABRICAR · PAGO APROBADO] ${pedido.orderNumber} · ${formatearCop(pedido.total)}`,
      html: htmlTaller,
      attachments,
    });
    return { sent: true };
  } catch (err: unknown) {
    const mensaje = obtenerMensajeError(err, 'Error SMTP');
    console.error('[CRUDA Correo] Error en enviarAlertaFabricacionPagada:', mensaje);
    return { sent: false, reason: mensaje };
  }
}

export async function enviarCorreoEstadoPedido(
  pedido: DatosCorreoPedido,
  nota?: string
): Promise<{ sent: boolean; reason?: string }> {
  const transportador = obtenerTransportador();
  if (!transportador || !pedido.customer.email || !pedido.customer.email.includes('@')) {
    return { sent: false, reason: 'Mailer no configurado o cliente sin correo' };
  }

  const infoEstado = ETIQUETAS_ESTADO_PEDIDO[pedido.status as EstadoPedido] ?? {
    etiqueta: pedido.status,
    descripcion: 'Tu pedido ha sido actualizado.',
  };

  const { html: tablaResumen, attachments } = construirTablaResumenPedido(pedido);

  const html = envolverPlantillaCruda(
    `Tu pedido ${pedido.orderNumber}: ${infoEstado.etiqueta}`,
    'Actualización de Pedido',
    `
      <p style="font-size:14px;line-height:1.6;margin:0 0 14px 0;color:#5C5C57;">
        Hola <strong>${escaparHtml(pedido.customer.fullName)}</strong>, ${escaparHtml(infoEstado.descripcion)}
      </p>
      ${nota
      ? `<div style="background-color:#FAF8F5;border-left:3px solid #B6A17E;padding:12px 14px;font-size:13px;color:#191B1B;margin-bottom:16px;">${escaparHtml(nota)}</div>`
      : ''
    }
      ${tablaResumen}
      <p style="font-size:13px;color:#5C5C57;margin:0;">
        Puedes rastrear tu orden en cualquier momento en nuestra web con el código <strong>${escaparHtml(pedido.orderNumber)}</strong>.
      </p>
    `,
    CORREO_OFICIAL
  );

  try {
    await transportador.sendMail({
      from: `"CRUDA" <${CORREO_OFICIAL}>`,
      to: pedido.customer.email,
      subject: `Actualización pedido ${pedido.orderNumber}: ${infoEstado.etiqueta} — CRUDA`,
      html,
      attachments,
    });
    return { sent: true };
  } catch (err: unknown) {
    const mensaje = obtenerMensajeError(err, 'Error SMTP');
    console.error('[CRUDA Correo] Error en enviarCorreoEstadoPedido:', mensaje);
    return { sent: false, reason: mensaje };
  }
}

export async function enviarCorreoInformeIa(
  payload: DatosCorreoInformeIa
): Promise<{ sent: boolean; recipients: string[]; error?: string }> {
  const solicitados = payload.recipients && payload.recipients.length > 0 ? payload.recipients : null;
  const recipients = solicitados
    ? filtrarDestinatariosPermitidos(solicitados)
    : DESTINATARIOS_INFORMES_DEFECTO;

  if (solicitados && recipients.length === 0) {
    return {
      sent: false,
      recipients: [],
      error: 'Destinatarios no autorizados. Solo se permiten direcciones incluidas en CRUDA_REPORT_RECIPIENTS.',
    };
  }

  const transportador = obtenerTransportador();
  if (!transportador) {
    return { sent: false, recipients, error: 'Falta configurar GMAIL_APP_PASSWORD en variables de entorno.' };
  }

  const etiquetaAgente = payload.agentName || 'Agente IA CRUDA';
  const etiquetaCategoria = payload.category || 'Informe Estratégico IA';
  const fechaColombia = new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(new Date());

  const bloqueResumen = payload.summary
    ? `<div style="background-color:#FAF8F5;border-left:3px solid #B6A17E;padding:14px 16px;margin:0 0 20px 0;font-size:13.5px;line-height:1.6;color:#191B1B;">
         <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.12em;color:#8C7A5E;margin-bottom:6px;font-weight:700;">Resumen Ejecutivo</div>
         ${formatearMarkdownEnLinea(payload.summary)}
       </div>`
    : '';

  const cuerpoHtml = `
    <div style="font-size:11px;color:#8C8C87;margin-bottom:16px;font-family:monospace;">
      Generado por: <strong style="color:#111313;">${escaparHtml(etiquetaAgente)}</strong> · ${escaparHtml(fechaColombia)} (Colombia)
    </div>
    ${bloqueResumen}
    ${markdownSimpleAHtml(payload.markdownBody)}
  `;

  try {
    await transportador.sendMail({
      from: `"CRUDA IA · ${etiquetaAgente}" <${CORREO_OFICIAL}>`,
      to: recipients.join(', '),
      subject: `[CRUDA IA] ${payload.title}`,
      text: `${payload.title}\n\n${payload.summary ? `Resumen: ${payload.summary}\n\n` : ''}${payload.markdownBody}`,
      html: envolverPlantillaCruda(payload.title, etiquetaCategoria, cuerpoHtml, CORREO_OFICIAL),
    });
    return { sent: true, recipients };
  } catch (err: unknown) {
    const mensaje = obtenerMensajeError(err, 'Error enviando informe IA');
    console.error('[CRUDA Correo] Error en enviarCorreoInformeIa:', mensaje);
    return { sent: false, recipients, error: mensaje };
  }
}

export async function enviarCorreoPrueba(to?: string): Promise<{ sent: boolean; to: string; error?: string }> {
  const destino = (to || CORREO_OFICIAL).trim();
  if (!DESTINATARIOS_PERMITIDOS_SET.has(destino.toLowerCase())) {
    return {
      sent: false,
      to: destino,
      error: 'Destinatario no autorizado. Solo se permiten direcciones configuradas en la lista blanca del servidor.',
    };
  }

  const transportador = obtenerTransportador();
  if (!transportador) {
    return { sent: false, to: destino, error: 'Falta configurar GMAIL_APP_PASSWORD en variables de entorno.' };
  }

  try {
    await transportador.sendMail({
      from: `"CRUDA" <${CORREO_OFICIAL}>`,
      to: destino,
      subject: 'Conexión de correo CRUDA verificada',
      html: envolverPlantillaCruda(
        'Correo conectado correctamente',
        'Prueba de Conexión SMTP · Gmail',
        `<p style="font-size:14px;line-height:1.6;color:#5C5C57;">La cuenta <strong>${escaparHtml(CORREO_OFICIAL)}</strong> está conectada y lista para enviar alertas de leads, confirmaciones de pedidos y actualizaciones de estado desde la web de CRUDA.</p>`,
        CORREO_OFICIAL
      ),
    });
    return { sent: true, to: destino };
  } catch (err: unknown) {
    return { sent: false, to: destino, error: obtenerMensajeError(err, 'Error enviando correo de prueba') };
  }
}

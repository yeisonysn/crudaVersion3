import crypto from 'crypto';
import {
  URL_PUBLICA_SITIO,
  WOMPI_API_BASE,
  WOMPI_CONFIGURADO,
  WOMPI_ES_SANDBOX,
  WOMPI_EVENTS_SECRET,
  WOMPI_INTEGRITY_SECRET,
  WOMPI_PRIVATE_KEY,
  WOMPI_PUBLIC_KEY,
} from '../configuracion/entorno.js';
import { conBloqueoAlmacen, descontarStockDePedido, guardarPedidos, leerPedidos } from '../datos/almacenJson.js';
import { enviarAlertaFabricacionPagada, enviarCorreoEstadoPedido } from './correoServicio.js';
import type { PedidoRegistro } from '../tipos/modelos.js';

export interface ConfiguracionCheckoutWompi {
  publicKey: string;
  currency: 'COP';
  amountInCents: number;
  reference: string;
  integritySignature: string;
  sandbox: boolean;
  redirectUrl: string;
}

export interface TransaccionWompi {
  id: string;
  status: string;
  reference: string;
  amountInCents: number;
  currency: string;
  paymentMethodType: string;
  finalizedAt: string | null;
}

interface RespuestaApiWompi {
  data?: {
    id?: unknown;
    status?: unknown;
    reference?: unknown;
    amount_in_cents?: unknown;
    currency?: unknown;
    payment_method_type?: unknown;
    finalized_at?: unknown;
  };
  error?: {
    type?: string;
    reason?: string;
  };
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function leerRutaAnidada(objeto: Record<string, unknown>, ruta: string): string {
  let actual: unknown = objeto;
  for (const segmento of ruta.split('.')) {
    if (!esObjeto(actual)) return '';
    actual = actual[segmento];
  }
  if (actual === undefined || actual === null) return '';
  return String(actual);
}

/**
 * Calcula la firma SHA-256 de integridad requerida por Wompi Checkout:
 * SHA256(referencia + montoEnCentavos + moneda + secretoIntegridad)
 */
export function generarFirmaIntegridadWompi(
  referencia: string,
  montoEnCentavos: number,
  moneda = 'COP',
  secreto = WOMPI_INTEGRITY_SECRET
): string {
  const cadena = `${referencia}${montoEnCentavos}${moneda}${secreto}`;
  return crypto.createHash('sha256').update(cadena, 'utf8').digest('hex');
}

export function crearConfiguracionCheckoutWompi(
  pedido: PedidoRegistro,
  urlBaseSitio?: string
): ConfiguracionCheckoutWompi | null {
  if (!WOMPI_CONFIGURADO) return null;

  const amountInCents = Math.round(pedido.total * 100);
  const reference = pedido.paymentReference || pedido.orderNumber;
  const baseLimpia = (urlBaseSitio || URL_PUBLICA_SITIO).replace(/\/+$/, '');

  return {
    publicKey: WOMPI_PUBLIC_KEY,
    currency: 'COP',
    amountInCents,
    reference,
    integritySignature: generarFirmaIntegridadWompi(reference, amountInCents, 'COP'),
    sandbox: WOMPI_ES_SANDBOX,
    redirectUrl: `${baseLimpia}/?wompi_return=1`,
  };
}

/**
 * Valida criptográficamente el checksum SHA-256 de un evento webhook enviado por Wompi.
 */
const PROPIEDADES_OBLIGATORIAS_WOMPI = [
  'transaction.id',
  'transaction.status',
  'transaction.amount_in_cents',
];
const VENTANA_REPLAY_WOMPI_MS = 10 * 60 * 1000;

export function verificarFirmaEventoWompi(
  cuerpo: unknown,
  headerChecksum?: string,
  secreto = WOMPI_EVENTS_SECRET
): boolean {
  if (!secreto || !esObjeto(cuerpo)) return false;

  const signature = esObjeto(cuerpo.signature) ? cuerpo.signature : null;
  const data = esObjeto(cuerpo.data) ? cuerpo.data : null;
  if (!signature || !data || !Array.isArray(signature.properties)) return false;

  const props = signature.properties.filter((p): p is string => typeof p === 'string');
  if (props.length !== signature.properties.length) return false;
  if (!PROPIEDADES_OBLIGATORIAS_WOMPI.every((reqProp) => props.includes(reqProp))) {
    return false;
  }

  const checksumRecibido = String(headerChecksum || signature.checksum || '')
    .trim()
    .toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(checksumRecibido)) return false;

  const timestamp = cuerpo.timestamp;
  const tsNumero = Number(timestamp);
  if (timestamp === undefined || timestamp === null || !Number.isFinite(tsNumero) || tsNumero <= 0) {
    return false;
  }
  const tsMs = tsNumero < 1e12 ? tsNumero * 1000 : tsNumero;
  if (Math.abs(Date.now() - tsMs) > VENTANA_REPLAY_WOMPI_MS) {
    return false;
  }

  let cadena = '';
  for (const propiedad of props) {
    cadena += leerRutaAnidada(data, propiedad);
  }
  cadena += `${String(timestamp)}${secreto}`;

  const calculado = crypto.createHash('sha256').update(cadena, 'utf8').digest('hex').toLowerCase();
  const bufCalculado = Buffer.from(calculado, 'utf8');
  const bufRecibido = Buffer.from(checksumRecibido, 'utf8');

  if (bufCalculado.length !== bufRecibido.length) return false;
  return crypto.timingSafeEqual(bufCalculado, bufRecibido);
}

export async function consultarTransaccionWompi(idTransaccion: string): Promise<TransaccionWompi> {
  const idLimpio = idTransaccion.trim();
  if (!idLimpio) {
    throw new Error('ID de transacción Wompi requerido.');
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (WOMPI_PRIVATE_KEY) {
    headers.Authorization = `Bearer ${WOMPI_PRIVATE_KEY}`;
  }

  const respuesta = await fetch(
    `${WOMPI_API_BASE}/transactions/${encodeURIComponent(idLimpio)}`,
    {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(10000),
    }
  );

  const cuerpo = (await respuesta.json().catch(() => ({}))) as RespuestaApiWompi;
  if (!respuesta.ok || !cuerpo.data) {
    const detalle = cuerpo.error?.reason || `Wompi respondió HTTP ${respuesta.status}`;
    throw new Error(`No fue posible verificar la transacción en Wompi: ${detalle}`);
  }

  return {
    id: String(cuerpo.data.id || idLimpio),
    status: String(cuerpo.data.status || 'ERROR').toUpperCase(),
    reference: String(cuerpo.data.reference || ''),
    amountInCents: Number(cuerpo.data.amount_in_cents) || 0,
    currency: String(cuerpo.data.currency || 'COP').toUpperCase(),
    paymentMethodType: String(cuerpo.data.payment_method_type || ''),
    finalizedAt: cuerpo.data.finalized_at ? String(cuerpo.data.finalized_at) : null,
  };
}

export function extraerTransaccionDesdeEventoWompi(cuerpo: unknown): TransaccionWompi | null {
  if (!esObjeto(cuerpo) || cuerpo.event !== 'transaction.updated') return null;
  if (!esObjeto(cuerpo.data) || !esObjeto(cuerpo.data.transaction)) return null;

  const tx = cuerpo.data.transaction;
  const id = String(tx.id || '').trim();
  if (!id) return null;

  return {
    id,
    status: String(tx.status || 'ERROR').toUpperCase(),
    reference: String(tx.reference || ''),
    amountInCents: Number(tx.amount_in_cents) || 0,
    currency: String(tx.currency || 'COP').toUpperCase(),
    paymentMethodType: String(tx.payment_method_type || ''),
    finalizedAt: tx.finalized_at ? String(tx.finalized_at) : null,
  };
}

export async function aplicarEstadoWompiAPedido(
  transaccion: TransaccionWompi,
  origen: 'WOMPI_VERIFY_API' | 'WOMPI_WEBHOOK'
): Promise<{ pedido: PedidoRegistro | null; montoCoincide: boolean; actualizado: boolean }> {
  const resultado = await conBloqueoAlmacen(() => {
    const pedidos = leerPedidos();
    const indice = pedidos.findIndex(
      (p) =>
        p.paymentReference === transaccion.reference ||
        p.orderNumber === transaccion.reference
    );

    if (indice === -1) {
      return { pedido: null as PedidoRegistro | null, montoCoincide: false, actualizado: false, notificarPago: false };
    }

    const pedido = pedidos[indice];
    const montoEsperadoCentavos = Math.round(pedido.total * 100);
    const montoCoincide =
      transaccion.currency === 'COP' && transaccion.amountInCents === montoEsperadoCentavos;

    const ahoraIso = new Date().toISOString();
    pedido.wompiTransactionId = transaccion.id;
    pedido.wompiStatus = transaccion.status;
    if (transaccion.paymentMethodType) {
      pedido.paymentMethod = `WOMPI_${transaccion.paymentMethodType}`;
    }

    if (transaccion.status === 'APPROVED' && montoCoincide) {
      if (pedido.status === 'PENDING_PAYMENT') {
        descontarStockDePedido(pedido);
        pedido.history.push({
          fromStatus: 'PENDING_PAYMENT',
          toStatus: 'PAID',
          changedBy: origen,
          note: `Pago aprobado en Wompi (${transaccion.paymentMethodType || 'Checkout'}, Tx ${transaccion.id}).`,
          timestamp: ahoraIso,
        });
        pedido.status = 'PAID';
        pedido.updatedAt = ahoraIso;
        guardarPedidos(pedidos);
        return { pedido, montoCoincide: true, actualizado: true, notificarPago: true };
      }

      pedido.updatedAt = ahoraIso;
      guardarPedidos(pedidos);
      return { pedido, montoCoincide: true, actualizado: false, notificarPago: false };
    }

    return { pedido, montoCoincide, actualizado: false, notificarPago: false, manejarRechazo: true };
  });

  if (!resultado.pedido) {
    return { pedido: null, montoCoincide: false, actualizado: false };
  }

  if (resultado.notificarPago) {
    await Promise.allSettled([
      enviarCorreoEstadoPedido(
        resultado.pedido,
        `Confirmamos tu pago en Wompi (Tx ${transaccion.id}). Tu pieza entra a programación de taller.`
      ),
      enviarAlertaFabricacionPagada(resultado.pedido, transaccion.id, transaccion.paymentMethodType),
    ]);
    return { pedido: resultado.pedido, montoCoincide: true, actualizado: true };
  }

  if (!resultado.manejarRechazo) {
    return { pedido: resultado.pedido, montoCoincide: resultado.montoCoincide, actualizado: false };
  }

  const pedidos = leerPedidos();
  const pedido = pedidos.find((p) => p.id === resultado.pedido?.id) || resultado.pedido;
  const ahoraIso = new Date().toISOString();
  const montoCoincide = resultado.montoCoincide;

  if (['DECLINED', 'ERROR', 'VOIDED'].includes(transaccion.status)) {
    const yaRegistrado = pedido.history.some((h) => h.note.includes(transaccion.id));
    if (!yaRegistrado) {
      pedido.history.push({
        fromStatus: pedido.status,
        toStatus: pedido.status,
        changedBy: origen,
        note: `Intento de pago Wompi en estado ${transaccion.status} (Tx ${transaccion.id}).`,
        timestamp: ahoraIso,
      });
    }
    pedido.updatedAt = ahoraIso;
    guardarPedidos(pedidos);
    return { pedido, montoCoincide, actualizado: true };
  }

  pedido.updatedAt = ahoraIso;
  guardarPedidos(pedidos);
  return { pedido, montoCoincide, actualizado: false };
}

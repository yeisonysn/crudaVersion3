import { Router } from 'express';
import {
  WOMPI_API_BASE,
  WOMPI_CONFIGURADO,
  WOMPI_ENTORNO_DESAJUSTADO,
  WOMPI_ES_SANDBOX,
  WOMPI_EVENTS_SECRET,
  WOMPI_INTEGRITY_SECRET,
  WOMPI_PUBLIC_KEY,
  WOMPI_PUBLIC_KEY_VALIDA,
} from '../configuracion/entorno.js';
import { verificarToken } from '../middlewares/autenticacion.js';
import { crearLimitadorPeticiones } from '../middlewares/limitePeticiones.js';
import { obtenerMensajeError } from '../middlewares/manejoErrores.js';
import { extraerIpCliente, registrarEventoSeguridad } from '../utilidades/seguridadLog.js';
import {
  aplicarEstadoWompiAPedido,
  consultarTransaccionWompi,
  extraerTransaccionDesdeEventoWompi,
  verificarFirmaEventoWompi,
} from '../servicios/wompiServicio.js';

export const wompiRutas = Router();

const limitadorVerificacionWompi = crearLimitadorPeticiones({
  ventanaMs: 10 * 60 * 1000,
  maximo: 60,
  mensaje: 'Demasiadas consultas de verificación de pago. Intenta nuevamente en unos minutos.',
});

function clasificarPrefijoPublicKey(valor: string): 'pub_prod_' | 'pub_test_' | 'pub_other' | 'invalid' {
  if (valor.startsWith('pub_prod_')) return 'pub_prod_';
  if (valor.startsWith('pub_test_')) return 'pub_test_';
  if (valor.startsWith('pub_')) return 'pub_other';
  return 'invalid';
}

function clasificarPrefijoIntegridad(valor: string): 'prod_integrity_' | 'test_integrity_' | 'other' | 'missing' {
  if (!valor) return 'missing';
  if (valor.startsWith('prod_integrity_')) return 'prod_integrity_';
  if (valor.startsWith('test_integrity_')) return 'test_integrity_';
  return 'other';
}

async function consultarDiagnosticoWompi(ruta: string): Promise<{
  status: number;
  data: Record<string, unknown> | null;
  error: string | null;
}> {
  try {
    const respuesta = await fetch(`${WOMPI_API_BASE}${ruta}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    const cuerpo = (await respuesta.json().catch(() => null)) as {
      data?: Record<string, unknown>;
      error?: { type?: string; reason?: string; messages?: unknown };
    } | null;
    const detalleError = cuerpo?.error
      ? [cuerpo.error.type, cuerpo.error.reason].filter(Boolean).join(': ') || JSON.stringify(cuerpo.error)
      : respuesta.ok
        ? null
        : `HTTP ${respuesta.status}`;
    return {
      status: respuesta.status,
      data: cuerpo?.data ?? null,
      error: detalleError,
    };
  } catch (err: unknown) {
    return {
      status: 0,
      data: null,
      error: obtenerMensajeError(err, 'Error de red consultando Wompi'),
    };
  }
}

wompiRutas.get('/payments/wompi/status', async (req, res) => {
  const base = {
    configured: WOMPI_CONFIGURADO,
    sandbox: WOMPI_ES_SANDBOX,
    eventsConfigured: Boolean(WOMPI_EVENTS_SECRET),
    keyValid: WOMPI_PUBLIC_KEY_VALIDA,
    envMismatch: WOMPI_ENTORNO_DESAJUSTADO,
  };

  if (req.query.probe !== '1' || !WOMPI_PUBLIC_KEY) {
    res.json(base);
    return;
  }

  verificarToken(req, res, async () => {
    const keyEncoded = encodeURIComponent(WOMPI_PUBLIC_KEY);
    const [featureFlag, merchant] = await Promise.all([
      consultarDiagnosticoWompi(`/feature_flags/${keyEncoded}?feature=complete_api_access`),
      consultarDiagnosticoWompi(`/merchants/${keyEncoded}`),
    ]);

    res.json({
      ...base,
      probe: {
        publicKeyPrefix: clasificarPrefijoPublicKey(WOMPI_PUBLIC_KEY),
        publicKeyLength: WOMPI_PUBLIC_KEY.length,
        integrityPrefix: clasificarPrefijoIntegridad(WOMPI_INTEGRITY_SECRET),
        featureFlagStatus: featureFlag.status,
        featureFlagActive: typeof featureFlag.data?.active === 'boolean' ? featureFlag.data.active : null,
        featureFlagError: featureFlag.error,
        merchantStatus: merchant.status,
        merchantActive: typeof merchant.data?.active === 'boolean' ? merchant.data.active : null,
        merchantError: merchant.error,
      },
    });
  });
});

wompiRutas.post('/payments/wompi/verify', limitadorVerificacionWompi, async (req, res) => {
  const { transactionId } = (req.body || {}) as { transactionId?: unknown };
  if (typeof transactionId !== 'string' || !transactionId.trim()) {
    res.status(400).json({ error: 'Debes indicar el transactionId de Wompi.' });
    return;
  }

  try {
    const transaccion = await consultarTransaccionWompi(transactionId);
    const { pedido, montoCoincide } = await aplicarEstadoWompiAPedido(
      transaccion,
      'WOMPI_VERIFY_API'
    );

    res.json({
      verified: true,
      amountMatches: montoCoincide,
      transaction: transaccion,
      order: pedido
        ? {
            id: pedido.id,
            orderNumber: pedido.orderNumber,
            status: pedido.status,
            total: pedido.total,
            paymentReference: pedido.paymentReference,
            wompiTransactionId: pedido.wompiTransactionId,
            wompiStatus: pedido.wompiStatus,
          }
        : null,
    });
  } catch (err: unknown) {
    res.status(502).json({
      error: obtenerMensajeError(err, 'No fue posible validar la transacción con Wompi.'),
    });
  }
});

wompiRutas.post('/webhooks/wompi', async (req, res) => {
  if (!WOMPI_EVENTS_SECRET) {
    res.status(503).json({ error: 'WOMPI_EVENTS_SECRET no configurado en el servidor.' });
    return;
  }

  const headerChecksum = req.headers['x-event-checksum'];
  const checksumTexto = Array.isArray(headerChecksum) ? headerChecksum[0] : headerChecksum;

  if (!verificarFirmaEventoWompi(req.body, checksumTexto)) {
    registrarEventoSeguridad({
      evento: 'WOMPI_WEBHOOK_INVALID_SIGNATURE',
      severidad: 'WARN',
      ip: extraerIpCliente(req),
      ruta: req.originalUrl,
    });
    res.status(401).json({ error: 'Firma checksum de evento Wompi inválida.' });
    return;
  }

  const transaccion = extraerTransaccionDesdeEventoWompi(req.body);
  if (transaccion) {
    let transaccionVerificada = transaccion;
    if (WOMPI_PUBLIC_KEY) {
      try {
        transaccionVerificada = await consultarTransaccionWompi(transaccion.id);
      } catch {
        res.status(503).json({
          received: false,
          error: 'No fue posible confirmar la transacción directamente con Wompi; reintentar.',
        });
        return;
      }
    }

    const resultado = await aplicarEstadoWompiAPedido(transaccionVerificada, 'WOMPI_WEBHOOK');
    if (!resultado.pedido) {
      res.status(503).json({
        received: false,
        error: 'Pedido aún no sincronizado en esta instancia; reintentar webhook.',
      });
      return;
    }
  }

  res.status(200).json({ received: true });
});

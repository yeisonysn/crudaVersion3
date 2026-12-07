import { Router } from 'express';
import {
  WOMPI_CONFIGURADO,
  WOMPI_ENTORNO_DESAJUSTADO,
  WOMPI_ES_SANDBOX,
  WOMPI_EVENTS_SECRET,
  WOMPI_PUBLIC_KEY_VALIDA,
} from '../configuracion/entorno.js';
import { crearLimitadorPeticiones } from '../middlewares/limitePeticiones.js';
import { obtenerMensajeError } from '../middlewares/manejoErrores.js';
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

wompiRutas.get('/payments/wompi/status', (_req, res) => {
  res.json({
    configured: WOMPI_CONFIGURADO,
    sandbox: WOMPI_ES_SANDBOX,
    eventsConfigured: Boolean(WOMPI_EVENTS_SECRET),
    keyValid: WOMPI_PUBLIC_KEY_VALIDA,
    envMismatch: WOMPI_ENTORNO_DESAJUSTADO,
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
    res.status(401).json({ error: 'Firma checksum de evento Wompi inválida.' });
    return;
  }

  const transaccion = extraerTransaccionDesdeEventoWompi(req.body);
  if (transaccion) {
    await aplicarEstadoWompiAPedido(transaccion, 'WOMPI_WEBHOOK');
  }

  res.status(200).json({ received: true });
});

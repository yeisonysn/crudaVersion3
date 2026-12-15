import crypto from 'crypto';
import type express from 'express';
import { Router } from 'express';
import { SECRETO_WEBHOOK_N8N } from '../configuracion/entorno.js';
import { verificarToken } from '../middlewares/autenticacion.js';
import { crearLimitadorPeticiones } from '../middlewares/limitePeticiones.js';
import {
  enviarCorreoInformeIa,
  enviarCorreoPrueba,
  estaCorreoConfigurado,
} from '../servicios/correoServicio.js';

export const correoRutas = Router();

const limitadorCorreo = crearLimitadorPeticiones({
  ventanaMs: 15 * 60 * 1000,
  maximo: 10,
  mensaje: 'Demasiados envíos de correo en poco tiempo. Espera unos minutos.',
});

function verificarTokenOSecretoN8n(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const headerSecreto = req.headers['x-cruda-secret'];
  const secretoRecibido = (Array.isArray(headerSecreto) ? headerSecreto[0] : headerSecreto || '').trim();

  if (secretoRecibido && SECRETO_WEBHOOK_N8N.length >= 16) {
    const hashA = crypto.createHash('sha256').update(secretoRecibido, 'utf8').digest();
    const hashB = crypto.createHash('sha256').update(SECRETO_WEBHOOK_N8N, 'utf8').digest();
    if (crypto.timingSafeEqual(hashA, hashB)) {
      next();
      return;
    }
    res.status(401).json({ error: 'Secreto X-CRUDA-Secret inválido.' });
    return;
  }

  verificarToken(req, res, next);
}

correoRutas.post('/admin/email/test', verificarToken, limitadorCorreo, async (req, res) => {
  const { to } = (req.body || {}) as { to?: string };
  const resultado = await enviarCorreoPrueba(to);
  if (!resultado.sent) {
    res.status(503).json({
      ok: false,
      configured: estaCorreoConfigurado(),
      error: resultado.error,
    });
    return;
  }

  res.json({ ok: true, to: resultado.to, mensaje: `Correo de prueba enviado a ${resultado.to}.` });
});

correoRutas.post('/ai-reports/send', verificarTokenOSecretoN8n, limitadorCorreo, async (req, res) => {
  const { title, markdownBody, summary, agentName, category, recipients } = (req.body || {}) as {
    title?: string;
    markdownBody?: string;
    summary?: string;
    agentName?: string;
    category?: string;
    recipients?: string[];
  };

  if (!title?.trim() || !markdownBody?.trim()) {
    res.status(400).json({ error: 'Los campos title y markdownBody son obligatorios.' });
    return;
  }

  const resultado = await enviarCorreoInformeIa({
    title: title.trim(),
    markdownBody: markdownBody.trim(),
    summary: summary?.trim(),
    agentName: agentName?.trim(),
    category: category?.trim(),
    recipients: Array.isArray(recipients) ? recipients : undefined,
  });

  if (!resultado.sent) {
    res.status(503).json({ ok: false, recipients: resultado.recipients, error: resultado.error });
    return;
  }

  res.json({
    ok: true,
    recipients: resultado.recipients,
    mensaje: `Informe "${title.trim()}" enviado a ${resultado.recipients.join(', ')}.`,
  });
});

import { Router } from 'express';
import { SECRETO_WEBHOOK_N8N, URL_WEBHOOK_CHAT_N8N } from '../configuracion/entorno.js';
import { crearLimitadorPeticiones } from '../middlewares/limitePeticiones.js';
import { obtenerMensajeError } from '../middlewares/manejoErrores.js';

export const chatIaRutas = Router();

const limitadorChat = crearLimitadorPeticiones({
  ventanaMs: 60 * 1000,
  maximo: 20,
  mensaje: 'Estás enviando mensajes muy rápido. Espera unos segundos para continuar.',
});

function extraerRespuestaN8n(datos: unknown): string {
  if (typeof datos === 'string' && datos.trim()) return datos;
  if (Array.isArray(datos) && datos.length > 0) {
    const primero = datos[0] as Record<string, unknown>;
    if (typeof primero?.output === 'string') return primero.output;
    if (typeof primero?.text === 'string') return primero.text;
  }
  if (datos && typeof datos === 'object') {
    const obj = datos as Record<string, unknown>;
    if (typeof obj.output === 'string') return obj.output;
    if (typeof obj.text === 'string') return obj.text;
  }
  return 'Sin respuesta del agente.';
}

chatIaRutas.post('/ai-chat', limitadorChat, async (req, res) => {
  const { chatInput, sessionId, socialRef } = (req.body || {}) as {
    chatInput?: string;
    sessionId?: string;
    socialRef?: { ref?: string; utmSource?: string; utmContent?: string };
  };
  if (!chatInput || !String(chatInput).trim()) {
    res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
    return;
  }

  if (!URL_WEBHOOK_CHAT_N8N) {
    res.status(503).json({
      error: 'El asesor IA no está conectado en este momento. Escríbenos por WhatsApp para atención inmediata.',
    });
    return;
  }

  const sesionLimpia = String(sessionId || `cruda-web-${Date.now()}`).trim();

  try {
    const controller = new AbortController();
    const temporizador = setTimeout(() => controller.abort(), 25000);

    const headersN8n: Record<string, string> = { 'Content-Type': 'application/json' };
    if (SECRETO_WEBHOOK_N8N) {
      headersN8n['X-CRUDA-Secret'] = SECRETO_WEBHOOK_N8N;
    }

    const respuestaN8n = await fetch(URL_WEBHOOK_CHAT_N8N, {
      method: 'POST',
      headers: headersN8n,
      body: JSON.stringify({
        action: 'sendMessage',
        sessionId: sesionLimpia,
        chatInput: String(chatInput).trim(),
        ...(socialRef ? { metadata: socialRef } : {}),
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(temporizador));

    const textoCrudo = await respuestaN8n.text();
    let parseado: unknown = {};
    try {
      parseado = JSON.parse(textoCrudo);
    } catch {
      parseado = { output: textoCrudo };
    }

    if (!respuestaN8n.ok) {
      const obj = (parseado && typeof parseado === 'object' ? parseado : {}) as Record<string, unknown>;
      res.status(respuestaN8n.status).json({
        error:
          (typeof obj.message === 'string' && obj.message) ||
          (typeof obj.error === 'string' && obj.error) ||
          'El servicio del asesor IA devolvió un error temporal.',
      });
      return;
    }

    res.json({
      reply: extraerRespuestaN8n(parseado),
      sessionId: sesionLimpia,
    });
  } catch (err: unknown) {
    console.error('[CRUDA Puente Chat IA]', obtenerMensajeError(err, 'Error de red con n8n'));
    res.status(502).json({
      error: 'No fue posible conectar con el asesor IA en este momento. Puedes escribirnos por WhatsApp.',
    });
  }
});

import crypto from 'crypto';
import { Router } from 'express';
import { TELEFONO_WHATSAPP } from '../../compartido/constantes.js';
import { ES_VERCEL, URL_PUBLICA_SITIO } from '../configuracion/entorno.js';
import { extraerIpCliente, registrarEventoSeguridad } from '../utilidades/seguridadLog.js';

export const metaWebhookRutas = Router();

const META_VERIFY_TOKEN = (process.env.META_VERIFY_TOKEN || '').trim();
const META_IG_ACCOUNT_ID = (process.env.META_IG_ACCOUNT_ID || '17841459512392220').trim();
const META_FB_PAGE_ID = (process.env.META_FB_PAGE_ID || '1478627868667191').trim();
const META_GRAPH_BASE = 'https://graph.facebook.com/v21.0';

function resolverUrlWebhookMetaN8n(): string {
  const explicita = (process.env.N8N_META_WEBHOOK_URL || '').trim();
  if (explicita) return explicita;
  return ES_VERCEL ? '' : 'http://127.0.0.1:5678/webhook/cruda-marketing-instagram';
}

function verificarFirmaMeta(rawBody: string | Buffer | undefined, sigHeader: string): boolean {
  const appSecret = (process.env.META_APP_SECRET || '').trim();
  if (!appSecret) return false;
  if (!sigHeader.startsWith('sha256=') || !rawBody) return false;

  const esperado = `sha256=${crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
  const bufA = Buffer.from(sigHeader, 'utf8');
  const bufB = Buffer.from(esperado, 'utf8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

metaWebhookRutas.get('/meta/webhook', (req, res) => {
  if (!META_VERIFY_TOKEN) {
    res.status(503).type('text/plain').send('META_VERIFY_TOKEN no configurado en el servidor');
    return;
  }

  const mode = String(req.query['hub.mode'] || '');
  const token = String(req.query['hub.verify_token'] || '');
  const challenge = String(req.query['hub.challenge'] || '');

  if (mode === 'subscribe' && token === META_VERIFY_TOKEN) {
    res.status(200).type('text/plain').send(challenge);
    return;
  }

  res.status(403).type('text/plain').send('Token de verificación inválido');
});

metaWebhookRutas.post('/meta/webhook', async (req, res) => {
  const appSecret = (process.env.META_APP_SECRET || '').trim();
  if (!appSecret) {
    res.status(503).json({ ok: false, error: 'META_APP_SECRET no configurado en el servidor.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const rawBody = (req as unknown as { rawBody?: Buffer }).rawBody;
  const sigHeader = String(req.headers['x-hub-signature-256'] || '').trim();

  if (!rawBody || !verificarFirmaMeta(rawBody, sigHeader)) {
    registrarEventoSeguridad({
      evento: 'META_WEBHOOK_INVALID_SIGNATURE',
      severidad: 'WARN',
      ip: extraerIpCliente(req),
      ruta: req.originalUrl,
    });
    res.status(403).json({ ok: false, error: 'Firma X-Hub-Signature-256 inválida o ausente.' });
    return;
  }

  const entries = Array.isArray(body.entry) ? (body.entry as Array<Record<string, unknown>>) : [];
  const primerEntry = entries[0] || {};
  const messaging = Array.isArray(primerEntry.messaging)
    ? (primerEntry.messaging as Array<Record<string, unknown>>)
    : [];
  const changes = Array.isArray(primerEntry.changes)
    ? (primerEntry.changes as Array<Record<string, unknown>>)
    : [];

  let plataforma: 'instagram' | 'facebook' =
    body.object === 'page' || body.plataforma === 'facebook' ? 'facebook' : 'instagram';
  let origenEvento: 'meta_dm' | 'meta_comment' | 'prueba_manual' = 'prueba_manual';
  let usuarioId = '';
  let handle = '';
  let nombreVisible = '';
  let contentId = plataforma === 'facebook' ? 'fb_dm_organico' : 'ig_dm_organico';
  let commentId = '';
  let texto = '';
  let esEcho = false;

  // 1. DM oficial Instagram / Facebook Messenger
  if (messaging[0]) {
    const ev = messaging[0];
    const sender = (ev.sender || {}) as Record<string, unknown>;
    const message = (ev.message || {}) as Record<string, unknown>;
    origenEvento = 'meta_dm';
    usuarioId = String(sender.id || '');
    esEcho =
      Boolean(message.is_echo) ||
      usuarioId === META_IG_ACCOUNT_ID ||
      usuarioId === META_FB_PAGE_ID;
    texto = String(message.text || '').trim();
    contentId = plataforma === 'facebook' ? 'fb_messenger_directo' : 'ig_dm_directo';
  }
  // 2. Comentario en Instagram
  else if (changes[0]?.field === 'comments') {
    const val = (changes[0].value || {}) as Record<string, unknown>;
    const from = (val.from || {}) as Record<string, unknown>;
    const media = (val.media || {}) as Record<string, unknown>;
    plataforma = 'instagram';
    origenEvento = 'meta_comment';
    usuarioId = String(from.id || '');
    esEcho = usuarioId === META_IG_ACCOUNT_ID;
    handle = String(from.username || '').replace(/^@/, '');
    nombreVisible = handle;
    commentId = String(val.id || '');
    contentId = String(media.id || 'ig_post');
    texto = String(val.text || '').trim();
  }
  // 3. Comentario en Facebook Page
  else if (
    body.object === 'page' &&
    changes[0]?.field === 'feed' &&
    ((changes[0].value || {}) as Record<string, unknown>).item === 'comment' &&
    ((changes[0].value || {}) as Record<string, unknown>).verb === 'add'
  ) {
    const val = (changes[0].value || {}) as Record<string, unknown>;
    const from = (val.from || {}) as Record<string, unknown>;
    plataforma = 'facebook';
    origenEvento = 'meta_comment';
    usuarioId = String(from.id || '');
    esEcho = usuarioId === META_FB_PAGE_ID;
    nombreVisible = String(from.name || '').trim();
    commentId = String(val.comment_id || '');
    contentId = String(val.post_id || 'fb_post');
    texto = String(val.message || '').trim();
  }
  // 4. Payload de prueba manual
  else {
    usuarioId = String(body.usuario_id || body.sender_id || `test_${Date.now()}`);
    handle = String(body.handle || body.username || '').replace(/^@/, '');
    nombreVisible = String(body.nombre || handle || '').trim();
    contentId = String(
      body.content_id || body.post_id || (plataforma === 'facebook' ? 'fb_dm_organico' : 'ig_dm_organico')
    );
    texto = String(body.texto || body.message || body.comment_text || '').trim();
  }

  const textoNorm = texto.toLowerCase();
  const palabrasReclamo = ['dañad', 'roto', 'rota', 'garantia', 'garantía', 'reclamo', 'demora', 'estafa', 'queja'];
  const esReclamo = palabrasReclamo.some((p) => textoNorm.includes(p));

  const palabrasB2B = ['arquitect', 'hotel', 'proyecto', 'interioris', 'mayorista', 'constructora', 'unidades', 'lote'];
  const esB2B = palabrasB2B.some((p) => textoNorm.includes(p));

  const palabrasComerciales = [
    'catalogo', 'catálogo', 'precio', 'valor', 'medidas', 'info', 'cotizar',
    '3d', 'stl', 'envio', 'envío', 'comprar', 'matera', 'maceta', 'concreto',
    'disponible', 'donde', 'dónde', 'ubicacion', 'ubicación', 'bogota', 'bogotá',
  ];
  const saludosDm = ['hola', 'buenas', 'buenos dias', 'buenos días', 'buenas tardes', 'buenas noches', 'saludos', 'hey'];
  const esSaludoDm =
    (origenEvento === 'meta_dm' || origenEvento === 'prueba_manual') &&
    saludosDm.some((s) => textoNorm.includes(s));

  const requiereHandoff =
    !esEcho &&
    Boolean(texto) &&
    !esReclamo &&
    (palabrasComerciales.some((p) => textoNorm.includes(p)) || esB2B || esSaludoDm);

  const sufijo = Math.random().toString(36).slice(2, 6).toUpperCase();
  const codigoRef = `${plataforma === 'facebook' ? 'FB' : 'IG'}-${sufijo}`;
  const enlaceEstudio3d = `${URL_PUBLICA_SITIO}/?ref=${codigoRef}&utm_source=${plataforma}&utm_content=${encodeURIComponent(contentId)}#visualizador-3d`;
  const nombreRed = plataforma === 'facebook' ? 'Facebook' : 'Instagram';
  const mensajeWa = encodeURIComponent(
    `Hola CRUDA, vengo de ${nombreRed} interesado en sus materas de concreto. [Ref: ${codigoRef}]`
  );
  const enlaceWhatsapp = `https://wa.me/${TELEFONO_WHATSAPP}?text=${mensajeWa}`;

  const saludo = handle ? `Hola @${handle}.` : nombreVisible ? `Hola ${nombreVisible}.` : 'Hola.';
  const mensajeRespuesta = esB2B
    ? `${saludo} En CRUDA desarrollamos proyectos arquitectónicos y por volumen en concreto UHPC. Escríbenos directo a WhatsApp aquí: ${enlaceWhatsapp}`
    : `${saludo} Gracias por escribir a CRUDA. Explora nuestras materas en concreto UHPC y el Estudio 3D aquí: ${enlaceEstudio3d} — o cotiza por WhatsApp: ${enlaceWhatsapp}`;

  // 1. Reenviar a n8n si está configurado/alcanzable
  let reenviadoN8n = false;
  const urlN8n = resolverUrlWebhookMetaN8n();
  if (urlN8n) {
    try {
      const respN8n = await fetch(urlN8n, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(4000),
      });
      reenviadoN8n = respN8n.ok;
    } catch {
      reenviadoN8n = false;
    }
  }

  // 2. Si n8n no respondió y hay token Meta configurado en Vercel, responder directo vía Graph API
  let respondidoDirectoMeta = false;
  const metaToken = (process.env.META_IG_ACCESS_TOKEN || '').trim();
  if (
    !reenviadoN8n &&
    requiereHandoff &&
    metaToken &&
    (origenEvento === 'meta_dm' || origenEvento === 'meta_comment')
  ) {
    try {
      const endpointGraph =
        origenEvento === 'meta_comment' && commentId
          ? `${META_GRAPH_BASE}/${encodeURIComponent(commentId)}/replies`
          : `${META_GRAPH_BASE}/me/messages`;

      const payloadGraph =
        origenEvento === 'meta_comment' && commentId
          ? { message: mensajeRespuesta }
          : plataforma === 'facebook'
            ? {
                messaging_type: 'RESPONSE',
                recipient: { id: usuarioId },
                message: { text: mensajeRespuesta },
              }
            : {
                recipient: { id: usuarioId },
                message: { text: mensajeRespuesta },
              };

      const respMeta = await fetch(endpointGraph, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${metaToken}`,
        },
        body: JSON.stringify(payloadGraph),
        signal: AbortSignal.timeout(5000),
      });
      respondidoDirectoMeta = respMeta.ok;
    } catch {
      respondidoDirectoMeta = false;
    }
  }

  res.status(200).json({
    ok: true,
    plataforma,
    origenEvento,
    esEcho,
    esReclamo,
    requiereHandoff,
    codigoRef,
    reenviadoN8n,
    respondidoDirectoMeta,
    mensajeSugerido: requiereHandoff ? mensajeRespuesta : null,
  });
});

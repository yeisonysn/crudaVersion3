import crypto from 'crypto';
import { Router } from 'express';
import {
  ACABADOS_COLORES,
  COLECCION_PERMANENTE,
  ZONAS_ENVIO,
  type ProductoCatalogo,
} from '../../compartido/catalogo.js';
import { TELEFONO_WHATSAPP, UMBRAL_ENVIO_GRATIS_COP } from '../../compartido/constantes.js';
import { SECRETO_WEBHOOK_N8N, URL_PUBLICA_SITIO, URL_WEBHOOK_CHAT_N8N } from '../configuracion/entorno.js';
import { leerMateras } from '../datos/almacenJson.js';
import { crearLimitadorPeticiones } from '../middlewares/limitePeticiones.js';
import { obtenerMensajeError } from '../middlewares/manejoErrores.js';

export const chatIaRutas = Router();

const limitadorChat = crearLimitadorPeticiones({
  ventanaMs: 60 * 1000,
  maximo: 20,
  mensaje: 'Estás enviando mensajes muy rápido. Espera unos segundos para continuar.',
});

interface TurnoMemoria {
  role: 'user' | 'model';
  text: string;
}

interface EntradaSesionMemoria {
  turnos: TurnoMemoria[];
  expiraEn: number;
}

const MAX_SESIONES_MEMORIA = 500;
const TTL_SESION_MEMORIA_MS = 2 * 60 * 60 * 1000;
const memoriaSesiones = new Map<string, EntradaSesionMemoria>();

function limpiarSesionesExpiradas(ahora: number): void {
  for (const [clave, valor] of memoriaSesiones.entries()) {
    if (valor.expiraEn <= ahora) {
      memoriaSesiones.delete(clave);
    }
  }
  while (memoriaSesiones.size > MAX_SESIONES_MEMORIA) {
    const masAntigua = memoriaSesiones.keys().next().value;
    if (!masAntigua) break;
    memoriaSesiones.delete(masAntigua);
  }
}

function guardarTurnoMemoria(sessionId: string, role: 'user' | 'model', text: string): void {
  const ahora = Date.now();
  limpiarSesionesExpiradas(ahora);

  const existente = memoriaSesiones.get(sessionId);
  const historial = existente ? [...existente.turnos] : [];
  historial.push({ role, text });
  if (historial.length > 10) {
    historial.splice(0, historial.length - 10);
  }
  // Reinsertar para mantener orden LRU
  memoriaSesiones.delete(sessionId);
  memoriaSesiones.set(sessionId, {
    turnos: historial,
    expiraEn: ahora + TTL_SESION_MEMORIA_MS,
  });
}

function resolverSessionIdSeguro(sessionIdRaw: unknown): string {
  if (typeof sessionIdRaw === 'string') {
    const limpio = sessionIdRaw.trim();
    if (/^[a-zA-Z0-9_-]{12,80}$/.test(limpio)) {
      return limpio;
    }
  }
  return `cruda-web-${crypto.randomUUID()}`;
}

function limpiarTextoSinAsteriscos(texto: string): string {
  return texto
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/^\s*\*\s+/gm, '• ')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatearCop(valor: number): string {
  return `$${Math.round(valor).toLocaleString('es-CO')} COP`;
}

function normalizarTexto(valor: string): string {
  return valor
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function obtenerCatalogoConsolidado(): ProductoCatalogo[] {
  const porRef = new Map<string, ProductoCatalogo>();
  for (const prod of COLECCION_PERMANENTE) {
    porRef.set(prod.reference.toUpperCase(), prod);
  }
  try {
    const materas = leerMateras();
    for (const m of materas) {
      if (!m || !m.nombre || m.isActive === false || m.deletedAt) continue;
      const clave = (m.referencia || m.sku || m.id).toUpperCase();
      if (!porRef.has(clave)) {
        porRef.set(clave, {
          id: m.id,
          reference: clave,
          slug: m.slug || m.id,
          name: m.nombre,
          subtitle: m.subtitulo || m.descripcion || 'Concreto arquitectónico UHPC',
          collection: 'Personalizados STL',
          description: m.descripcion || '',
          architecturalNotes: m.notasArquitectonicas || '',
          basePriceCop: m.precio || 0,
          inStock: (m.stock ?? 1) > 0,
          stockCount: m.stock ?? 1,
          madeToOrder: Boolean(m.bajoPedido),
          leadTimeDays: m.tiempoFabricacionDias ?? 7,
          geometryType: m.geometryType || 'stl',
          defaultColorHex: '#A7A7A2',
          variants: Array.isArray(m.variantes) ? m.variantes : [],
          drainageIncluded: true,
          indoorOutdoor: 'Todo Clima (Sellado Hidrófugo)',
        });
      }
    }
  } catch {
    // Usar colección permanente si no hay JSON local
  }
  return Array.from(porRef.values());
}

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

async function intentarRespuestaN8n(
  chatInput: string,
  sessionId: string,
  socialRef?: { ref?: string; utmSource?: string; utmContent?: string }
): Promise<string | null> {
  if (!URL_WEBHOOK_CHAT_N8N) return null;

  try {
    const controller = new AbortController();
    const temporizador = setTimeout(() => controller.abort(), 12000);

    const headersN8n: Record<string, string> = { 'Content-Type': 'application/json' };
    if (SECRETO_WEBHOOK_N8N) {
      headersN8n['X-CRUDA-Secret'] = SECRETO_WEBHOOK_N8N;
    }

    const respuestaN8n = await fetch(URL_WEBHOOK_CHAT_N8N, {
      method: 'POST',
      headers: headersN8n,
      body: JSON.stringify({
        action: 'sendMessage',
        sessionId,
        chatInput,
        ...(socialRef ? { metadata: socialRef } : {}),
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(temporizador));

    if (!respuestaN8n.ok) {
      return null;
    }

    const textoCrudo = await respuestaN8n.text();
    let parseado: unknown = {};
    try {
      parseado = JSON.parse(textoCrudo);
    } catch {
      parseado = { output: textoCrudo };
    }

    const texto = extraerRespuestaN8n(parseado).trim();
    return texto && texto !== 'Sin respuesta del agente.' ? texto : null;
  } catch (err: unknown) {
    console.warn('[CRUDA Chat IA] n8n no disponible, usando asesor integrado:', obtenerMensajeError(err, 'sin conexión'));
    return null;
  }
}

async function intentarRespuestaGeminiDirecta(
  chatInput: string,
  sessionId: string,
  catalogo: ProductoCatalogo[]
): Promise<string | null> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const resumenCatalogo = catalogo
    .slice(0, 14)
    .map((p) => {
      const variantes = (p.variants || [])
        .map((v) => `${v.size} (${v.dimensions}): ${formatearCop(v.priceCop)}`)
        .join(' | ');
      return `- ${p.name} [${p.reference}] (${p.collection}): ${variantes || formatearCop(p.basePriceCop)}`;
    })
    .join('\n');

  const acabados = ACABADOS_COLORES.map((a) => `${a.name} (+${formatearCop(a.surchargeCop)})`).join(', ');
  const envios = ZONAS_ENVIO.map((z) => `${z.label}: ${formatearCop(z.cost)} (${z.eta})`).join(' | ');
  const historial = (memoriaSesiones.get(sessionId)?.turnos || []).slice(-6);

  const instruccionSistema = [
    'Eres el asesor cercano y amigable de CRUDA, una marca colombiana que diseña y fabrica materas de concreto hechas a mano.',
    'Habla en español de forma natural, cálida y muy fácil de entender, como un asesor de diseño interior hablando con un cliente.',
    'REGLA OBLIGATORIA DE FORMATO: Nunca uses asteriscos (* o **), ni guiones bajos, ni almohadillas (#), ni lenguaje técnico como UHPC, PostgreSQL, SKU, webhook o n8n.',
    'Tu meta es ayudar a la persona a descubrir qué tamaño y estilo le sirve según su espacio (mesa, sala, rincón, balcón o jardín) y recomendarle 1 a 3 opciones reales del catálogo con su nombre exacto y precio en COP.',
    'Haz respuestas cortas, claras y con una pregunta amable al final para seguir guiándola.',
    `Catálogo actual:\n${resumenCatalogo}`,
    `Acabados disponibles: ${acabados}.`,
    `Envíos: ${envios}. Envío gratis desde ${formatearCop(UMBRAL_ENVIO_GRATIS_COP)}.`,
    `Pagos: Wompi (tarjetas, PSE, Nequi, Bancolombia). Visor 3D en ${URL_PUBLICA_SITIO}/#visualizador-3d y WhatsApp +${TELEFONO_WHATSAPP}.`,
  ].join('\n\n');

  try {
    const contents = [
      ...historial.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
      { role: 'user', parts: [{ text: chatInput }] },
    ];

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instruccionSistema }] },
          contents,
          generationConfig: { temperature: 0.45, maxOutputTokens: 450 },
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const texto = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return texto || null;
  } catch {
    return null;
  }
}

function generarRespuestaLocalCatalogo(
  chatInput: string,
  catalogo: ProductoCatalogo[]
): string {
  const q = normalizarTexto(chatInput);
  const waUrl = `https://wa.me/${TELEFONO_WHATSAPP}?text=${encodeURIComponent(
    `Hola CRUDA, vengo del Asesor IA web: ${chatInput.slice(0, 140)}`
  )}`;

  // 1. Buscar coincidencias directas de producto
  const palabrasConsulta = q.split(/\s+/).filter((w) => w.length >= 4);
  const coincidencias = catalogo.filter((p) => {
    const hay = normalizarTexto(`${p.name} ${p.subtitle} ${p.collection} ${p.reference}`);
    return palabrasConsulta.some((w) => hay.includes(w));
  });

  if (coincidencias.length > 0 && !q.includes('todos') && !q.includes('catalogo')) {
    const top = coincidencias.slice(0, 3);
    const bloques = top.map((p) => {
      const vars = (p.variants || [])
        .map((v) => `• Talla ${v.size} (${v.dimensions}): ${formatearCop(v.priceCop)}`)
        .join('\n');
      return `${p.name} (${p.collection})\n${vars || `• Precio: ${formatearCop(p.basePriceCop)}`}`;
    });

    return `${bloques.join('\n\n')}\n\nTodas tienen drenaje incluido y las puedes elegir aquí mismo debajo para escoger color, tamaño o agregarlas directo al carrito. ¿Para qué espacio o planta la estás buscando?`;
  }

  // 2. Catálogo general o precios
  if (
    q.includes('catalogo') ||
    q.includes('precio') ||
    q.includes('matera') ||
    q.includes('disponible') ||
    q.includes('tienen') ||
    q.includes('recomienda') ||
    q.includes('mediana') ||
    q.includes('pequena') ||
    q.includes('grande') ||
    q.includes('mesa') ||
    q.includes('sala') ||
    q.includes('interior') ||
    q.includes('exterior') ||
    q.includes('bogota')
  ) {
    const destacadas = catalogo.slice(0, 3).map((p) => {
      const tallaM = p.variants?.find((v) => v.size === 'M') || p.variants?.[0];
      const precio = tallaM ? formatearCop(tallaM.priceCop) : formatearCop(p.basePriceCop);
      return `• ${p.name}: desde ${precio} (${p.subtitle})`;
    });
    return `Aquí tienes algunas ideas muy lindas que manejamos en concreto hecho a mano:\n\n${destacadas.join('\n')}\n\nCada una viene en tamaño pequeño (S), mediano (M) y grande (L), y en 4 tonos minerales. Te las dejé aquí mismo debajo para que veas cómo lucen y puedas comprarlas si alguna te gusta.\n\n¿La necesitas para una mesa/repisa, para el piso de la sala o para exterior?`;
  }

  // 3. Cotizaciones / B2B / proyectos
  if (
    q.includes('cotiz') ||
    q.includes('presupuesto') ||
    q.includes('mayorista') ||
    q.includes('arquitect') ||
    q.includes('hotel') ||
    q.includes('proyecto') ||
    q.includes('unidades')
  ) {
    return `Claro que sí, te ayudamos a armar tu cotización sin complicarte. Si necesitas varias unidades o una medida especial, las fabricamos sobre pedido en 5 a 10 días hábiles y las enviamos a toda Colombia.\n\nCuéntame cuántas necesitas y en qué ciudad estás, o si prefieres escríbeme directo por WhatsApp aquí: ${waUrl}`;
  }

  // 4. Envíos y pagos
  if (
    q.includes('envio') ||
    q.includes('domicilio') ||
    q.includes('pago') ||
    q.includes('wompi') ||
    q.includes('nequi') ||
    q.includes('pse') ||
    q.includes('tarjeta') ||
    q.includes('entrega') ||
    q.includes('tiempo')
  ) {
    const enviosTxt = ZONAS_ENVIO.map((z) => `• ${z.label}: ${formatearCop(z.cost)} (${z.eta})`).join('\n');
    return `Así funcionan nuestros envíos y pagos:\n\n${enviosTxt}\n\n• El envío te sale gratis en compras desde ${formatearCop(UMBRAL_ENVIO_GRATIS_COP)}.\n• Puedes pagar fácil con tarjeta, PSE, Nequi o Bancolombia.\n\n¿En qué ciudad te encuentras para recomendarte la mejor opción?`;
  }

  // 5. Visor 3D / STL / acabados
  if (q.includes('3d') || q.includes('stl') || q.includes('visor') || q.includes('color') || q.includes('acabado') || q.includes('concreto')) {
    const colores = ACABADOS_COLORES.map((c) => c.name).join(', ');
    return `Todas nuestras materas están disponibles en 4 tonos naturales: ${colores}. Además, vienen selladas para interior o exterior y con su drenaje listo.\n\nEn la sección Explorar 3D o aquí mismo en las tarjetas del chat puedes ver el color antes de comprar.`;
  }

  // 6. Saludo o consulta abierta
  return `¡Hola! Qué gusto saludarte. Estoy aquí para ayudarte a encontrar la matera perfecta sin enredos.\n\nCuéntame qué espacio quieres decorar (por ejemplo una mesa, un rincón de tu sala o un balcón) o qué tipo de planta tienes, y te muestro opciones reales con sus precios para que las veas aquí mismo.`;
}

chatIaRutas.post('/ai-chat', limitadorChat, async (req, res) => {
  const { chatInput, sessionId, socialRef } = (req.body || {}) as {
    chatInput?: string;
    sessionId?: string;
    socialRef?: { ref?: string; utmSource?: string; utmContent?: string };
  };

  const mensajeLimpio = typeof chatInput === 'string' ? chatInput.trim().slice(0, 2000) : '';
  if (!mensajeLimpio) {
    res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
    return;
  }

  const sesionLimpia = resolverSessionIdSeguro(sessionId);
  const catalogo = obtenerCatalogoConsolidado();

  // 1. Intentar n8n si está configurado y alcanzable
  let reply = await intentarRespuestaN8n(mensajeLimpio, sesionLimpia, socialRef);
  let source: 'n8n' | 'gemini' | 'catalogo' = 'n8n';

  // 2. Fallback directo con Gemini API (si GEMINI_API_KEY está configurada en Vercel/env)
  if (!reply) {
    reply = await intentarRespuestaGeminiDirecta(mensajeLimpio, sesionLimpia, catalogo);
    source = 'gemini';
  }

  // 3. Fallback garantizado con catálogo oficial de CRUDA (siempre responde 200)
  if (!reply) {
    reply = generarRespuestaLocalCatalogo(mensajeLimpio, catalogo);
    source = 'catalogo';
  }

  const respuestaLimpia = limpiarTextoSinAsteriscos(reply);

  guardarTurnoMemoria(sesionLimpia, 'user', mensajeLimpio);
  guardarTurnoMemoria(sesionLimpia, 'model', respuestaLimpia);

  res.json({
    reply: respuestaLimpia,
    sessionId: sesionLimpia,
    source,
  });
});

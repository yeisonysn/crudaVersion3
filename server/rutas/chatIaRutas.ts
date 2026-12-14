import { Router } from 'express';
import {
  ACABADOS_COLORES,
  COLECCION_PERMANENTE,
  ZONAS_ENVIO,
  type ProductoCatalogo,
} from '../../compartido/catalogo.js';
import { TELEFONO_WHATSAPP, UMBRAL_ENVIO_GRATIS_COP } from '../../compartido/constantes.js';
import { URL_PUBLICA_SITIO, URL_WEBHOOK_CHAT_N8N } from '../configuracion/entorno.js';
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

const memoriaSesiones = new Map<string, TurnoMemoria[]>();

function guardarTurnoMemoria(sessionId: string, role: 'user' | 'model', text: string): void {
  const historial = memoriaSesiones.get(sessionId) || [];
  historial.push({ role, text });
  if (historial.length > 10) {
    historial.splice(0, historial.length - 10);
  }
  memoriaSesiones.set(sessionId, historial);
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

    const respuestaN8n = await fetch(URL_WEBHOOK_CHAT_N8N, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
  const historial = (memoriaSesiones.get(sessionId) || []).slice(-6);

  const instruccionSistema = [
    'Eres el Asesor Arquitectónico oficial de CRUDA, marca colombiana de materas geométricas en concreto UHPC de ultra alto desempeño hechas a mano.',
    'Responde en español, con tono cálido, experto y directo. No inventes precios ni productos fuera del catálogo oficial.',
    `Catálogo actual:\n${resumenCatalogo}`,
    `Acabados disponibles: ${acabados}.`,
    `Envíos: ${envios}. Envío gratis desde ${formatearCop(UMBRAL_ENVIO_GRATIS_COP)}.`,
    `Pagos aceptados: Wompi (tarjetas, PSE, Nequi, Bancolombia). Visor 3D interactivo en ${URL_PUBLICA_SITIO}/#visualizador-3d y WhatsApp +${TELEFONO_WHATSAPP}.`,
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
        .map((v) => `• Talla **${v.size}** (${v.dimensions}): **${formatearCop(v.priceCop)}**`)
        .join('\n');
      return `**${p.name}** (${p.reference} · ${p.collection})\n${vars || `• Base: **${formatearCop(p.basePriceCop)}**`}`;
    });

    return `${bloques.join('\n\n')}\n\nTodas incluyen drenaje integrado y puedes girarlas en 3D en la sección **Explorar 3D** para elegir tu tono de concreto. ¿Te ayudo a elegir tamaño o prefieres cotizar por WhatsApp (${waUrl})?`;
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
    q.includes('interior') ||
    q.includes('bogota')
  ) {
    const destacadas = catalogo.slice(0, 4).map((p) => {
      const tallaM = p.variants?.find((v) => v.size === 'M') || p.variants?.[0];
      const precio = tallaM ? formatearCop(tallaM.priceCop) : formatearCop(p.basePriceCop);
      return `• **${p.name}** (${p.collection}) — desde ${precio}`;
    });
    return `Estas son algunas de nuestras piezas arquitectónicas más buscadas en concreto UHPC:\n\n${destacadas.join('\n')}\n\nCada referencia viene en tallas **S, M y L**, en acabados **Gris Bruto**, **Negro Grafito**, **Marfil Arena** y **Óxido Terracota**. Si buscas una recomendación exacta para tu planta o espacio, cuéntame dónde la vas a ubicar.`;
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
    return `Podemos preparar tu cotización formal de inmediato. Para proyectos B2B o pedidos de varias unidades manejamos producción programada en taller (5 a 10 días hábiles) y envíos asegurados a toda Colombia.\n\nIndícame **referencia, talla (S/M/L), cantidad y ciudad**, o escríbenos directo por WhatsApp para atención prioritaria: ${waUrl}`;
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
    const enviosTxt = ZONAS_ENVIO.map((z) => `• **${z.label}**: ${formatearCop(z.cost)} (${z.eta})`).join('\n');
    return `**Envíos y pagos CRUDA:**\n${enviosTxt}\n\n• **Envío gratis** en compras desde **${formatearCop(UMBRAL_ENVIO_GRATIS_COP)}**.\n• Pagos seguros vía **Wompi** (tarjeta débito/crédito, PSE, Nequi y Bancolombia).`;
  }

  // 5. Visor 3D / STL / acabados
  if (q.includes('3d') || q.includes('stl') || q.includes('visor') || q.includes('color') || q.includes('acabado') || q.includes('concreto')) {
    const colores = ACABADOS_COLORES.map((c) => `**${c.name}**`).join(', ');
    return `En nuestro **Laboratorio 3D** (arriba en la tienda) puedes rotar cada matera en 360°, cargar modelos .STL propios y probar nuestros 4 acabados minerales: ${colores}. El concreto UHPC está sellado para interior y exterior con drenaje incluido.`;
  }

  // 6. Saludo o consulta abierta
  return `¡Hola! Soy el asesor arquitectónico de **CRUDA**. Puedo darte precios exactos de nuestro catálogo en tallas S, M y L, calcular tiempos de envío en Colombia, ayudarte con diseños en el **Visor 3D** o preparar tu cotización por WhatsApp (${waUrl}). ¿Qué espacio o pieza tienes en mente?`;
}

chatIaRutas.post('/ai-chat', limitadorChat, async (req, res) => {
  const { chatInput, sessionId, socialRef } = (req.body || {}) as {
    chatInput?: string;
    sessionId?: string;
    socialRef?: { ref?: string; utmSource?: string; utmContent?: string };
  };

  const mensajeLimpio = typeof chatInput === 'string' ? chatInput.trim() : '';
  if (!mensajeLimpio) {
    res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
    return;
  }

  const sesionLimpia = String(sessionId || `cruda-web-${Date.now()}`).trim();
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

  guardarTurnoMemoria(sesionLimpia, 'user', mensajeLimpio);
  guardarTurnoMemoria(sesionLimpia, 'model', reply);

  res.json({
    reply,
    sessionId: sesionLimpia,
    source,
  });
});

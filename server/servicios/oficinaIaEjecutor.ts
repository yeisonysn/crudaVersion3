import net from 'net';
import type {
  AgenteOficinaIa,
  TareaOficinaIa,
  TipoConectorAgente,
} from '../../compartido/oficinaIa.js';
import {
  ES_PRODUCCION,
  SECRETO_WEBHOOK_N8N,
  URL_WEBHOOK_AGENTES_N8N,
} from '../configuracion/entorno.js';
import { leerContactos, leerMateras, leerPedidos } from '../datos/almacenJson.js';
import { obtenerMensajeError } from '../middlewares/manejoErrores.js';

export interface ContextoOperativoCruda {
  totalReferenciasActivas: number;
  unidadesStockTotal: number;
  referenciasAgotadas: string[];
  referenciasStockBajo: string[];
  referenciasEnOferta: string[];
  totalPedidos: number;
  pedidosPagados: number;
  pedidosPendientesPago: number;
  ingresosAprobadosCop: number;
  totalContactos: number;
  resumenCatalogoTexto: string;
}

export interface ResultadoEjecucionAgente {
  ok: boolean;
  conectorUsado: TipoConectorAgente;
  salida: string;
  resumenCorto: string;
  latenciaMs: number;
  errorDetalle?: string;
}

function formatearCop(valor: number): string {
  return `$${Math.round(valor).toLocaleString('es-CO')} COP`;
}

export function construirContextoOperativoCruda(): ContextoOperativoCruda {
  const materas = leerMateras().filter((m) => m && m.isActive !== false && !m.deletedAt);
  const pedidos = leerPedidos();
  const contactos = leerContactos();

  let unidadesStockTotal = 0;
  const referenciasAgotadas: string[] = [];
  const referenciasStockBajo: string[] = [];
  const referenciasEnOferta: string[] = [];

  for (const m of materas) {
    const stock = Math.max(0, Math.floor(Number(m.stock ?? 0)));
    unidadesStockTotal += stock;
    if (stock === 0) {
      referenciasAgotadas.push(`${m.nombre} (${m.referencia || m.sku})`);
    } else if (stock <= 3) {
      referenciasStockBajo.push(`${m.nombre} [${stock} uds]`);
    }
    const tienePromoVariante =
      Array.isArray(m.variantes) &&
      m.variantes.some((v) => v.discountActive && (v.discountPercent ?? 0) > 0);
    if ((m.descuentoActivo && (m.porcentajeDescuento ?? 0) > 0) || tienePromoVariante) {
      const pct = m.porcentajeDescuento || m.variantes?.find((v) => v.discountActive)?.discountPercent || 0;
      referenciasEnOferta.push(`${m.nombre} (-${pct}%)`);
    }
  }

  const estadosPagados = new Set(['PAID', 'IN_PRODUCTION', 'READY', 'SHIPPED', 'DELIVERED']);
  let pedidosPagados = 0;
  let pedidosPendientesPago = 0;
  let ingresosAprobadosCop = 0;

  for (const p of pedidos) {
    if (estadosPagados.has(p.status)) {
      pedidosPagados += 1;
      ingresosAprobadosCop += Math.max(0, Number(p.total || 0));
    } else if (p.status === 'PENDING_PAYMENT') {
      pedidosPendientesPago += 1;
    }
  }

  const resumenCatalogoTexto = materas
    .slice(0, 12)
    .map(
      (m) =>
        `• ${m.nombre} [${m.referencia || m.sku}]: Base ${formatearCop(m.precio || 0)} · Stock ${
          m.stock ?? 0
        } uds${m.descuentoActivo ? ` · Promo -${m.porcentajeDescuento}%` : ''}`
    )
    .join('\n');

  return {
    totalReferenciasActivas: materas.length,
    unidadesStockTotal,
    referenciasAgotadas,
    referenciasStockBajo,
    referenciasEnOferta,
    totalPedidos: pedidos.length,
    pedidosPagados,
    pedidosPendientesPago,
    ingresosAprobadosCop,
    totalContactos: contactos.length,
    resumenCatalogoTexto,
  };
}

function esIpPrivadaOReservada(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const partes = ip.split('.').map(Number);
    const [a, b] = partes;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const limpio = ip.toLowerCase();
    return (
      limpio === '::1' ||
      limpio === '::' ||
      limpio.startsWith('fc') ||
      limpio.startsWith('fd') ||
      limpio.startsWith('fe80')
    );
  }
  return false;
}

export function validarUrlWebhookSegura(urlRaw: string): { valida: boolean; motivo?: string; url?: string } {
  const limpia = urlRaw.trim();
  if (!limpia) {
    return { valida: false, motivo: 'La URL del webhook no está configurada.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(limpia);
  } catch {
    return { valida: false, motivo: 'Formato de URL inválido para el conector webhook.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valida: false, motivo: 'Solo se permiten protocolos HTTP/HTTPS.' };
  }

  const host = parsed.hostname.toLowerCase();

  // Bloquear siempre endpoints de metadata cloud
  if (host === '169.254.169.254' || host === 'metadata.google.internal') {
    return { valida: false, motivo: 'Host reservado no permitido por política AppSec.' };
  }

  if (ES_PRODUCCION) {
    if (parsed.protocol !== 'https:') {
      return { valida: false, motivo: 'En producción (Vercel) los webhooks externos deben usar HTTPS.' };
    }
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      esIpPrivadaOReservada(host)
    ) {
      return {
        valida: false,
        motivo: 'En producción no se permiten destinos localhost ni redes privadas internas.',
      };
    }
  }

  return { valida: true, url: parsed.toString() };
}

function generarInformeOperativoInterno(
  agente: AgenteOficinaIa,
  tarea: TareaOficinaIa,
  ctx: ContextoOperativoCruda
): string {
  const encabezado = `[${agente.nombre.toUpperCase()} · ${agente.cargo}]\nMisión: "${tarea.titulo}"`;
  const metricasBase = `Estado vivo CRUDA: ${ctx.totalReferenciasActivas} referencias activas · ${ctx.unidadesStockTotal} unidades totales · ${ctx.totalPedidos} pedidos registrados (${ctx.pedidosPagados} confirmados por ${formatearCop(ctx.ingresosAprobadosCop)}, ${ctx.pedidosPendientesPago} pendientes de pago) · ${ctx.totalContactos} leads de contacto.`;

  const alertasStock =
    ctx.referenciasAgotadas.length > 0 || ctx.referenciasStockBajo.length > 0
      ? `Alertas de inventario:\n${
          ctx.referenciasAgotadas.length > 0
            ? `• Agotadas (${ctx.referenciasAgotadas.length}): ${ctx.referenciasAgotadas.slice(0, 4).join(', ')}\n`
            : ''
        }${
          ctx.referenciasStockBajo.length > 0
            ? `• Stock crítico (${ctx.referenciasStockBajo.length}): ${ctx.referenciasStockBajo.slice(0, 5).join(', ')}`
            : ''
        }`
      : 'Inventario saludable: ninguna referencia activa se encuentra en quiebre crítico.';

  switch (agente.area) {
    case 'direccion':
      return [
        encabezado,
        metricasBase,
        alertasStock,
        'Plan de coordinación recomendado por Orquestador:',
        `1. Comercial: priorizar rotación en ${
          ctx.referenciasEnOferta.length > 0
            ? ctx.referenciasEnOferta.slice(0, 3).join(', ')
            : 'colección arquitectónica principal'
        } y hacer seguimiento a ${ctx.pedidosPendientesPago} órdenes pendientes.`,
        `2. Taller & Inventario: programar reposición UHPC para ${
          ctx.referenciasAgotadas[0] || ctx.referenciasStockBajo[0] || 'tallas M de mayor rotación'
        }.`,
        '3. Ingeniería & Revisor: mantener monitoreo activo sobre pasarela Wompi y conectores n8n.',
      ].join('\n\n');

    case 'ventas':
    case 'marketing':
      return [
        encabezado,
        metricasBase,
        `Ofertas comerciales detectadas (${ctx.referenciasEnOferta.length}): ${
          ctx.referenciasEnOferta.slice(0, 5).join(', ') || 'Sin descuentos activos hoy (oportunidad de campaña relámpago)'
        }.`,
        'Acción comercial lista para ejecutar:',
        '• Guion WhatsApp B2C: "Hola, revisamos disponibilidad en nuestro taller de Bogotá y tenemos entrega inmediata en acabados minerales sellados con drenaje incluido. ¿Buscas pieza para interior, balcón o terraza?"',
        '• Enfoque B2B Arquitectos: ofrecer paquete de 6+ unidades con fabricación UHPC sobre pedido en 5-10 días hábiles y ficha dimensional S/M/L.',
      ].join('\n\n');

    case 'produccion':
    case 'inventario':
    case 'logistica':
      return [
        encabezado,
        metricasBase,
        alertasStock,
        'Dictamen técnico de operaciones UHPC:',
        '• Prioridad de vaciado y curado: asignar moldes disponibles a referencias con stock <= 2 unidades y validar sellado hidrófugo antes de empaque.',
        '• Control geométrico STL: priorizar paredes >= 12 mm con ángulo de desmolde limpio para reducir merma en desencofrado.',
        '• Logística: agrupar despachos Bogotá/Sabana y asegurar huacal reforzado para piezas talla L.',
      ].join('\n\n');

    case 'finanzas':
      return [
        encabezado,
        metricasBase,
        `Conciliación rápida: ${formatearCop(ctx.ingresosAprobadosCop)} acumulados en órdenes pagadas/en curso y ${ctx.pedidosPendientesPago} transacciones esperando confirmación Wompi.`,
        'Recomendación financiera: mantener descuentos promocionales por debajo del 20% en tallas L por costo de peso/flete y priorizar combo de envío gratis sobre umbral establecido.',
      ].join('\n\n');

    case 'tecnologia':
    default:
      return [
        encabezado,
        metricasBase,
        alertasStock,
        'Verificación técnica & auditoría:',
        '• Endpoints administrativos protegidos con JWT HS256 (rol exclusivo ADMIN) y CSP estricta activa en Vercel.',
        '• Contrato Webhook listo para n8n: POST JSON { event: "cruda.agent.task", agent, task, crudaSummary } firmado con cabecera X-CRUDA-Secret.',
        `• Catálogo auditado:\n${ctx.resumenCatalogoTexto}`,
      ].join('\n\n');
  }
}

async function ejecutarConGemini(
  agente: AgenteOficinaIa,
  tarea: TareaOficinaIa,
  ctx: ContextoOperativoCruda
): Promise<string | null> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const modelo = (agente.conector.modeloIa || 'gemini-2.5-flash').trim();
  const promptSistema = [
    agente.instruccionesSistema,
    `Tu nombre es ${agente.nombre} (${agente.cargo}) dentro de la Oficina Virtual IA de CRUDA (marca colombiana de materas en concreto UHPC).`,
    'Responde en español ejecutivo, claro, accionable y estructurado con viñetas breves (sin bloques largos innecesarios, máximo 220 palabras).',
    `Contexto real de la tienda CRUDA en este instante:\n- Referencias activas: ${ctx.totalReferenciasActivas}\n- Stock total: ${ctx.unidadesStockTotal} uds\n- Agotadas: ${ctx.referenciasAgotadas.join(', ') || 'Ninguna'}\n- Stock bajo: ${ctx.referenciasStockBajo.join(', ') || 'Ninguna'}\n- Ofertas activas: ${ctx.referenciasEnOferta.join(', ') || 'Ninguna'}\n- Pedidos totales: ${ctx.totalPedidos} (Pagados: ${ctx.pedidosPagados}, Pendientes: ${ctx.pedidosPendientesPago}, Ingresos confirmados: ${formatearCop(ctx.ingresosAprobadosCop)})\n- Muestra catálogo:\n${ctx.resumenCatalogoTexto}`,
  ].join('\n\n');

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: promptSistema }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Tarea asignada [${tarea.prioridad.toUpperCase()}]: ${tarea.titulo}\nInstrucciones: ${tarea.instrucciones}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 600,
        },
      }),
      signal: AbortSignal.timeout(agente.conector.timeoutMs || 12000),
    }
  );

  if (!resp.ok) {
    throw new Error(`Gemini API respondió HTTP ${resp.status}.`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

async function ejecutarConWebhookExterno(
  urlDestino: string,
  agente: AgenteOficinaIa,
  tarea: TareaOficinaIa,
  ctx: ContextoOperativoCruda
): Promise<string> {
  const validacion = validarUrlWebhookSegura(urlDestino);
  if (!validacion.valida || !validacion.url) {
    throw new Error(validacion.motivo || 'URL de webhook no válida.');
  }

  const cabeceras: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (agente.conector.cabeceraSecreta !== false && SECRETO_WEBHOOK_N8N) {
    cabeceras['X-CRUDA-Secret'] = SECRETO_WEBHOOK_N8N;
  }

  const respuesta = await fetch(validacion.url, {
    method: 'POST',
    headers: cabeceras,
    body: JSON.stringify({
      event: 'cruda.oficina_ia.task',
      action: 'sendMessage',
      sessionId: `oficina-${agente.slug}-${tarea.id}`,
      chatInput: `[${agente.nombre} - ${tarea.titulo}] ${tarea.instrucciones}`,
      agent: {
        id: agente.id,
        slug: agente.slug,
        nombre: agente.nombre,
        cargo: agente.cargo,
        area: agente.area,
        instruccionesSistema: agente.instruccionesSistema,
      },
      task: {
        id: tarea.id,
        titulo: tarea.titulo,
        instrucciones: tarea.instrucciones,
        prioridad: tarea.prioridad,
      },
      crudaSummary: {
        totalReferenciasActivas: ctx.totalReferenciasActivas,
        unidadesStockTotal: ctx.unidadesStockTotal,
        totalPedidos: ctx.totalPedidos,
        pedidosPagados: ctx.pedidosPagados,
        pedidosPendientesPago: ctx.pedidosPendientesPago,
      },
      timestamp: new Date().toISOString(),
    }),
    signal: AbortSignal.timeout(agente.conector.timeoutMs || 12000),
  });

  if (!respuesta.ok) {
    throw new Error(`El conector webhook respondió HTTP ${respuesta.status}.`);
  }

  const textoCrudo = await respuesta.text();
  if (!textoCrudo.trim()) {
    return 'Ejecución recibida por el webhook (HTTP 200 sin cuerpo de texto).';
  }

  try {
    const json = JSON.parse(textoCrudo) as unknown;
    if (Array.isArray(json) && json[0] && typeof json[0] === 'object') {
      const primero = json[0] as Record<string, unknown>;
      const salidaArr = primero.output ?? primero.reply ?? primero.text ?? primero.message;
      if (typeof salidaArr === 'string' && salidaArr.trim()) return salidaArr.trim();
    }
    if (json && typeof json === 'object') {
      const obj = json as Record<string, unknown>;
      const salidaObj = obj.output ?? obj.reply ?? obj.text ?? obj.result ?? obj.message;
      if (typeof salidaObj === 'string' && salidaObj.trim()) return salidaObj.trim();
    }
    return JSON.stringify(json, null, 2);
  } catch {
    return textoCrudo.trim().slice(0, 4000);
  }
}

export async function ejecutarTareaConAgente(
  agente: AgenteOficinaIa,
  tarea: TareaOficinaIa
): Promise<ResultadoEjecucionAgente> {
  const inicio = performance.now();
  const ctx = construirContextoOperativoCruda();
  const tipo = agente.conector.tipo;

  try {
    if (tipo === 'n8n_webhook') {
      const urlN8n = (agente.conector.webhookUrl || URL_WEBHOOK_AGENTES_N8N || '').trim();
      const salida = await ejecutarConWebhookExterno(urlN8n, agente, tarea, ctx);
      const latenciaMs = Math.round(performance.now() - inicio);
      return {
        ok: true,
        conectorUsado: 'n8n_webhook',
        salida,
        resumenCorto: `Flujo n8n completado (${latenciaMs} ms)`,
        latenciaMs,
      };
    }

    if (tipo === 'http_webhook') {
      const urlHttp = (agente.conector.webhookUrl || '').trim();
      const salida = await ejecutarConWebhookExterno(urlHttp, agente, tarea, ctx);
      const latenciaMs = Math.round(performance.now() - inicio);
      return {
        ok: true,
        conectorUsado: 'http_webhook',
        salida,
        resumenCorto: `Webhook externo completado (${latenciaMs} ms)`,
        latenciaMs,
      };
    }

    if (tipo === 'gemini_api') {
      const salidaGemini = await ejecutarConGemini(agente, tarea, ctx);
      if (salidaGemini) {
        const latenciaMs = Math.round(performance.now() - inicio);
        return {
          ok: true,
          conectorUsado: 'gemini_api',
          salida: salidaGemini,
          resumenCorto: `Respuesta generada con Gemini IA (${latenciaMs} ms)`,
          latenciaMs,
        };
      }
      // Si no hay GEMINI_API_KEY en el entorno actual, respaldar con motor operativo CRUDA
      const salidaRespaldo = generarInformeOperativoInterno(agente, tarea, ctx);
      const latenciaMs = Math.round(performance.now() - inicio);
      return {
        ok: true,
        conectorUsado: 'cruda_internal',
        salida: `${salidaRespaldo}\n\n(Nota: GEMINI_API_KEY no detectada en entorno; resuelto con Motor Operativo CRUDA en vivo).`,
        resumenCorto: `Resuelto con Motor Operativo CRUDA (${latenciaMs} ms)`,
        latenciaMs,
      };
    }

    if (tipo === 'simulacion') {
      const salidaSim = `[SANDBOX SIMULADO · ${agente.nombre}]\nTarea probada: "${tarea.titulo}"\nPrompt activo: "${agente.instruccionesSistema.slice(0, 140)}..."\nResultado simulado: Flujo validado sin errores sobre ${ctx.totalReferenciasActivas} referencias del catálogo CRUDA.`;
      const latenciaMs = Math.round(performance.now() - inicio);
      return {
        ok: true,
        conectorUsado: 'simulacion',
        salida: salidaSim,
        resumenCorto: 'Simulación completada con éxito',
        latenciaMs,
      };
    }

    // Por defecto: cruda_internal (enriquecido con Gemini si está disponible, o análisis directo de datos reales)
    const salidaGeminiOpcional = await ejecutarConGemini(agente, tarea, ctx).catch(() => null);
    const salidaFinal = salidaGeminiOpcional || generarInformeOperativoInterno(agente, tarea, ctx);
    const conectorEfectivo: TipoConectorAgente = salidaGeminiOpcional ? 'gemini_api' : 'cruda_internal';
    const latenciaMs = Math.round(performance.now() - inicio);

    return {
      ok: true,
      conectorUsado: conectorEfectivo,
      salida: salidaFinal,
      resumenCorto: `Entregable generado (${latenciaMs} ms)`,
      latenciaMs,
    };
  } catch (err: unknown) {
    const latenciaMs = Math.round(performance.now() - inicio);
    const detalle = obtenerMensajeError(err, 'Fallo inesperado en conector del agente.');
    return {
      ok: false,
      conectorUsado: tipo,
      salida: '',
      resumenCorto: `Error en ${tipo}: ${detalle}`,
      latenciaMs,
      errorDetalle: detalle,
    };
  }
}

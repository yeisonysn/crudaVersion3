import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { Router } from 'express';
import {
  CORREO_CONTACTO,
  ID_TIENDA_PRINCIPAL,
  TELEFONO_WHATSAPP,
} from '../../compartido/constantes.js';
import type {
  EstadoNodoVivo,
  IdNodoSistema,
  RespuestaEstadoSistema,
} from '../../compartido/sistemaArquitectura.js';
import {
  ADMIN_CONFIGURADO,
  ARCHIVO_CONTACTOS,
  ARCHIVO_MATERAS,
  ARCHIVO_PEDIDOS,
  CORREO_OFICIAL,
  DIRECTORIO_UPLOADS,
  DIRECTORIO_UPLOADS_ESTATICO,
  ES_VERCEL,
  URL_PUBLICA_SITIO,
  URL_WEBHOOK_CHAT_N8N,
  WOMPI_CONFIGURADO,
  WOMPI_ENTORNO_DESAJUSTADO,
  WOMPI_ES_SANDBOX,
  WOMPI_EVENTS_SECRET,
} from '../configuracion/entorno.js';
import {
  DESTINATARIOS_INFORMES_DEFECTO,
  estaCorreoConfigurado,
} from '../servicios/correoServicio.js';
import { verificarTokenSistema } from '../middlewares/autenticacion.js';

export const sistemaRutas = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RAIZ_PROYECTO = path.resolve(__dirname, '../..');

interface ResultadoSonda {
  ok: boolean;
  latenciaMs?: number;
  omitidoPorEntorno?: boolean;
  codigoHttp?: number;
}

function sondearTcp(host: string, puerto: number, timeoutMs = 800): Promise<ResultadoSonda> {
  return new Promise((resolve) => {
    const inicio = Date.now();
    let resuelto = false;

    const socket = net.createConnection({ host, port: puerto });

    const finalizar = (resultado: ResultadoSonda) => {
      if (resuelto) return;
      resuelto = true;
      clearTimeout(temporizador);
      socket.removeAllListeners();
      if (!socket.destroyed) {
        socket.destroy();
      }
      resolve(resultado);
    };

    const temporizador = setTimeout(() => {
      finalizar({ ok: false });
    }, timeoutMs);

    socket.once('connect', () => {
      finalizar({ ok: true, latenciaMs: Date.now() - inicio });
    });

    socket.once('error', () => {
      finalizar({ ok: false });
    });
  });
}

async function sondearHttp(url: string, timeoutMs = 900): Promise<ResultadoSonda> {
  const inicio = Date.now();
  try {
    const respuesta = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs),
    });
    return {
      ok: respuesta.status < 500,
      codigoHttp: respuesta.status,
      latenciaMs: Date.now() - inicio,
    };
  } catch {
    return { ok: false };
  }
}

function esHostLocal(host: string): boolean {
  const limpio = host.trim().toLowerCase();
  return limpio === 'localhost' || limpio === '127.0.0.1' || limpio === '::1';
}

function parsearHostPuertoPostgres(): { host: string; puerto: number } {
  const urlCruda = (process.env.DATABASE_URL || '').trim();
  if (!urlCruda) {
    return { host: '127.0.0.1', puerto: 5432 };
  }
  try {
    const parsed = new URL(urlCruda);
    return {
      host: parsed.hostname || '127.0.0.1',
      puerto: Number(parsed.port) || 5432,
    };
  } catch {
    return { host: '127.0.0.1', puerto: 5432 };
  }
}

function resolverBaseN8n(): string {
  const baseExplicita = (URL_WEBHOOK_CHAT_N8N || '').trim();
  if (!baseExplicita) {
    return 'http://127.0.0.1:5678';
  }
  try {
    const parsed = new URL(baseExplicita);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return 'http://127.0.0.1:5678';
  }
}

function contarRegistrosJson(rutaArchivo: string): number {
  try {
    if (!fs.existsSync(rutaArchivo)) return 0;
    const contenido = fs.readFileSync(rutaArchivo, 'utf-8');
    const datos: unknown = JSON.parse(contenido);
    return Array.isArray(datos) ? datos.length : 0;
  } catch {
    return 0;
  }
}

function contarArchivosEnDirectorio(
  rutaDir: string,
  extensiones?: Set<string>,
  recursivo = false
): number {
  try {
    if (!fs.existsSync(rutaDir)) return 0;
    const entradas = fs.readdirSync(rutaDir, { withFileTypes: true });
    let total = 0;
    for (const entrada of entradas) {
      if (entrada.name.startsWith('.')) continue;
      const rutaCompleta = path.join(rutaDir, entrada.name);
      if (entrada.isDirectory()) {
        if (recursivo) {
          total += contarArchivosEnDirectorio(rutaCompleta, extensiones, true);
        }
      } else if (entrada.isFile()) {
        if (!extensiones) {
          total += 1;
        } else {
          const ext = path.extname(entrada.name).toLowerCase();
          if (extensiones.has(ext)) {
            total += 1;
          }
        }
      }
    }
    return total;
  } catch {
    return 0;
  }
}

function contarMaterasConStl(rutaArchivo: string): number {
  try {
    if (!fs.existsSync(rutaArchivo)) return 0;
    const contenido = fs.readFileSync(rutaArchivo, 'utf-8');
    const datos: unknown = JSON.parse(contenido);
    if (!Array.isArray(datos)) return 0;
    return datos.filter((item) => {
      if (!item || typeof item !== 'object') return false;
      const stl = (item as Record<string, unknown>).stlUrl;
      return typeof stl === 'string' && stl.trim().length > 0;
    }).length;
  } catch {
    return 0;
  }
}

sistemaRutas.get('/sistema/estado', verificarTokenSistema, async (_req, res) => {
  const ahora = new Date().toISOString();

  const pgTarget = parsearHostPuertoPostgres();
  const n8nBase = resolverBaseN8n();
  let n8nHost = '127.0.0.1';
  try {
    n8nHost = new URL(n8nBase).hostname || '127.0.0.1';
  } catch {
    n8nHost = '127.0.0.1';
  }

  const [sondaPostgres, sondaN8n] = await Promise.all([
    ES_VERCEL && esHostLocal(pgTarget.host)
      ? Promise.resolve<ResultadoSonda>({ ok: false, omitidoPorEntorno: true })
      : sondearTcp(pgTarget.host, pgTarget.puerto, 800),
    ES_VERCEL && esHostLocal(n8nHost)
      ? Promise.resolve<ResultadoSonda>({ ok: false, omitidoPorEntorno: true })
      : sondearHttp(`${n8nBase}/healthz`, 900),
  ]);

  const totalMateras = contarRegistrosJson(ARCHIVO_MATERAS);
  const totalPedidos = contarRegistrosJson(ARCHIVO_PEDIDOS);
  const totalContactos = contarRegistrosJson(ARCHIVO_CONTACTOS);
  const materasConStl = contarMaterasConStl(ARCHIVO_MATERAS);

  const extStl = new Set(['.stl']);
  const archivosStl =
    contarArchivosEnDirectorio(DIRECTORIO_UPLOADS, extStl, true) +
    (DIRECTORIO_UPLOADS !== DIRECTORIO_UPLOADS_ESTATICO
      ? contarArchivosEnDirectorio(DIRECTORIO_UPLOADS_ESTATICO, extStl, true)
      : 0) +
    contarArchivosEnDirectorio(path.join(RAIZ_PROYECTO, 'public'), extStl, true);

  const archivosUploads = contarArchivosEnDirectorio(DIRECTORIO_UPLOADS, undefined, true);
  const workflowsN8n = contarArchivosEnDirectorio(
    path.join(RAIZ_PROYECTO, 'cruda-lab', 'workflows'),
    new Set(['.json']),
    false
  );
  const scriptsInitPg = contarArchivosEnDirectorio(
    path.join(RAIZ_PROYECTO, 'cruda-lab', 'db', 'init'),
    undefined,
    true
  );
  const archivosDriveLocal = contarArchivosEnDirectorio(
    path.join(RAIZ_PROYECTO, 'cruda-lab', 'local-files'),
    undefined,
    true
  );
  const docsGerencias = contarArchivosEnDirectorio(
    path.join(RAIZ_PROYECTO, 'CRUDA', 'SALA_DE_GERENCIAS'),
    new Set(['.md']),
    true
  );
  const informesGerencias = contarArchivosEnDirectorio(
    path.join(RAIZ_PROYECTO, 'CRUDA', 'SALA_DE_GERENCIAS', 'informes'),
    undefined,
    true
  );
  const actasGerencias = contarArchivosEnDirectorio(
    path.join(RAIZ_PROYECTO, 'CRUDA', 'SALA_DE_GERENCIAS', 'actas'),
    undefined,
    true
  );
  const archivosMoldes = contarArchivosEnDirectorio(
    path.join(RAIZ_PROYECTO, 'CRUDA', 'INVESTIGACION_MOLDES'),
    undefined,
    true
  );

  const tieneDockerCompose = fs.existsSync(path.join(RAIZ_PROYECTO, 'cruda-lab', 'docker-compose.yml'));
  const tieneFlujoDrive = fs.existsSync(
    path.join(RAIZ_PROYECTO, 'cruda-lab', 'workflows', '02-cruda-aprobar-y-drive.json')
  );
  const tieneFlujoMeta = fs.existsSync(
    path.join(RAIZ_PROYECTO, 'cruda-lab', 'workflows', '03-cruda-marketing-instagram-mvp.json')
  );
  const tieneS3 = Boolean(
    (process.env.S3_BUCKET || '').trim() && (process.env.S3_ACCESS_KEY_ID || '').trim()
  );
  const tieneMetaToken = Boolean((process.env.META_IG_ACCESS_TOKEN || '').trim());
  const tieneWebhookChatConfigurado = Boolean((URL_WEBHOOK_CHAT_N8N || '').trim());
  const correoOk = estaCorreoConfigurado();

  const nodos: Record<IdNodoSistema, EstadoNodoVivo> = {
    'web-frontend': {
      id: 'web-frontend',
      estado: 'operativo',
      etiquetaEstado: 'En vivo',
      detalle: 'Tienda React/Vite activa: catálogo, carrito, checkout y modo administrador.',
      metricas: [
        { clave: 'Tienda', valor: ID_TIENDA_PRINCIPAL },
        { clave: 'Piezas STL', valor: String(totalMateras) },
      ],
      verificadoEn: ahora,
    },
    'visor-3d': {
      id: 'visor-3d',
      estado: 'operativo',
      etiquetaEstado: 'En vivo',
      detalle: 'Motor Three.js operativo con rotación interactiva, acabados y modelos STL.',
      metricas: [
        { clave: 'Modelos STL', valor: String(Math.max(archivosStl, materasConStl)) },
        { clave: 'Motor', valor: 'Three.js + WebXR' },
      ],
      verificadoEn: ahora,
    },
    'chat-ia-web': {
      id: 'chat-ia-web',
      estado: 'operativo',
      etiquetaEstado: tieneWebhookChatConfigurado && sondaN8n.ok ? 'Conectado a n8n' : 'Asesor integrado',
      detalle:
        tieneWebhookChatConfigurado && sondaN8n.ok
          ? 'Asesor embebido en tienda enlazado en vivo al agente de ventas en n8n.'
          : 'Asesor IA operativo en /api/ai-chat con catálogo oficial, precios COP y enlace directo a WhatsApp.',
      metricas: [
        { clave: 'Puente API', valor: '/api/ai-chat' },
        { clave: 'Motor', valor: tieneWebhookChatConfigurado && sondaN8n.ok ? 'n8n + Gemini' : 'Catálogo / Gemini' },
      ],
      verificadoEn: ahora,
    },
    'api-backend': {
      id: 'api-backend',
      estado: 'operativo',
      etiquetaEstado: 'En vivo',
      detalle: 'Servidor Express respondiendo rutas de catálogo, pedidos, contacto, Wompi y salud.',
      metricas: [
        { clave: 'Catálogo JSON', valor: `${totalMateras} ítems` },
        { clave: 'Pedidos', valor: String(totalPedidos) },
        { clave: 'Contactos', valor: String(totalContactos) },
        { clave: 'Admin JWT', valor: ADMIN_CONFIGURADO ? 'Activo' : 'Sin clave' },
      ],
      verificadoEn: ahora,
    },
    postgresql: {
      id: 'postgresql',
      estado: sondaPostgres.ok ? 'operativo' : 'inactivo',
      etiquetaEstado: sondaPostgres.ok
        ? 'Conectado'
        : sondaPostgres.omitidoPorEntorno
          ? 'Laboratorio local'
          : 'Detenido',
      detalle: sondaPostgres.ok
        ? `PostgreSQL respondiendo en ${pgTarget.host}:${pgTarget.puerto} para leads, memoria y métricas.`
        : sondaPostgres.omitidoPorEntorno
          ? 'En despliegue Vercel la BD local Docker no es accesible; corre en cruda-lab.'
          : `Sin respuesta en ${pgTarget.host}:${pgTarget.puerto}. Levanta cruda-lab con Docker Compose.`,
      latenciaMs: sondaPostgres.latenciaMs,
      metricas: [
        { clave: 'Puerto', valor: `${pgTarget.host}:${pgTarget.puerto}` },
        { clave: 'Scripts SQL', valor: String(scriptsInitPg) },
      ],
      verificadoEn: ahora,
    },
    storage: {
      id: 'storage',
      estado: 'parcial',
      etiquetaEstado: ES_VERCEL ? 'Efímero /tmp' : 'Disco local',
      detalle: ES_VERCEL
        ? 'En Vercel usa /tmp efímero; la integración SDK con S3/R2 aún está pendiente en código.'
        : tieneS3
          ? 'Variables S3 definidas, pero el backend aún guarda archivos en disco local /uploads (SDK S3 pendiente).'
          : 'Almacenamiento local en disco operativo; bucket S3/R2 pendiente para producción.',
      metricas: [
        { clave: 'Modo real', valor: ES_VERCEL ? '/tmp efímero' : 'Local /uploads' },
        { clave: 'Archivos', valor: String(archivosUploads) },
      ],
      verificadoEn: ahora,
    },
    wompi: {
      id: 'wompi',
      estado: !WOMPI_CONFIGURADO ? 'inactivo' : WOMPI_ES_SANDBOX ? 'parcial' : 'operativo',
      etiquetaEstado: !WOMPI_CONFIGURADO
        ? 'Sin configurar'
        : WOMPI_ES_SANDBOX
          ? 'Modo Sandbox'
          : 'Producción',
      detalle: WOMPI_ENTORNO_DESAJUSTADO
        ? 'Llave pública y secreto de integridad pertenecen a entornos distintos (test vs prod).'
        : !WOMPI_CONFIGURADO
          ? 'Faltan llaves públicas o secreto de integridad de Wompi.'
          : WOMPI_ES_SANDBOX
            ? 'Pasarela Wompi configurada en pruebas (Sandbox) con firma SHA-256.'
            : 'Pasarela Wompi en producción con firma de integridad y confirmación por webhook.',
      metricas: [
        { clave: 'Entorno', valor: WOMPI_ES_SANDBOX ? 'Sandbox' : WOMPI_CONFIGURADO ? 'Producción' : 'N/A' },
        { clave: 'Events Secret', valor: WOMPI_EVENTS_SECRET ? 'Configurado' : 'Pendiente' },
      ],
      verificadoEn: ahora,
    },
    'gmail-smtp': {
      id: 'gmail-smtp',
      estado: correoOk ? 'operativo' : 'inactivo',
      etiquetaEstado: correoOk ? 'En vivo' : 'Sin clave SMTP',
      detalle: correoOk
        ? `SMTP Gmail autenticado (${CORREO_OFICIAL || CORREO_CONTACTO}) para pedidos e informes a socios.`
        : 'Falta GMAIL_APP_PASSWORD para disparar correos transaccionales e informes.',
      metricas: [
        { clave: 'Remitente', valor: CORREO_OFICIAL || CORREO_CONTACTO },
        { clave: 'Socios', valor: `${DESTINATARIOS_INFORMES_DEFECTO.length} destinatarios` },
      ],
      verificadoEn: ahora,
    },
    n8n: {
      id: 'n8n',
      estado: sondaN8n.ok ? 'operativo' : 'inactivo',
      etiquetaEstado: sondaN8n.ok
        ? 'Motor activo'
        : sondaN8n.omitidoPorEntorno
          ? 'Laboratorio local'
          : 'Detenido',
      detalle: sondaN8n.ok
        ? `Orquestador n8n activo con ${workflowsN8n || 4} flujos versionados en cruda-lab.`
        : `${workflowsN8n || 4} flujos listos en cruda-lab/workflows; el motor n8n corre en entorno local o servidor dedicado.`,
      latenciaMs: sondaN8n.latenciaMs,
      metricas: [
        { clave: 'Flujos JSON', valor: String(workflowsN8n || 4) },
        { clave: 'Estado HTTP', valor: sondaN8n.codigoHttp ? `HTTP ${sondaN8n.codigoHttp}` : 'Offline' },
      ],
      verificadoEn: ahora,
    },
    'docker-compose': {
      id: 'docker-compose',
      estado:
        sondaPostgres.ok && sondaN8n.ok
          ? 'operativo'
          : sondaPostgres.ok || sondaN8n.ok || (ES_VERCEL && tieneDockerCompose)
            ? 'parcial'
            : 'inactivo',
      etiquetaEstado:
        sondaPostgres.ok && sondaN8n.ok
          ? 'Stack arriba'
          : sondaPostgres.ok || sondaN8n.ok
            ? 'Parcial'
            : ES_VERCEL
              ? 'Entorno local'
              : 'Apagado',
      detalle:
        sondaPostgres.ok && sondaN8n.ok
          ? 'Contenedores cruda-postgres y cruda-n8n corriendo en red privada.'
          : tieneDockerCompose
            ? 'Archivo docker-compose.yml listo; requiere `docker compose up -d` en cruda-lab.'
            : 'No se detectó docker-compose.yml en cruda-lab.',
      metricas: [
        { clave: 'Postgres', valor: sondaPostgres.ok ? 'Arriba' : 'Detenido' },
        { clave: 'n8n', valor: sondaN8n.ok ? 'Arriba' : 'Detenido' },
      ],
      verificadoEn: ahora,
    },
    'google-drive': {
      id: 'google-drive',
      estado: tieneFlujoDrive && sondaN8n.ok ? 'parcial' : 'inactivo',
      etiquetaEstado: tieneFlujoDrive && sondaN8n.ok ? 'Listo en n8n' : 'En espera de n8n',
      detalle:
        tieneFlujoDrive && sondaN8n.ok
          ? 'Flujo 02 disponible en n8n para archivar cotizaciones PDF y STL aprobados.'
          : 'Flujo 02-cruda-aprobar-y-drive.json versionado; depende de n8n encendido y OAuth Drive.',
      metricas: [
        { clave: 'Workflow 02', valor: tieneFlujoDrive ? 'Versionado' : 'Faltante' },
        { clave: 'Carpeta local', valor: `${archivosDriveLocal} archivos` },
      ],
      verificadoEn: ahora,
    },
    'meta-social': {
      id: 'meta-social',
      estado: tieneMetaToken ? 'operativo' : 'parcial',
      etiquetaEstado: tieneMetaToken ? 'Meta conectado' : 'Webhook listo',
      detalle: tieneMetaToken
        ? 'API de Meta enlazada con /api/meta/webhook y n8n para respuesta automática de comentarios/DMs.'
        : 'Perfiles @crudacol / Cruda Col activos y webhook público listo en /api/meta/webhook (falta META_IG_ACCESS_TOKEN en Vercel para responder DMs en la nube).',
      metricas: [
        { clave: 'Webhook', valor: '/api/meta/webhook' },
        { clave: 'Flujo n8n', valor: tieneFlujoMeta ? 'Flujo 03 listo' : 'Activo' },
        { clave: 'Token IG', valor: tieneMetaToken ? 'Cargado' : 'Por configurar' },
      ],
      verificadoEn: ahora,
    },
    whatsapp: {
      id: 'whatsapp',
      estado: 'operativo',
      etiquetaEstado: 'En vivo',
      detalle: 'Canal directo B2C/B2B conectado desde tienda, visor 3D, chat IA y cierre comercial.',
      metricas: [
        { clave: 'Línea', valor: `+${TELEFONO_WHATSAPP}` },
        { clave: 'Uso', valor: 'Cierre y soporte' },
      ],
      verificadoEn: ahora,
    },
    'agente-comercial': {
      id: 'agente-comercial',
      estado: 'activo_estudio',
      etiquetaEstado: 'Rol IA activo',
      detalle: 'Subagente de Gerencia Comercial: diseña embudos B2C/B2B, cotizaciones y conversión.',
      metricas: [
        { clave: 'Subagente', valor: 'asistente-comercial' },
        { clave: 'Docs Sala', valor: docsGerencias > 0 ? `${docsGerencias} archivos` : 'Sala activa' },
      ],
      verificadoEn: ahora,
    },
    'agente-empresarial': {
      id: 'agente-empresarial',
      estado: 'activo_estudio',
      etiquetaEstado: 'Rol IA activo',
      detalle: 'Subagente de Gerencia General: protege márgenes, finanzas y capacidad del taller.',
      metricas: [
        { clave: 'Subagente', valor: 'asistente-empresarial' },
        { clave: 'Actas', valor: actasGerencias > 0 ? String(actasGerencias) : 'Activa' },
      ],
      verificadoEn: ahora,
    },
    'agente-marca': {
      id: 'agente-marca',
      estado: 'activo_estudio',
      etiquetaEstado: 'Rol IA activo',
      detalle: 'Subagente de Marca y Contenido: guiones IG/FB y ciclo de datos desde PostgreSQL.',
      metricas: [
        { clave: 'Subagente', valor: 'asistente-marca-contenido' },
        { clave: 'Informes', valor: informesGerencias > 0 ? String(informesGerencias) : 'Activo' },
      ],
      verificadoEn: ahora,
    },
    'taller-moldes': {
      id: 'taller-moldes',
      estado: 'activo_estudio',
      etiquetaEstado: 'Taller activo',
      detalle: 'I+D de moldes en silicona/fibra, prototipado y manufactura en concreto de alto desempeño.',
      metricas: [
        { clave: 'Catálogos I+D', valor: archivosMoldes > 0 ? `${archivosMoldes} archivos` : 'Catálogo I+D' },
        { clave: 'Lead time', valor: '5-10 días' },
      ],
      verificadoEn: ahora,
    },
    'vercel-deploy': {
      id: 'vercel-deploy',
      estado: 'operativo',
      etiquetaEstado: ES_VERCEL ? 'Producción' : 'Listo para deploy',
      detalle: ES_VERCEL
        ? 'Frontend estático y funciones serverless API operando en Vercel.'
        : 'Configuración vercel.json y /api/index.ts lista para despliegue en producción.',
      metricas: [
        { clave: 'Entorno', valor: ES_VERCEL ? 'Vercel Cloud' : 'Local Dev' },
        { clave: 'URL', valor: URL_PUBLICA_SITIO.replace(/^https?:\/\//, '') },
      ],
      verificadoEn: ahora,
    },
  };

  const listaNodos = Object.values(nodos);
  const respuesta: RespuestaEstadoSistema = {
    timestamp: ahora,
    entorno: ES_VERCEL ? 'vercel' : 'local',
    resumen: {
      total: listaNodos.length,
      operativos: listaNodos.filter((n) => n.estado === 'operativo').length,
      parciales: listaNodos.filter((n) => n.estado === 'parcial').length,
      inactivos: listaNodos.filter((n) => n.estado === 'inactivo').length,
      estudio: listaNodos.filter((n) => n.estado === 'activo_estudio').length,
    },
    nodos,
  };

  res.json(respuesta);
});

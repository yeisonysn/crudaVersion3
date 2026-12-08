import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { CORREO_CONTACTO } from '../../compartido/constantes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RAIZ_SERVIDOR = path.resolve(__dirname, '..');

export const ES_VERCEL = Boolean(process.env.VERCEL);
export const ES_PRODUCCION = ES_VERCEL || process.env.NODE_ENV === 'production';
export const MODO_PRUEBAS_AUTH = process.env.STRICT_PRODUCTION_AUTH !== 'true';
export const PUERTO = Number(process.env.PORT) || 4000;

const limpiarEnv = (valor?: string): string => (valor || '').trim().replace(/^['"]|['"]$/g, '');

export const USUARIO_ADMIN = (process.env.ADMIN_USER || (MODO_PRUEBAS_AUTH ? 'admin' : '')).trim();
export const CLAVE_ADMIN = (process.env.ADMIN_PASSWORD || (MODO_PRUEBAS_AUTH ? '1234' : '')).trim();
export const SECRETO_JWT = (
  process.env.JWT_SECRET || (MODO_PRUEBAS_AUTH ? 'cruda-pruebas-jwt-secret-2026' : '')
).trim();

export const USUARIO_BACK = (process.env.BACK_USER || (MODO_PRUEBAS_AUTH ? 'back' : '')).trim();
export const CLAVE_BACK = (process.env.BACK_PASSWORD || (MODO_PRUEBAS_AUTH ? '1234' : '')).trim();
export const SECRETO_JWT_BACK = (
  SECRETO_JWT ||
  (process.env.BACK_JWT_SECRET || '').trim() ||
  (MODO_PRUEBAS_AUTH ? 'cruda-mapa-back-secret-2026' : '')
).trim();

const CLAVES_ADMIN_DEBILES = new Set(['1234', 'admin', 'password', '123456', 'changeme']);
const SECRETOS_JWT_DEBILES = new Set([
  'cruda_secret_change_me',
  'cruda_jwt_secret_change_in_production',
  'secret',
  'changeme',
]);

export const ADMIN_TIENE_CREDENCIALES_DEBILES =
  CLAVES_ADMIN_DEBILES.has(CLAVE_ADMIN.toLowerCase()) ||
  SECRETOS_JWT_DEBILES.has(SECRETO_JWT) ||
  (Boolean(SECRETO_JWT) && SECRETO_JWT.length < 16);

export const ADMIN_CONFIGURADO =
  Boolean(USUARIO_ADMIN && CLAVE_ADMIN && SECRETO_JWT) &&
  (MODO_PRUEBAS_AUTH || !ES_PRODUCCION || !ADMIN_TIENE_CREDENCIALES_DEBILES);

export const BACK_TIENE_CREDENCIALES_DEBILES =
  CLAVES_ADMIN_DEBILES.has(CLAVE_BACK.toLowerCase()) ||
  SECRETOS_JWT_DEBILES.has(SECRETO_JWT_BACK) ||
  (Boolean(SECRETO_JWT_BACK) && SECRETO_JWT_BACK.length < 16);

export const BACK_CONFIGURADO =
  Boolean(USUARIO_BACK && CLAVE_BACK && SECRETO_JWT_BACK) &&
  (MODO_PRUEBAS_AUTH || !ES_PRODUCCION || !BACK_TIENE_CREDENCIALES_DEBILES);

export const DIRECTORIO_UPLOADS_ESTATICO = path.join(RAIZ_SERVIDOR, 'uploads');
export const DIRECTORIO_DATOS_ESTATICO = path.join(RAIZ_SERVIDOR, 'data');
export const DIRECTORIO_UPLOADS = ES_VERCEL ? '/tmp/cruda-uploads' : DIRECTORIO_UPLOADS_ESTATICO;
export const DIRECTORIO_DATOS = ES_VERCEL ? '/tmp/cruda-data' : DIRECTORIO_DATOS_ESTATICO;

export const ARCHIVO_MATERAS = path.join(DIRECTORIO_DATOS, 'materas.json');
export const ARCHIVO_PEDIDOS = path.join(DIRECTORIO_DATOS, 'orders.json');
export const ARCHIVO_CONTACTOS = path.join(DIRECTORIO_DATOS, 'contacts.json');

export const CORREO_OFICIAL = process.env.GMAIL_USER || process.env.CRUDA_CONTACT_EMAIL || CORREO_CONTACTO;

export const URL_WEBHOOK_CHAT_N8N =
  process.env.N8N_CHAT_WEBHOOK_URL ||
  process.env.N8N_WEBHOOK_URL ||
  (ES_VERCEL ? '' : 'http://127.0.0.1:5678/webhook/cruda-agente-ventas/chat');

export const ORIGENES_PERMITIDOS = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const SECRETO_WEBHOOK_N8N = limpiarEnv(process.env.N8N_WEBHOOK_SECRET);

export const WOMPI_PUBLIC_KEY = limpiarEnv(process.env.WOMPI_PUBLIC_KEY);
export const WOMPI_PRIVATE_KEY = limpiarEnv(process.env.WOMPI_PRIVATE_KEY);
export const WOMPI_INTEGRITY_SECRET = limpiarEnv(process.env.WOMPI_INTEGRITY_SECRET);
export const WOMPI_EVENTS_SECRET = limpiarEnv(process.env.WOMPI_EVENTS_SECRET);
export const WOMPI_PUBLIC_KEY_VALIDA = WOMPI_PUBLIC_KEY.startsWith('pub_');
export const WOMPI_ES_SANDBOX = WOMPI_PUBLIC_KEY.startsWith('pub_test_');
export const WOMPI_ENTORNO_DESAJUSTADO =
  (WOMPI_PUBLIC_KEY.startsWith('pub_test_') && WOMPI_INTEGRITY_SECRET.startsWith('prod_')) ||
  (WOMPI_PUBLIC_KEY.startsWith('pub_prod_') && WOMPI_INTEGRITY_SECRET.startsWith('test_'));
export const WOMPI_API_BASE = WOMPI_ES_SANDBOX
  ? 'https://sandbox.wompi.co/v1'
  : 'https://production.wompi.co/v1';
export const WOMPI_CONFIGURADO = Boolean(
  WOMPI_PUBLIC_KEY_VALIDA && WOMPI_INTEGRITY_SECRET && !WOMPI_ENTORNO_DESAJUSTADO
);

export const URL_PUBLICA_SITIO = (
  process.env.PUBLIC_SITE_URL ||
  (ES_VERCEL && process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://cruda-kappa.vercel.app')
).replace(/\/+$/, '');

function asegurarArchivoSemilla(archivoDestino: string, nombreSemilla: string): void {
  try {
    if (!fs.existsSync(archivoDestino)) {
      const rutaSemilla = path.join(DIRECTORIO_DATOS_ESTATICO, nombreSemilla);
      const contenidoInicial = fs.existsSync(rutaSemilla) ? fs.readFileSync(rutaSemilla, 'utf-8') : '[]';
      fs.writeFileSync(archivoDestino, contenidoInicial, 'utf-8');
    }
  } catch {
    // Entorno con filesystem restringido: se delega al fallback de lectura
  }
}

export function inicializarAlmacenamiento(): void {
  for (const dir of [DIRECTORIO_UPLOADS, DIRECTORIO_DATOS]) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    } catch {
      // Ignorar en directorios de solo lectura
    }
  }

  asegurarArchivoSemilla(ARCHIVO_MATERAS, 'materas.json');
  asegurarArchivoSemilla(ARCHIVO_PEDIDOS, 'orders.json');
  asegurarArchivoSemilla(ARCHIVO_CONTACTOS, 'contacts.json');
}

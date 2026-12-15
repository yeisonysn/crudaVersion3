import express from 'express';
import cors from 'cors';
import {
  ADMIN_CONFIGURADO,
  ADMIN_TIENE_CREDENCIALES_DEBILES,
  ARCHIVO_MATERAS,
  DIRECTORIO_UPLOADS,
  DIRECTORIO_UPLOADS_ESTATICO,
  ES_PRODUCCION,
  ES_VERCEL,
  ORIGENES_PERMITIDOS,
  PUERTO,
  URL_PUBLICA_SITIO,
  inicializarAlmacenamiento,
} from './configuracion/entorno.js';
import { manejadorErroresGlobal } from './middlewares/manejoErrores.js';
import { autenticacionRutas } from './rutas/autenticacionRutas.js';
import { chatIaRutas } from './rutas/chatIaRutas.js';
import { contactoRutas } from './rutas/contactoRutas.js';
import { correoRutas } from './rutas/correoRutas.js';
import { materasRutas } from './rutas/materasRutas.js';
import { metaWebhookRutas } from './rutas/metaWebhookRutas.js';
import { oficinaIaRutas } from './rutas/oficinaIaRutas.js';
import { ogProductoRutas } from './rutas/ogProductoRutas.js';
import { pedidosRutas } from './rutas/pedidosRutas.js';
import { saludRutas } from './rutas/saludRutas.js';
import { sistemaRutas } from './rutas/sistemaRutas.js';
import { wompiRutas } from './rutas/wompiRutas.js';

inicializarAlmacenamiento();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (ES_PRODUCCION) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' https://unpkg.com https://checkout.wompi.co; style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://*.tile.openstreetmap.org https://*.wompi.co; connect-src 'self' https://*.wompi.co https://nominatim.openstreetmap.org; frame-src https://checkout.wompi.co; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
  );
  next();
});

const ORIGENES_DEV_PERMITIDOS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

app.use(
  cors({
    origin:
      ORIGENES_PERMITIDOS.length > 0
        ? ORIGENES_PERMITIDOS
        : ES_PRODUCCION
          ? [URL_PUBLICA_SITIO]
          : ORIGENES_DEV_PERMITIDOS,
    credentials: true,
  })
);
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      (req as unknown as { rawBody?: Buffer }).rawBody = buf;
    },
  })
);
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  },
  express.static(DIRECTORIO_UPLOADS),
  express.static(DIRECTORIO_UPLOADS_ESTATICO)
);

// Rutas Open Graph dinámicas para vista previa por producto (/producto/:slug)
app.use(ogProductoRutas);

// Registro modular de rutas API
app.use('/api', saludRutas);
app.use('/api', sistemaRutas);
app.use('/api', autenticacionRutas);
app.use('/api', materasRutas);
app.use('/api', pedidosRutas);
app.use('/api', contactoRutas);
app.use('/api', correoRutas);
app.use('/api', chatIaRutas);
app.use('/api', metaWebhookRutas);
app.use('/api', wompiRutas);
app.use('/api', oficinaIaRutas);

// Manejo global de errores
app.use(manejadorErroresGlobal);

if (!ES_VERCEL) {
  app.listen(PUERTO, () => {
    console.log(`\n  🪴  CRUDA API → http://localhost:${PUERTO}`);
    console.log(`  📂  Uploads  → ${DIRECTORIO_UPLOADS}`);
    console.log(`  📋  Datos    → ${ARCHIVO_MATERAS}\n`);
    if (!ADMIN_CONFIGURADO) {
      console.warn(
        '  ⚠️  Modo Admin deshabilitado: define ADMIN_USER, ADMIN_PASSWORD y JWT_SECRET en .env.'
      );
    } else if (ADMIN_TIENE_CREDENCIALES_DEBILES) {
      console.warn(
        '  ⚠️  Credenciales admin débiles/de ejemplo en .env. Cámbialas antes de desplegar a producción.'
      );
    }
  });
}

export default app;

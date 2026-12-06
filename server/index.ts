import express from 'express';
import cors from 'cors';
import {
  ARCHIVO_MATERAS,
  DIRECTORIO_UPLOADS,
  DIRECTORIO_UPLOADS_ESTATICO,
  ES_VERCEL,
  ORIGENES_PERMITIDOS,
  PUERTO,
  inicializarAlmacenamiento,
} from './configuracion/entorno.js';
import { manejadorErroresGlobal } from './middlewares/manejoErrores.js';
import { autenticacionRutas } from './rutas/autenticacionRutas.js';
import { chatIaRutas } from './rutas/chatIaRutas.js';
import { contactoRutas } from './rutas/contactoRutas.js';
import { correoRutas } from './rutas/correoRutas.js';
import { materasRutas } from './rutas/materasRutas.js';
import { pedidosRutas } from './rutas/pedidosRutas.js';
import { saludRutas } from './rutas/saludRutas.js';
import { wompiRutas } from './rutas/wompiRutas.js';

inicializarAlmacenamiento();

const app = express();

app.use(
  cors({
    origin: ORIGENES_PERMITIDOS.length > 0 ? ORIGENES_PERMITIDOS : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(DIRECTORIO_UPLOADS), express.static(DIRECTORIO_UPLOADS_ESTATICO));

// Registro modular de rutas API
app.use('/api', saludRutas);
app.use('/api', autenticacionRutas);
app.use('/api', materasRutas);
app.use('/api', pedidosRutas);
app.use('/api', contactoRutas);
app.use('/api', correoRutas);
app.use('/api', chatIaRutas);
app.use('/api', wompiRutas);

// Manejo global de errores
app.use(manejadorErroresGlobal);

if (!ES_VERCEL) {
  app.listen(PUERTO, () => {
    console.log(`\n  🪴  CRUDA API → http://localhost:${PUERTO}`);
    console.log(`  📂  Uploads  → ${DIRECTORIO_UPLOADS}`);
    console.log(`  📋  Datos    → ${ARCHIVO_MATERAS}\n`);
  });
}

export default app;

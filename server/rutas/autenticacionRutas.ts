import crypto from 'crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { ID_TIENDA_PRINCIPAL } from '../../compartido/constantes.js';
import {
  ADMIN_CONFIGURADO,
  BACK_CONFIGURADO,
  CLAVE_ADMIN,
  CLAVE_BACK,
  SECRETO_JWT,
  SECRETO_JWT_BACK,
  USUARIO_ADMIN,
  USUARIO_BACK,
} from '../configuracion/entorno.js';
import { crearLimitadorPeticiones } from '../middlewares/limitePeticiones.js';

export const autenticacionRutas = Router();

const limitadorLogin = crearLimitadorPeticiones({
  ventanaMs: 15 * 60 * 1000,
  maximo: 15,
  mensaje: 'Demasiados intentos de acceso. Espera unos minutos e intenta nuevamente.',
});

function compararSeguro(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

autenticacionRutas.post('/admin/login', limitadorLogin, (req, res) => {
  const { username, password } = (req.body || {}) as { username?: unknown; password?: unknown };
  if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
    res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    return;
  }

  const usuarioLimpio = username.trim();

  // Acceso exclusivo de solo lectura al Mapa del Sistema (deshabilitado con claves débiles en producción)
  const esUsuarioBack = Boolean(USUARIO_BACK) && usuarioLimpio.toLowerCase() === USUARIO_BACK.toLowerCase();
  if (BACK_CONFIGURADO && esUsuarioBack && compararSeguro(password, CLAVE_BACK)) {
    const tokenBack = jwt.sign(
      { role: 'BACK', username: USUARIO_BACK, storeId: ID_TIENDA_PRINCIPAL },
      SECRETO_JWT_BACK,
      { expiresIn: '8h' }
    );

    res.json({
      token: tokenBack,
      role: 'BACK',
      username: USUARIO_BACK,
      storeId: ID_TIENDA_PRINCIPAL,
      mensaje: 'Acceso al Mapa del Sistema activado.',
    });
    return;
  }

  if (!ADMIN_CONFIGURADO) {
    res.status(503).json({
      error:
        'Acceso administrativo deshabilitado: configura ADMIN_USER, ADMIN_PASSWORD y JWT_SECRET seguros en las variables de entorno.',
    });
    return;
  }

  const usuarioValido = usuarioLimpio.toLowerCase() === USUARIO_ADMIN.toLowerCase();
  const claveValida = compararSeguro(password, CLAVE_ADMIN);

  if (!usuarioValido || !claveValida) {
    res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    return;
  }

  const token = jwt.sign(
    { role: 'ADMIN', username: USUARIO_ADMIN, storeId: ID_TIENDA_PRINCIPAL },
    SECRETO_JWT,
    { expiresIn: '8h' }
  );

  res.json({
    token,
    role: 'ADMIN',
    username: USUARIO_ADMIN,
    storeId: ID_TIENDA_PRINCIPAL,
    mensaje: 'Sesión iniciada correctamente.',
  });
});

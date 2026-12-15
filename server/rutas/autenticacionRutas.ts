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
import {
  JWT_AUDIENCE_ADMIN,
  JWT_AUDIENCE_BACK,
  JWT_ISSUER,
  revocarTokenJti,
} from '../middlewares/autenticacion.js';
import { crearLimitadorPeticiones } from '../middlewares/limitePeticiones.js';
import { extraerIpCliente, registrarEventoSeguridad } from '../utilidades/seguridadLog.js';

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
      {
        expiresIn: '8h',
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE_BACK,
        jwtid: crypto.randomUUID(),
      }
    );

    registrarEventoSeguridad({
    evento: 'ADMIN_LOGIN_SUCCESS',
    severidad: 'INFO',
    ip: extraerIpCliente(req),
    ruta: req.originalUrl,
    usuario: USUARIO_ADMIN,
  });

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
    registrarEventoSeguridad({
      evento: 'ADMIN_LOGIN_FAILED',
      severidad: 'WARN',
      ip: extraerIpCliente(req),
      ruta: req.originalUrl,
      usuario: usuarioLimpio,
    });
    res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    return;
  }

  const token = jwt.sign(
    { role: 'ADMIN', username: USUARIO_ADMIN, storeId: ID_TIENDA_PRINCIPAL },
    SECRETO_JWT,
    {
      expiresIn: '8h',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE_ADMIN,
      jwtid: crypto.randomUUID(),
    }
  );

  registrarEventoSeguridad({
    evento: 'ADMIN_LOGIN_SUCCESS',
    severidad: 'INFO',
    ip: extraerIpCliente(req),
    ruta: req.originalUrl,
    usuario: USUARIO_ADMIN,
  });

  res.json({
    token,
    role: 'ADMIN',
    username: USUARIO_ADMIN,
    storeId: ID_TIENDA_PRINCIPAL,
    mensaje: 'Sesión iniciada correctamente.',
  });
});

autenticacionRutas.post('/admin/logout', (req, res) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    const token = auth.slice(7);
    const decodificado = jwt.decode(token);
    if (decodificado && typeof decodificado === 'object') {
      const { jti, exp } = decodificado as { jti?: unknown; exp?: unknown };
      if (typeof jti === 'string' && jti) {
        revocarTokenJti(jti, typeof exp === 'number' ? exp : undefined);
      }
    }
  }
  registrarEventoSeguridad({
    evento: 'ADMIN_LOGIN_SUCCESS',
    severidad: 'INFO',
    ip: extraerIpCliente(req),
    ruta: req.originalUrl,
    usuario: USUARIO_ADMIN,
  });

  res.json({ ok: true, mensaje: 'Sesión cerrada y token revocado.' });
});

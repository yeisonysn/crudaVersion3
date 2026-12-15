import type express from 'express';
import jwt from 'jsonwebtoken';
import {
  ADMIN_CONFIGURADO,
  BACK_CONFIGURADO,
  SECRETO_JWT,
  SECRETO_JWT_BACK,
} from '../configuracion/entorno.js';
import { extraerIpCliente, registrarEventoSeguridad } from '../utilidades/seguridadLog.js';

export const JWT_ISSUER = 'cruda-api';
export const JWT_AUDIENCE_ADMIN = 'cruda-admin';
export const JWT_AUDIENCE_BACK = 'cruda-back';

const tokensRevocados = new Map<string, number>();

export function revocarTokenJti(jti: string, expSegundos?: number): void {
  const ahora = Math.floor(Date.now() / 1000);
  for (const [id, exp] of tokensRevocados.entries()) {
    if (exp <= ahora) tokensRevocados.delete(id);
  }
  tokensRevocados.set(jti, expSegundos || ahora + 8 * 60 * 60);
}

function esTokenRevocado(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const jti = (payload as Record<string, unknown>).jti;
  if (typeof jti !== 'string' || !jti) return false;
  const exp = tokensRevocados.get(jti);
  if (!exp) return false;
  if (exp <= Math.floor(Date.now() / 1000)) {
    tokensRevocados.delete(jti);
    return false;
  }
  return true;
}

function extraerRol(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const role = (payload as Record<string, unknown>).role;
  return typeof role === 'string' ? role : null;
}

export function verificarToken(req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (!ADMIN_CONFIGURADO) {
    res.status(503).json({ error: 'Acceso administrativo no configurado en el servidor.' });
    return;
  }

  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token de autenticación requerido.' });
    return;
  }

  try {
    const payload = jwt.verify(auth.slice(7), SECRETO_JWT, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE_ADMIN,
    });
    if (esTokenRevocado(payload)) {
      res.status(401).json({ error: 'Sesión cerrada o revocada. Inicia sesión nuevamente.' });
      return;
    }
    if (extraerRol(payload) !== 'ADMIN') {
      registrarEventoSeguridad({
        evento: 'AUTH_FORBIDDEN_ROLE',
        severidad: 'WARN',
        ip: extraerIpCliente(req),
        ruta: req.originalUrl,
      });
      res.status(403).json({ error: 'Permisos insuficientes. Este acceso requiere rol de administrador.' });
      return;
    }
    next();
  } catch {
    registrarEventoSeguridad({
      evento: 'AUTH_INVALID_TOKEN',
      severidad: 'WARN',
      ip: extraerIpCliente(req),
      ruta: req.originalUrl,
    });
    res.status(401).json({ error: 'Sesión expirada o token inválido. Inicia sesión nuevamente.' });
  }
}

export function verificarTokenSistema(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticación requerida para consultar el mapa del sistema.' });
    return;
  }

  const token = auth.slice(7);

  if (ADMIN_CONFIGURADO && SECRETO_JWT) {
    try {
      const payload = jwt.verify(token, SECRETO_JWT, {
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE_ADMIN,
      });
      if (!esTokenRevocado(payload) && extraerRol(payload) === 'ADMIN') {
        next();
        return;
      }
    } catch {
      // Continuar verificando con secreto de mapa BACK
    }
  }

  if (BACK_CONFIGURADO && SECRETO_JWT_BACK) {
    try {
      const payload = jwt.verify(token, SECRETO_JWT_BACK, {
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE_BACK,
      });
      if (!esTokenRevocado(payload) && extraerRol(payload) === 'BACK') {
        next();
        return;
      }
    } catch {
      // Token inválido
    }
  }

  res.status(401).json({ error: 'Sesión expirada o token inválido. Inicia sesión nuevamente.' });
}

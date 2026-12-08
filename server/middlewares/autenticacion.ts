import type express from 'express';
import jwt from 'jsonwebtoken';
import {
  ADMIN_CONFIGURADO,
  BACK_CONFIGURADO,
  SECRETO_JWT,
  SECRETO_JWT_BACK,
} from '../configuracion/entorno.js';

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
    const payload = jwt.verify(auth.slice(7), SECRETO_JWT);
    if (extraerRol(payload) !== 'ADMIN') {
      res.status(403).json({ error: 'Permisos insuficientes. Este acceso requiere rol de administrador.' });
      return;
    }
    next();
  } catch {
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

  if (SECRETO_JWT) {
    try {
      const payload = jwt.verify(token, SECRETO_JWT);
      const rol = extraerRol(payload);
      if (rol === 'ADMIN' || rol === 'BACK') {
        next();
        return;
      }
    } catch {
      // Continuar verificando con secreto de mapa BACK
    }
  }

  if (BACK_CONFIGURADO && SECRETO_JWT_BACK) {
    try {
      const payload = jwt.verify(token, SECRETO_JWT_BACK);
      if (extraerRol(payload) === 'BACK') {
        next();
        return;
      }
    } catch {
      // Token inválido
    }
  }

  res.status(401).json({ error: 'Sesión expirada o token inválido. Inicia sesión nuevamente.' });
}

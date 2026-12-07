import type express from 'express';
import jwt from 'jsonwebtoken';
import { ADMIN_CONFIGURADO, SECRETO_JWT } from '../configuracion/entorno.js';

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
    jwt.verify(auth.slice(7), SECRETO_JWT);
    next();
  } catch {
    res.status(401).json({ error: 'Sesión expirada o token inválido. Inicia sesión nuevamente.' });
  }
}

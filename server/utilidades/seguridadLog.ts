import type express from 'express';

export type NivelEventoSeguridad = 'INFO' | 'WARN' | 'CRITICAL';

export interface EventoSeguridad {
  evento: string;
  severidad: NivelEventoSeguridad;
  ip?: string;
  ruta?: string;
  usuario?: string;
  detalle?: string;
}

export function extraerIpCliente(req?: express.Request): string | undefined {
  if (!req) return undefined;
  return req.ip || req.socket?.remoteAddress || undefined;
}

export function registrarEventoSeguridad(datos: EventoSeguridad): void {
  const registro = {
    ts: new Date().toISOString(),
    canal: 'CRUDA_APPSEC',
    ...datos,
  };
  const linea = `[CRUDA_SEC] ${JSON.stringify(registro)}`;
  if (datos.severidad === 'CRITICAL') {
    console.error(linea);
  } else if (datos.severidad === 'WARN') {
    console.warn(linea);
  } else {
    console.info(linea);
  }
}

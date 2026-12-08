export type IdCapaArquitectura =
  | 'producto_digital'
  | 'core_backend'
  | 'automatizacion'
  | 'canales'
  | 'gobierno_ia'
  | 'fisico_infra';

export type EstadoTestigo = 'operativo' | 'parcial' | 'inactivo' | 'activo_estudio';

export type IdNodoSistema =
  | 'web-frontend'
  | 'visor-3d'
  | 'chat-ia-web'
  | 'api-backend'
  | 'postgresql'
  | 'storage'
  | 'wompi'
  | 'gmail-smtp'
  | 'n8n'
  | 'docker-compose'
  | 'google-drive'
  | 'meta-social'
  | 'whatsapp'
  | 'agente-comercial'
  | 'agente-empresarial'
  | 'agente-marca'
  | 'taller-moldes'
  | 'vercel-deploy';

export const TODOS_LOS_IDS_NODOS: readonly IdNodoSistema[] = [
  'web-frontend',
  'visor-3d',
  'chat-ia-web',
  'api-backend',
  'postgresql',
  'storage',
  'wompi',
  'gmail-smtp',
  'n8n',
  'docker-compose',
  'google-drive',
  'meta-social',
  'whatsapp',
  'agente-comercial',
  'agente-empresarial',
  'agente-marca',
  'taller-moldes',
  'vercel-deploy',
] as const;

export interface MetricaNodo {
  clave: string;
  valor: string;
}

export interface EstadoNodoVivo {
  id: IdNodoSistema;
  estado: EstadoTestigo;
  etiquetaEstado: string;
  detalle: string;
  latenciaMs?: number;
  metricas?: MetricaNodo[];
  verificadoEn: string;
}

export interface ResumenEstadoSistema {
  total: number;
  operativos: number;
  parciales: number;
  inactivos: number;
  estudio: number;
}

export interface RespuestaEstadoSistema {
  timestamp: string;
  entorno: 'vercel' | 'local';
  resumen: ResumenEstadoSistema;
  nodos: Record<IdNodoSistema, EstadoNodoVivo>;
}

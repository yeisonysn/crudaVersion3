import type {
  AgenteOficinaIa,
  AparienciaAvatar16Bit,
  AreaEmpresaCruda,
  AreaVacanteIa,
  ConfiguracionConectorAgente,
  EstadoAgenteIa,
  EstadoVacanteIa,
  PrioridadTareaIa,
  SnapshotOficinaIa,
  TareaOficinaIa,
  TipoConectorAgente,
  VacanteOficinaIa,
  ZonaOficinaId,
} from '../../compartido/oficinaIa';
import { peticionApi } from './apiCliente';

export interface PayloadCrearAgenteIa {
  nombre: string;
  cargo: string;
  area: AreaEmpresaCruda;
  descripcion: string;
  instruccionesSistema: string;
  zonaBase?: ZonaOficinaId;
  estacionId?: string;
  estado?: EstadoAgenteIa;
  apariencia: AparienciaAvatar16Bit;
  conector: ConfiguracionConectorAgente;
}

export interface PayloadActualizarAgenteIa {
  nombre?: string;
  cargo?: string;
  area?: AreaEmpresaCruda;
  descripcion?: string;
  instruccionesSistema?: string;
  estado?: EstadoAgenteIa;
  mensajeEstado?: string;
  zonaBase?: ZonaOficinaId;
  estacionId?: string;
  apariencia?: Partial<AparienciaAvatar16Bit>;
  conector?: ConfiguracionConectorAgente;
}

export interface PayloadCrearTareaIa {
  titulo: string;
  instrucciones: string;
  agenteId: string;
  prioridad: PrioridadTareaIa;
  autoEjecutar?: boolean;
}

export interface PayloadCrearVacanteIa {
  cargo: string;
  area: AreaVacanteIa;
  resumen: string;
  disparadorNegocio: string;
  impactoEsperado: string;
  integracionesSugeridas: string[];
  conectorRecomendado: TipoConectorAgente;
  instruccionesBase: string;
  prioridad: PrioridadTareaIa;
  estado?: EstadoVacanteIa;
}

export function obtenerSnapshotOficinaIa(token: string): Promise<SnapshotOficinaIa> {
  return peticionApi<SnapshotOficinaIa>('/admin/oficina-ia/estado', {
    method: 'GET',
    token,
  });
}

export function crearAgenteOficinaIa(
  token: string,
  payload: PayloadCrearAgenteIa
): Promise<{ agente: AgenteOficinaIa; snapshot: SnapshotOficinaIa }> {
  return peticionApi<{ agente: AgenteOficinaIa; snapshot: SnapshotOficinaIa }>(
    '/admin/oficina-ia/agentes',
    {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }
  );
}

export function actualizarAgenteOficinaIa(
  token: string,
  agenteId: string,
  payload: PayloadActualizarAgenteIa
): Promise<{ agente: AgenteOficinaIa; snapshot: SnapshotOficinaIa }> {
  return peticionApi<{ agente: AgenteOficinaIa; snapshot: SnapshotOficinaIa }>(
    `/admin/oficina-ia/agentes/${encodeURIComponent(agenteId)}`,
    {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    }
  );
}

export function eliminarAgenteOficinaIa(
  token: string,
  agenteId: string
): Promise<{ snapshot: SnapshotOficinaIa }> {
  return peticionApi<{ snapshot: SnapshotOficinaIa }>(
    `/admin/oficina-ia/agentes/${encodeURIComponent(agenteId)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export function crearYEjecutarTareaOficinaIa(
  token: string,
  payload: PayloadCrearTareaIa
): Promise<{ tarea: TareaOficinaIa; snapshot: SnapshotOficinaIa }> {
  return peticionApi<{ tarea: TareaOficinaIa; snapshot: SnapshotOficinaIa }>(
    '/admin/oficina-ia/tareas',
    {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }
  );
}

export function reejecutarTareaOficinaIa(
  token: string,
  tareaId: string
): Promise<{ tarea: TareaOficinaIa; snapshot: SnapshotOficinaIa }> {
  return peticionApi<{ tarea: TareaOficinaIa; snapshot: SnapshotOficinaIa }>(
    `/admin/oficina-ia/tareas/${encodeURIComponent(tareaId)}/ejecutar`,
    {
      method: 'POST',
      token,
    }
  );
}

export function crearVacanteOficinaIa(
  token: string,
  payload: PayloadCrearVacanteIa
): Promise<{ vacante: VacanteOficinaIa; snapshot: SnapshotOficinaIa }> {
  return peticionApi<{ vacante: VacanteOficinaIa; snapshot: SnapshotOficinaIa }>(
    '/admin/oficina-ia/vacantes',
    {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    }
  );
}

export function contratarVacanteOficinaIa(
  token: string,
  vacanteId: string
): Promise<{
  agente: AgenteOficinaIa;
  vacante: VacanteOficinaIa;
  snapshot: SnapshotOficinaIa;
}> {
  return peticionApi<{
    agente: AgenteOficinaIa;
    vacante: VacanteOficinaIa;
    snapshot: SnapshotOficinaIa;
  }>(`/admin/oficina-ia/vacantes/${encodeURIComponent(vacanteId)}/contratar`, {
    method: 'POST',
    token,
  });
}

export function eliminarVacanteOficinaIa(
  token: string,
  vacanteId: string
): Promise<{ snapshot: SnapshotOficinaIa }> {
  return peticionApi<{ snapshot: SnapshotOficinaIa }>(
    `/admin/oficina-ia/vacantes/${encodeURIComponent(vacanteId)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export function alternarReunionOficinaIa(
  token: string,
  activa: boolean,
  tema?: string
): Promise<{ snapshot: SnapshotOficinaIa }> {
  return peticionApi<{ snapshot: SnapshotOficinaIa }>('/admin/oficina-ia/reunion', {
    method: 'POST',
    token,
    body: JSON.stringify({ activa, tema }),
  });
}

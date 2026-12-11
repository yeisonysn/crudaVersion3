import type { HistorialEliminadosAdmin, MateraStlServidor } from '../tipos/tienda';
import { peticionApi } from './apiCliente';

export async function obtenerMateras(): Promise<MateraStlServidor[]> {
  return peticionApi<MateraStlServidor[]>('/materas');
}

export async function subirMatera(token: string, formulario: FormData): Promise<MateraStlServidor> {
  const respuesta = await peticionApi<{ matera: MateraStlServidor }>('/materas', {
    method: 'POST',
    token,
    body: formulario,
  });
  return respuesta.matera;
}

export async function actualizarMatera(
  token: string,
  id: string,
  datos: FormData | Record<string, unknown>
): Promise<MateraStlServidor> {
  const body = datos instanceof FormData ? datos : JSON.stringify(datos);
  const respuesta = await peticionApi<{ matera: MateraStlServidor }>(`/materas/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body,
  });
  return respuesta.matera;
}

export async function eliminarMatera(token: string, id: string): Promise<void> {
  await peticionApi<{ mensaje: string }>(`/materas/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export async function eliminarTodasLasMateras(token: string): Promise<{ deletedCount: number }> {
  return peticionApi<{ deletedCount: number }>('/materas', {
    method: 'DELETE',
    token,
  });
}

export async function obtenerHistorialEliminados(
  token: string
): Promise<HistorialEliminadosAdmin> {
  return peticionApi<HistorialEliminadosAdmin>('/admin/historial-eliminados', {
    token,
  });
}

export async function restaurarMateraEliminada(
  token: string,
  id: string
): Promise<MateraStlServidor> {
  const respuesta = await peticionApi<{ matera: MateraStlServidor }>(
    `/admin/materas/${encodeURIComponent(id)}/restaurar`,
    {
      method: 'POST',
      token,
    }
  );
  return respuesta.matera;
}

export async function eliminarMateraDefinitivo(token: string, id: string): Promise<void> {
  await peticionApi<{ mensaje: string }>(
    `/admin/materas/${encodeURIComponent(id)}/permanente`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export async function restaurarTamanoEliminado(
  token: string,
  materaId: string,
  registroId: string
): Promise<MateraStlServidor> {
  const respuesta = await peticionApi<{ matera: MateraStlServidor }>(
    `/admin/materas/${encodeURIComponent(materaId)}/tamanos/${encodeURIComponent(registroId)}/restaurar`,
    {
      method: 'POST',
      token,
    }
  );
  return respuesta.matera;
}

export async function descartarTamanoEliminado(
  token: string,
  materaId: string,
  registroId: string
): Promise<void> {
  await peticionApi<{ mensaje: string }>(
    `/admin/materas/${encodeURIComponent(materaId)}/tamanos/${encodeURIComponent(registroId)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

import { peticionApi } from './apiCliente';

export type RolAcceso = 'ADMIN' | 'BACK';

export interface RespuestaLoginAdmin {
  token: string;
  role: RolAcceso;
  username: string;
}

export async function iniciarSesionAdmin(
  username: string,
  password: string
): Promise<RespuestaLoginAdmin> {
  const respuesta = await peticionApi<{
    token: string;
    role?: string;
    username?: string;
  }>('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });

  return {
    token: respuesta.token,
    role: respuesta.role === 'BACK' ? 'BACK' : 'ADMIN',
    username: respuesta.username || username,
  };
}

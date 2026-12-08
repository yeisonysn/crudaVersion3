import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import {
  ETIQUETAS_ESTADO_PEDIDO,
  TRANSICIONES_PEDIDO_VALIDAS,
  type EstadoPedido,
} from '../../compartido/constantes';
import { iniciarSesionAdmin, type RolAcceso } from '../servicios/adminServicio';
import { actualizarEstadoPedido, obtenerPedidosAdmin } from '../servicios/pedidosServicio';
import { obtenerEstadoWompi } from '../servicios/wompiServicio';
import type { RespuestaPedido } from '../tipos/tienda';
import { obtenerMensajeError } from '../utilidades/errores';
import { formatearPrecioCop } from '../utilidades/formato';

interface PropiedadesModalAdmin {
  abierto: boolean;
  alCerrar: () => void;
  token: string;
  alIniciarSesion: (token: string, rol: RolAcceso) => void;
  alCerrarSesion: () => void;
  notificar: (mensaje: string) => void;
}

export const ModalAdmin: React.FC<PropiedadesModalAdmin> = ({
  abierto,
  alCerrar,
  token,
  alIniciarSesion,
  alCerrarSesion,
  notificar,
}) => {
  const dialogoRef = useRef<HTMLDialogElement>(null);

  const [usuario, setUsuario] = useState<string>('');
  const [clave, setClave] = useState<string>('');
  const [errorLogin, setErrorLogin] = useState<string | null>(null);
  const [ingresando, setIngresando] = useState<boolean>(false);

  const [pedidosAdmin, setPedidosAdmin] = useState<RespuestaPedido[]>([]);
  const [cargandoPedidos, setCargandoPedidos] = useState<boolean>(false);
  const [actualizandoPedidoId, setActualizandoPedidoId] = useState<string | null>(null);
  const [estadoWompi, setEstadoWompi] = useState<{
    configured: boolean;
    sandbox: boolean;
    eventsConfigured: boolean;
  } | null>(null);

  const cargarEstadoWompi = useCallback(async () => {
    try {
      const estado = await obtenerEstadoWompi();
      setEstadoWompi(estado);
    } catch {
      setEstadoWompi(null);
    }
  }, []);

  const cargarPedidos = useCallback(
    async (jwtToken: string) => {
      if (!jwtToken) return;
      setCargandoPedidos(true);
      try {
        const lista = await obtenerPedidosAdmin(jwtToken);
        setPedidosAdmin(lista);
      } catch (err: unknown) {
        const msg = obtenerMensajeError(err, 'No se pudieron cargar los pedidos.');
        notificar(msg);
        if (msg.toLowerCase().includes('expirada') || msg.toLowerCase().includes('token')) {
          alCerrarSesion();
        }
      } finally {
        setCargandoPedidos(false);
      }
    },
    [alCerrarSesion, notificar]
  );

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) {
      dialogo.showModal();
      if (token) {
        cargarPedidos(token);
        cargarEstadoWompi();
      }
    } else if (!abierto && dialogo.open) {
      dialogo.close();
    }
  }, [abierto, token, cargarPedidos, cargarEstadoWompi]);

  const manejarLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin(null);
    setIngresando(true);
    const usuarioLimpio = usuario.trim();

    try {
      const sesion = await iniciarSesionAdmin(usuarioLimpio, clave);
      setClave('');
      alIniciarSesion(sesion.token, sesion.role);
      if (sesion.role === 'ADMIN') {
        cargarEstadoWompi();
        notificar('Modo Admin activado directamente en el catálogo');
      }
    } catch (err: unknown) {
      setErrorLogin(obtenerMensajeError(err, 'Usuario o contraseña incorrectos.'));
    } finally {
      setIngresando(false);
    }
  };

  const manejarCambioEstadoPedido = async (idPedido: string, nuevoEstado: EstadoPedido) => {
    if (!token) return;
    setActualizandoPedidoId(idPedido);
    try {
      const actualizado = await actualizarEstadoPedido(token, idPedido, nuevoEstado);
      setPedidosAdmin((prev) => prev.map((p) => (p.id === actualizado.id ? actualizado : p)));
      notificar(`Pedido ${actualizado.orderNumber} actualizado a ${ETIQUETAS_ESTADO_PEDIDO[nuevoEstado].etiqueta}`);
    } catch (err: unknown) {
      notificar(obtenerMensajeError(err, 'Error al actualizar estado del pedido.'));
    } finally {
      setActualizandoPedidoId(null);
    }
  };

  return (
    <dialog
      ref={dialogoRef}
      onClose={alCerrar}
      className="w-full max-w-2xl bg-[#FDFCFA] text-[#191B1B] border border-[#111313] p-6 shadow-2xl m-auto"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[#EAE5DC] mb-4">
        <h3 className="font-serif text-2xl text-[#111313]">
          {token ? 'Gestión de Pedidos CRUDA' : 'Acceso a Modo Administrador'}
        </h3>
        <button type="button" onClick={alCerrar} className="p-1 hover:text-[#B6A17E]" aria-label="Cerrar panel admin">
          <X className="w-5 h-5" />
        </button>
      </div>

      {!token ? (
        <form onSubmit={manejarLogin} className="space-y-4 max-w-sm mx-auto py-4">
          <p className="font-mono text-[11px] text-[#5C5C57]">
            Ingresa con <span className="font-semibold text-[#111313]">admin</span> para gestionar catálogo y pedidos, o con <span className="font-semibold text-[#111313]">back</span> para abrir el Mapa Vivo del Sistema.
          </p>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">Usuario Administrador</label>
            <input
              type="text"
              required
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              placeholder="admin"
              autoComplete="username"
              className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2.5 text-xs font-mono outline-none focus:border-[#111313]"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">
              Contraseña de Administrador
            </label>
            <input
              type="password"
              required
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              placeholder="••••"
              autoComplete="current-password"
              className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2.5 text-xs font-mono outline-none focus:border-[#111313]"
            />
          </div>
          {errorLogin && <p className="text-xs font-mono text-red-600">{errorLogin}</p>}
          <button
            type="submit"
            disabled={ingresando}
            className="w-full py-2.5 bg-[#111313] hover:bg-[#2B2D2D] disabled:opacity-50 text-[#FDFCFA] font-mono text-xs uppercase font-bold transition-colors"
          >
            {ingresando ? 'Ingresando...' : 'Activar Modo Admin'}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-[#5C5C57]">
              Pedidos registrados: <strong className="text-[#111313]">{pedidosAdmin.length}</strong>
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => cargarPedidos(token)}
                disabled={cargandoPedidos}
                className="inline-flex items-center gap-1 text-[10px] uppercase text-[#111313] hover:text-[#8C7A5E]"
              >
                <RefreshCw className={`w-3 h-3 ${cargandoPedidos ? 'animate-spin' : ''}`} />
                <span>Actualizar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEstadoWompi(null);
                  alCerrarSesion();
                  alCerrar();
                }}
                className="text-[10px] uppercase text-[#8C8C87] hover:text-red-700"
              >
                Cerrar sesión
              </button>
            </div>
          </div>

          {estadoWompi && (
            <div className="px-3 py-2 border border-[#EAE5DC] bg-[#FAF8F5] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
              <span className="flex items-center gap-1.5 text-[#191B1B]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    !estadoWompi.configured
                      ? 'bg-red-500'
                      : estadoWompi.sandbox
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                  }`}
                />
                <span>
                  Wompi:{' '}
                  <strong>
                    {!estadoWompi.configured
                      ? 'No configurada'
                      : estadoWompi.sandbox
                        ? 'Sandbox (Pruebas)'
                        : 'Producción'}
                  </strong>
                </span>
              </span>
              <span className={estadoWompi.eventsConfigured ? 'text-emerald-700' : 'text-[#8C8C87]'}>
                Webhook: <strong>{estadoWompi.eventsConfigured ? 'Activo' : 'Sin configurar'}</strong>
              </span>
            </div>
          )}

          <div className="space-y-3 max-h-80 overflow-y-auto">
            {pedidosAdmin.length === 0 ? (
              <p className="font-mono text-xs text-[#8C8C87] text-center py-6">
                {cargandoPedidos ? 'Cargando pedidos...' : 'No hay pedidos registrados aún.'}
              </p>
            ) : (
              pedidosAdmin.map((o) => {
                const estadoActual = o.status as EstadoPedido;
                const siguientes = TRANSICIONES_PEDIDO_VALIDAS[estadoActual] || [];
                return (
                  <div key={o.id} className="p-3 border border-[#EAE5DC] bg-[#FAF8F5] text-xs space-y-2">
                    <div className="flex justify-between font-mono font-bold">
                      <span>{o.orderNumber}</span>
                      <span className="text-[#8C7A5E]">
                        {ETIQUETAS_ESTADO_PEDIDO[estadoActual]?.etiqueta || o.status}
                      </span>
                    </div>
                    <p className="text-[#5C5C57]">
                      Cliente: {o.customer.fullName} · {o.customer.phone} · {o.customer.city}
                    </p>
                    <p className="font-mono font-semibold">Total: ${formatearPrecioCop(o.total)} COP</p>

                    {siguientes.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#EAE5DC]">
                        {siguientes.map((sig) => (
                          <button
                            key={sig}
                            type="button"
                            disabled={actualizandoPedidoId === o.id}
                            onClick={() => manejarCambioEstadoPedido(o.id, sig)}
                            className="px-2.5 py-1 bg-[#111313] hover:bg-[#B6A17E] text-[#FDFCFA] hover:text-[#111313] font-mono text-[10px] uppercase transition-colors disabled:opacity-50"
                          >
                            → {ETIQUETAS_ESTADO_PEDIDO[sig].etiqueta}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </dialog>
  );
};

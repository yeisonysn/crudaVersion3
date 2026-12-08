import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import type {
  EstadoTestigo,
  IdNodoSistema,
  RespuestaEstadoSistema,
} from '../../compartido/sistemaArquitectura';
import { iniciarSesionAdmin } from '../servicios/adminServicio';
import { obtenerMensajeError } from '../utilidades/errores';
import { navegarA } from '../utilidades/navegacion';
import { BarraProcesosSuperior } from './BarraProcesosSuperior';
import {
  MAPAS_PROCESOS,
  NODOS_ARQUITECTURA,
  calcularResaltadoEcosistema,
  crearEstadoFallbackCliente,
  type ModoResaltado,
} from './datosMapa';
import { LienzoMapaDinamico } from './LienzoMapaDinamico';
import { PanelInspectorNodo } from './PanelInspectorNodo';

function crearPosicionesIniciales(): Record<IdNodoSistema, { x: number; y: number }> {
  const mapa = {} as Record<IdNodoSistema, { x: number; y: number }>;
  for (const nodo of NODOS_ARQUITECTURA) {
    mapa[nodo.id] = { x: nodo.x, y: nodo.y };
  }
  return mapa;
}

function leerTokenMapa(): string {
  try {
    return (
      sessionStorage.getItem('cruda_admin_token') ||
      sessionStorage.getItem('cruda_back_token') ||
      ''
    );
  } catch {
    return '';
  }
}

export function AplicacionMapaSistema() {
  const [token, setToken] = useState<string>(() => leerTokenMapa());
  const [usuarioLogin, setUsuarioLogin] = useState<string>('');
  const [claveLogin, setClaveLogin] = useState<string>('');
  const [errorLogin, setErrorLogin] = useState<string | null>(null);
  const [ingresando, setIngresando] = useState<boolean>(false);

  const [telemetria, setTelemetria] = useState<RespuestaEstadoSistema>(() =>
    crearEstadoFallbackCliente()
  );
  const [cargandoSondeo, setCargandoSondeo] = useState<boolean>(false);
  const [idMapaActivo, setIdMapaActivo] = useState<string>('ecosistema');
  const [pasoActivoIdx, setPasoActivoIdx] = useState<number>(0);
  const [nodoSeleccionado, setNodoSeleccionado] = useState<IdNodoSistema | null>(null);
  const [nodoHover, setNodoHover] = useState<IdNodoSistema | null>(null);
  const [modoResaltado, setModoResaltado] = useState<ModoResaltado>('ruta_completa');
  const [filtroEstado, setFiltroEstado] = useState<EstadoTestigo | 'todos'>('todos');
  const [modoSimulacion, setModoSimulacion] = useState<boolean>(false);
  const [posiciones, setPosiciones] = useState<Record<IdNodoSistema, { x: number; y: number }>>(
    () => crearPosicionesIniciales()
  );

  const mapaActivo = useMemo(
    () => MAPAS_PROCESOS.find((m) => m.id === idMapaActivo) ?? MAPAS_PROCESOS[0],
    [idMapaActivo]
  );

  const limpiarSesionMapa = useCallback(() => {
    try {
      sessionStorage.removeItem('cruda_back_token');
    } catch {
      // Ignorar en navegación privada
    }
    setToken('');
  }, []);

  const consultarEstadoVivo = useCallback(async () => {
    if (!token) return;
    setCargandoSondeo(true);
    try {
      const resp = await fetch('/api/sistema/estado', {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (resp.status === 401 || resp.status === 403) {
        try {
          sessionStorage.removeItem('cruda_back_token');
          sessionStorage.removeItem('cruda_admin_token');
        } catch {
          // Ignorar
        }
        setToken('');
        setErrorLogin('Tu sesión expiró. Ingresa nuevamente para ver el mapa.');
        return;
      }
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const datos = (await resp.json()) as RespuestaEstadoSistema;
      if (datos && datos.nodos && datos.resumen) {
        setTelemetria(datos);
      }
    } catch {
      setTelemetria(crearEstadoFallbackCliente());
    } finally {
      setCargandoSondeo(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void consultarEstadoVivo();
    const intervalo = window.setInterval(() => {
      void consultarEstadoVivo();
    }, 15000);
    return () => window.clearInterval(intervalo);
  }, [token, consultarEstadoVivo]);

  useEffect(() => {
    if (!token) return;
    const manejarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNodoSeleccionado(null);
      } else if (e.key === 'ArrowRight' && mapaActivo.pasos.length > 0) {
        setPasoActivoIdx((idx) => (idx + 1) % mapaActivo.pasos.length);
      } else if (e.key === 'ArrowLeft' && mapaActivo.pasos.length > 0) {
        setPasoActivoIdx((idx) => (idx - 1 + mapaActivo.pasos.length) % mapaActivo.pasos.length);
      }
    };
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, [token, mapaActivo]);

  const manejarLoginMapa = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin(null);
    setIngresando(true);
    try {
      const sesion = await iniciarSesionAdmin(usuarioLogin.trim(), claveLogin);
      setClaveLogin('');
      const claveStorage = sesion.role === 'ADMIN' ? 'cruda_admin_token' : 'cruda_back_token';
      try {
        sessionStorage.setItem(claveStorage, sesion.token);
      } catch {
        // Ignorar
      }
      setToken(sesion.token);
    } catch (err: unknown) {
      setErrorLogin(obtenerMensajeError(err, 'Usuario o contraseña incorrectos.'));
    } finally {
      setIngresando(false);
    }
  };

  const manejarCambiarMapa = useCallback((nuevoId: string) => {
    setIdMapaActivo(nuevoId);
    setPasoActivoIdx(0);
    setNodoHover(null);
  }, []);

  const manejarCambiarModoResaltado = useCallback((nuevoModo: ModoResaltado) => {
    setModoResaltado(nuevoModo);
    if (nuevoModo === 'apagado') {
      setNodoHover(null);
    }
  }, []);

  const manejarSeleccionarPaso = useCallback((idx: number) => {
    setPasoActivoIdx(idx);
  }, []);

  const manejarMoverNodo = useCallback((id: IdNodoSistema, x: number, y: number) => {
    setPosiciones((prev) => ({
      ...prev,
      [id]: { x, y },
    }));
  }, []);

  const manejarRestablecerPosiciones = useCallback(() => {
    setPosiciones(crearPosicionesIniciales());
  }, []);

  const esEcosistema = mapaActivo.id === 'ecosistema';

  const resaltadoEcosistema = useMemo(() => {
    if (!esEcosistema) {
      return calcularResaltadoEcosistema(null, modoResaltado, false);
    }
    const nodoObjetivo = nodoSeleccionado ?? (modoResaltado !== 'apagado' ? nodoHover : null);
    return calcularResaltadoEcosistema(nodoObjetivo, modoResaltado, Boolean(nodoSeleccionado));
  }, [esEcosistema, nodoSeleccionado, nodoHover, modoResaltado]);

  const resumenEfectivo = useMemo(() => {
    if (!modoSimulacion) return telemetria.resumen;
    return {
      total: telemetria.resumen.total,
      operativos: telemetria.resumen.total,
      parciales: 0,
      inactivos: 0,
      estudio: 0,
    };
  }, [modoSimulacion, telemetria.resumen]);

  if (!token) {
    return (
      <div className="min-h-screen bg-[#0E1010] mapa-grilla-puntos text-[#F1F0EB] flex flex-col items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md bg-[#16191A]/95 backdrop-blur-md border border-[#2C3032] shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-[#26292A] pb-4">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#B6A17E] block">
                CRUDA · Arquitectura & Flujos
              </span>
              <h1 className="font-serif text-2xl text-[#F1F0EB] mt-1">Acceso al Mapa del Sistema</h1>
            </div>
            <div className="w-10 h-10 bg-[#111313] border border-[#B6A17E]/50 flex items-center justify-center">
              <Lock className="w-4 h-4 text-[#B6A17E]" />
            </div>
          </div>

          <p className="font-mono text-[11px] text-[#A7A7A2] leading-relaxed">
            Vista privada para socios e ingeniería. Ingresa con tus credenciales de acceso (<span className="text-[#F1F0EB]">back</span> o <span className="text-[#F1F0EB]">admin</span>) para ver testigos en vivo y flujogramas.
          </p>

          <form onSubmit={manejarLoginMapa} className="space-y-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
                Usuario
              </label>
              <input
                type="text"
                required
                value={usuarioLogin}
                onChange={(e) => setUsuarioLogin(e.target.value)}
                placeholder="back"
                autoComplete="username"
                className="w-full bg-[#111313] border border-[#2C3032] focus:border-[#B6A17E] p-2.5 text-xs font-mono text-[#F1F0EB] outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={claveLogin}
                onChange={(e) => setClaveLogin(e.target.value)}
                placeholder="••••"
                autoComplete="current-password"
                className="w-full bg-[#111313] border border-[#2C3032] focus:border-[#B6A17E] p-2.5 text-xs font-mono text-[#F1F0EB] outline-none"
              />
            </div>

            {errorLogin && <p className="font-mono text-xs text-red-400">{errorLogin}</p>}

            <button
              type="submit"
              disabled={ingresando}
              className="w-full py-2.5 bg-[#B6A17E] hover:bg-[#C7B390] disabled:opacity-50 text-[#111313] font-mono text-xs uppercase font-bold tracking-wider transition-colors"
            >
              {ingresando ? 'Verificando...' : 'Entrar al Mapa'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => navegarA('/')}
            className="w-full py-2 border border-[#26292A] hover:border-[#B6A17E]/50 text-[#A7A7A2] hover:text-[#F1F0EB] font-mono text-[11px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a la Tienda</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0E1010] text-[#F1F0EB] flex flex-col font-sans selection:bg-[#B6A17E]/30">
      <BarraProcesosSuperior
        resumen={resumenEfectivo}
        estadosNodos={telemetria.nodos}
        mapaActivo={mapaActivo}
        alCambiarMapa={manejarCambiarMapa}
        pasoActivoIdx={pasoActivoIdx}
        alSeleccionarPaso={manejarSeleccionarPaso}
        modoResaltado={modoResaltado}
        alCambiarModoResaltado={manejarCambiarModoResaltado}
        resaltadoActivo={resaltadoEcosistema}
        alSoltarFijado={() => setNodoSeleccionado(null)}
        filtroEstado={filtroEstado}
        alCambiarFiltroEstado={setFiltroEstado}
        modoSimulacion={modoSimulacion}
        alAlternarModoSimulacion={() => setModoSimulacion((v) => !v)}
        cargandoSondeo={cargandoSondeo}
        alRefrescarSondeo={() => void consultarEstadoVivo()}
        ultimaActualizacion={telemetria.timestamp}
        alVolverTienda={() => navegarA('/')}
        alCerrarSesionMapa={() => {
          limpiarSesionMapa();
          navegarA('/');
        }}
      />

      <LienzoMapaDinamico
        posiciones={posiciones}
        alMoverNodo={manejarMoverNodo}
        alRestablecerPosiciones={manejarRestablecerPosiciones}
        estadosNodos={telemetria.nodos}
        mapaActivo={mapaActivo}
        pasoActivoIdx={pasoActivoIdx}
        nodoSeleccionado={nodoSeleccionado}
        alSeleccionarNodo={setNodoSeleccionado}
        alCambiarNodoHover={setNodoHover}
        resaltadoEcosistema={resaltadoEcosistema}
        filtroEstado={filtroEstado}
        modoSimulacion={modoSimulacion}
      />

      {nodoSeleccionado && (
        <PanelInspectorNodo
          nodoId={nodoSeleccionado}
          estadosNodos={telemetria.nodos}
          modoSimulacion={modoSimulacion}
          alCerrar={() => setNodoSeleccionado(null)}
          alSeleccionarNodo={setNodoSeleccionado}
          alCambiarMapa={(idMapa) => {
            manejarCambiarMapa(idMapa);
            setNodoSeleccionado(null);
          }}
        />
      )}
    </div>
  );
}

export default AplicacionMapaSistema;

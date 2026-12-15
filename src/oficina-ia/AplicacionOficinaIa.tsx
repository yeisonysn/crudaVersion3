import React, { useCallback, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Building2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { AgenteOficinaIa, AreaVacanteIa } from '../../compartido/oficinaIa';
import { usarToast } from '../hooks/usarToast';
import { iniciarSesionAdmin } from '../servicios/adminServicio';
import { obtenerMensajeError } from '../utilidades/errores';
import { navegarA } from '../utilidades/navegacion';
import { usarOficinaIa } from './hooks/usarOficinaIa';
import { LienzoOficinaIsometrica } from './motor-isometrico/LienzoOficinaIsometrica';
import { ModalAgenteOficina } from './paneles/ModalAgenteOficina';
import { ModalVacanteOficina } from './paneles/ModalVacanteOficina';
import { PanelControlOficina } from './paneles/PanelControlOficina';

function leerTokenAdminExclusivo(): string {
  try {
    return sessionStorage.getItem('cruda_admin_token') || '';
  } catch {
    return '';
  }
}

export function AplicacionOficinaIa() {
  const { mensajeToast, mostrarToast } = usarToast();
  const [token, setToken] = useState<string>(() => leerTokenAdminExclusivo());

  // Estado de autenticación exclusiva ADMIN
  const [usuarioLogin, setUsuarioLogin] = useState<string>('');
  const [claveLogin, setClaveLogin] = useState<string>('');
  const [errorLogin, setErrorLogin] = useState<string | null>(null);
  const [ingresando, setIngresando] = useState<boolean>(false);

  // Modales de creación / edición
  const [modalAgenteAbierto, setModalAgenteAbierto] = useState<boolean>(false);
  const [agenteEditando, setAgenteEditando] = useState<AgenteOficinaIa | null>(null);
  const [modalVacanteAbierto, setModalVacanteAbierto] = useState<boolean>(false);
  const [areaInicialVacante, setAreaInicialVacante] = useState<AreaVacanteIa>('ventas');

  const limpiarSesionInvalida = useCallback(() => {
    try {
      sessionStorage.removeItem('cruda_admin_token');
    } catch {
      // Ignorar
    }
    setToken('');
    setErrorLogin('Tu sesión de administrador expiró o no tiene permisos suficientes.');
  }, []);

  const {
    snapshot,
    sincronizando,
    ejecutandoTarea,
    procesandoAccion,
    agenteSeleccionadoId,
    agenteSeleccionado,
    reunionActiva,
    setAgenteSeleccionadoId,
    recargarEstado,
    cambiarEstadoAgente,
    guardarAgente,
    retirarAgente,
    asignarYEjecutarTarea,
    reintentarTarea,
    proyectarNuevaVacante,
    contratarVacante,
    eliminarVacante,
    alternarReunion,
  } = usarOficinaIa(token, limpiarSesionInvalida, mostrarToast);

  const manejarLoginAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin(null);
    setIngresando(true);
    try {
      const sesion = await iniciarSesionAdmin(usuarioLogin.trim(), claveLogin);
      setClaveLogin('');
      if (sesion.role !== 'ADMIN') {
        setErrorLogin(
          'Acceso restringido: la Oficina IA solo está autorizada para administradores principales.'
        );
        return;
      }
      try {
        sessionStorage.setItem('cruda_admin_token', sesion.token);
      } catch {
        // Ignorar en modo privado
      }
      setToken(sesion.token);
      mostrarToast('Bienvenido a la Oficina Virtual de Agentes IA CRUDA.');
    } catch (err: unknown) {
      setErrorLogin(obtenerMensajeError(err, 'Credenciales de administrador inválidas.'));
    } finally {
      setIngresando(false);
    }
  };

  const manejarCerrarSesion = () => {
    try {
      sessionStorage.removeItem('cruda_admin_token');
    } catch {
      // Ignorar
    }
    setToken('');
    navegarA('/');
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-[#0D0E10] mapa-grilla-puntos text-[#F3F0EA] flex flex-col items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md bg-[#161514] border-2 border-[#B6A17E] shadow-[8px_8px_0_#000] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between border-b-2 border-[#2A2825] pb-4">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#D2BC9B] block">
                CRUDA · Centro de Operaciones 16-Bit
              </span>
              <h1 className="font-serif text-2xl text-[#F3F0EA] mt-1">Acceso a Oficina IA</h1>
            </div>
            <div className="w-10 h-10 bg-[#111110] border-2 border-[#D2BC9B] flex items-center justify-center">
              <Lock className="w-4 h-4 text-[#D2BC9B]" />
            </div>
          </div>

          <p className="font-mono text-[11px] text-[#A7A299] leading-relaxed">
            Módulo administrativo privado. Ingresa con tus credenciales de{' '}
            <strong className="text-[#F3F0EA]">administrador autenticado</strong> para gestionar
            agentes IA, despachar tareas y proyectar vacantes.
          </p>

          <form onSubmit={manejarLoginAdmin} className="space-y-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A299] mb-1">
                Usuario Administrador
              </label>
              <input
                type="text"
                required
                autoFocus
                value={usuarioLogin}
                onChange={(e) => setUsuarioLogin(e.target.value)}
                placeholder="admin"
                autoComplete="username"
                className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2.5 text-xs font-mono text-[#F3F0EA] outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A299] mb-1">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={claveLogin}
                onChange={(e) => setClaveLogin(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2.5 text-xs font-mono text-[#F3F0EA] outline-none"
              />
            </div>

            {errorLogin && (
              <p className="font-mono text-xs text-red-400 bg-red-950/40 border border-red-500/40 p-2.5">
                {errorLogin}
              </p>
            )}

            <button
              type="submit"
              disabled={ingresando}
              className="w-full py-2.5 bg-[#D2BC9B] hover:bg-[#E2CEAC] disabled:opacity-50 text-[#111313] border-2 border-[#111313] shadow-[3px_3px_0_#000] font-mono text-xs uppercase font-bold tracking-wider transition-colors"
            >
              {ingresando ? 'Autenticando...' : 'Entrar a Oficina IA'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => navegarA('/')}
            className="w-full py-2 border border-[#2F2C27] hover:border-[#B6A17E] text-[#A7A299] hover:text-[#F3F0EA] font-mono text-[11px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a la Tienda CRUDA</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#0D0E10] text-[#F3F0EA] flex flex-col font-sans selection:bg-[#D2BC9B]/30">
      {/* Encabezado Administrativo Retro-Brutalista CRUDA */}
      <header className="bg-[#151413] border-b-2 border-[#2C2925] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 bg-[#D2BC9B] text-[#111313] border-2 border-[#111110] shadow-[2px_2px_0_#000] flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-lg text-[#F3F0EA] truncate">
                CRUDA · Oficina Virtual de Agentes IA
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/15 border border-emerald-400/40 font-mono text-[9px] uppercase text-emerald-300">
                <ShieldCheck className="w-3 h-3" />
                Admin Autenticado
              </span>
            </div>
            <p className="font-mono text-[10px] text-[#9A948A] truncate">
              Centro de operaciones isométrico 16-bit · {snapshot.agentes.length} agentes activos ·{' '}
              {snapshot.vacantes.filter((v) => v.estado !== 'cubierta').length} vacantes IA proyectadas
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase">
          <button
            type="button"
            onClick={() => void recargarEstado(false)}
            disabled={sincronizando}
            className="px-2.5 py-1.5 bg-[#1D1C1A] border border-[#33302B] hover:border-[#D2BC9B] text-[#D8D3C8] inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${sincronizando ? 'animate-spin text-[#D2BC9B]' : ''}`} />
            <span>Sincronizar</span>
          </button>

          <button
            type="button"
            onClick={() => navegarA('/mapa')}
            className="px-2.5 py-1.5 bg-[#1D1C1A] border border-[#33302B] hover:border-emerald-400/70 text-[#E5E0D6] inline-flex items-center gap-1.5"
          >
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span>Mapa Sistema</span>
          </button>

          <button
            type="button"
            onClick={() => navegarA('/')}
            className="px-3 py-1.5 bg-[#D2BC9B] hover:bg-[#E2CEAC] text-[#111313] border border-[#111110] font-bold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a Tienda</span>
          </button>

          <button
            type="button"
            onClick={manejarCerrarSesion}
            className="px-2.5 py-1.5 bg-[#1D1C1A] border border-[#33302B] hover:border-red-500/60 text-[#A7A299] hover:text-red-300 inline-flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Salir</span>
          </button>
        </div>
      </header>

      {/* Layout Principal: Sala Isométrica 16-Bit + Panel de Control */}
      <main className="flex-1 flex flex-col lg:flex-row gap-3 p-3 min-h-0 overflow-y-auto lg:overflow-hidden">
        <LienzoOficinaIsometrica
          agentes={snapshot.agentes}
          agenteSeleccionadoId={agenteSeleccionadoId}
          alSeleccionarAgente={setAgenteSeleccionadoId}
          conectores={snapshot.conectores}
          reunionActiva={reunionActiva}
          alAlternarReunion={() => void alternarReunion()}
          ejecutandoAccion={procesandoAccion}
        />

        <PanelControlOficina
          agentes={snapshot.agentes}
          agenteSeleccionado={agenteSeleccionado}
          tareas={snapshot.tareas}
          vacantes={snapshot.vacantes}
          actividades={snapshot.actividades}
          ejecutandoTarea={ejecutandoTarea}
          procesandoAccion={procesandoAccion}
          alSeleccionarAgente={setAgenteSeleccionadoId}
          alCambiarEstadoAgente={(id, est, zona) => void cambiarEstadoAgente(id, est, zona)}
          alAbrirCrearAgente={() => {
            setAgenteEditando(null);
            setModalAgenteAbierto(true);
          }}
          alAbrirEditarAgente={(ag) => {
            setAgenteEditando(ag);
            setModalAgenteAbierto(true);
          }}
          alEliminarAgente={(ag) => void retirarAgente(ag)}
          alAsignarTarea={asignarYEjecutarTarea}
          alReintentarTarea={(tid, aid) => void reintentarTarea(tid, aid)}
          alAbrirCrearVacante={(area) => {
            setAreaInicialVacante(area || 'ventas');
            setModalVacanteAbierto(true);
          }}
          alContratarVacante={(vid) => void contratarVacante(vid)}
          alEliminarVacante={(vid) => void eliminarVacante(vid)}
        />
      </main>

      {/* Modales nativos <dialog> */}
      <ModalAgenteOficina
        abierto={modalAgenteAbierto}
        agenteEditar={agenteEditando}
        guardando={procesandoAccion}
        alCerrar={() => setModalAgenteAbierto(false)}
        alGuardar={guardarAgente}
      />

      <ModalVacanteOficina
        abierto={modalVacanteAbierto}
        guardando={procesandoAccion}
        areaInicial={areaInicialVacante}
        alCerrar={() => setModalVacanteAbierto(false)}
        alCrear={proyectarNuevaVacante}
      />

      {mensajeToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-[#141312] text-[#F3F0EA] font-mono text-xs px-4 py-2.5 border-2 border-[#D2BC9B] shadow-[4px_4px_0_#000]"
        >
          {mensajeToast}
        </div>
      )}
    </div>
  );
}

export default AplicacionOficinaIa;

import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { enviarMensajeChatIa, obtenerContextoSocial } from '../servicios/chatIaServicio';
import { obtenerMensajeError } from '../utilidades/errores';

interface MensajeChat {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface PropiedadesDrawerChatIa {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
}

const SUGERENCIAS_RAPIDAS = [
  '¿Qué materas tienen disponibles en catálogo y sus precios?',
  'Recomiéndame una matera mediana para interior en Bogotá',
  'Quiero cotizar 2 Cilindro Puro Bisel 45° talla M',
] as const;

function horaActualColombia(): string {
  return new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

function crearMensajeBienvenida(): MensajeChat {
  return {
    id: 'welcome-cruda-ai',
    role: 'assistant',
    content:
      'Hola, soy el asesor arquitectónico de CRUDA. Puedo consultar precios y disponibilidad oficial en COP, recomendarte materas según tu espacio y preparar una cotización formal para confirmación de nuestro equipo. ¿En qué te asesoro hoy?',
    timestamp: horaActualColombia(),
  };
}

export const DrawerChatIa: React.FC<PropiedadesDrawerChatIa> = ({ isOpen, onOpen, onClose }) => {
  const [sessionId, setSessionId] = useState<string>(() => {
    try {
      const guardada = localStorage.getItem('cruda_n8n_session_id');
      if (guardada) return guardada;
      const nueva = `cruda-web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem('cruda_n8n_session_id', nueva);
      return nueva;
    } catch {
      return `cruda-web-${Date.now()}`;
    }
  });

  const [mensajes, setMensajes] = useState<MensajeChat[]>(() => {
    try {
      const guardado = localStorage.getItem('cruda_n8n_chat_history');
      return guardado ? (JSON.parse(guardado) as MensajeChat[]) : [crearMensajeBienvenida()];
    } catch {
      return [crearMensajeBienvenida()];
    }
  });

  const [entrada, setEntrada] = useState<string>('');
  const [cargando, setCargando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [contextoSocial] = useState(() => obtenerContextoSocial());
  const finMensajesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('cruda_n8n_chat_history', JSON.stringify(mensajes));
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [mensajes]);

  useEffect(() => {
    if (!isOpen) return;
    finMensajesRef.current?.scrollIntoView({ behavior: 'smooth' });
    const timer = setTimeout(() => inputRef.current?.focus(), 150);
    return () => clearTimeout(timer);
  }, [isOpen, mensajes, cargando]);

  const reiniciarSesion = () => {
    const nueva = `cruda-web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setSessionId(nueva);
    setMensajes([crearMensajeBienvenida()]);
    setMensajeError(null);
    try {
      localStorage.setItem('cruda_n8n_session_id', nueva);
      localStorage.removeItem('cruda_n8n_chat_history');
    } catch {
      // Ignorar
    }
  };

  const enviarMensaje = async (textoForzado?: string) => {
    const textoLimpio = (textoForzado ?? entrada).trim();
    if (!textoLimpio || cargando) return;

    const mensajeUsuario: MensajeChat = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: textoLimpio,
      timestamp: horaActualColombia(),
    };

    setMensajes((prev) => [...prev, mensajeUsuario]);
    if (!textoForzado) setEntrada('');
    setCargando(true);
    setMensajeError(null);

    try {
      const respuesta = await enviarMensajeChatIa(textoLimpio, sessionId, contextoSocial);
      setMensajes((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: respuesta,
          timestamp: horaActualColombia(),
        },
      ]);
    } catch (err: unknown) {
      setMensajeError(obtenerMensajeError(err, 'No fue posible conectar con el asesor IA.'));
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-3 px-4 py-3.5 bg-[#111313] hover:bg-[#2B2D2D] text-[#FDFCFA] border border-[#B6A17E]/60 shadow-2xl transition-all group"
          aria-label="Abrir chat con Asesor IA CRUDA"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#25D366]" />
          </span>
          <Sparkles className="w-4 h-4 text-[#B6A17E] group-hover:rotate-12 transition-transform" />
          <div className="text-left">
            <span className="block font-mono text-[11px] uppercase tracking-widest font-bold leading-none">
              Asesor IA · n8n
            </span>
            <span className="block font-mono text-[9px] text-[#B6A17E] tracking-wider mt-0.5">
              Cotizador en línea
            </span>
          </div>
        </button>
      )}

      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-[#111313]/30 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none sm:pointer-events-none"
        />
      )}

      <aside
        aria-label="Asesor de Ventas IA CRUDA"
        className={`fixed top-0 right-0 z-50 h-full w-full sm:w-[410px] bg-[#FDFCFA] border-l border-[#111313] shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="p-4 bg-[#111313] text-[#FDFCFA] border-b border-[#2B2D2D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-[#B6A17E]/20 border border-[#B6A17E] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[#B6A17E]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-base tracking-wider font-bold text-[#FDFCFA]">ASESOR CRUDA IA</h3>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#25D366]/20 text-[#25D366] font-mono text-[9px] uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#25D366]" />
                  Gemini · n8n
                </span>
              </div>
              <p className="font-mono text-[10px] text-[#B6A17E]">Catálogo y Cotizaciones con PostgreSQL Blindado</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={reiniciarSesion}
              title="Nueva conversación"
              className="p-1.5 text-[#8C8C87] hover:text-[#FDFCFA] border border-transparent hover:border-[#303333] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Cerrar chat"
              className="p-1.5 text-[#8C8C87] hover:text-[#FDFCFA] border border-transparent hover:border-[#303333] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-4 py-2 bg-[#FAF8F5] border-b border-[#EAE5DC] flex items-center justify-between gap-2 font-mono text-[10px] text-[#5C5C57]">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0" />
            <span className="truncate">Precios oficiales por PostgreSQL · Aprobación humana</span>
          </div>
          {contextoSocial?.ref && (
            <span className="shrink-0 px-1.5 py-0.5 bg-[#111313] text-[#B6A17E] text-[9px] uppercase">
              {contextoSocial.ref}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FDFCFA]">
          {mensajes.map((msg) => (
            <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[86%] p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#111313] text-[#FDFCFA] border border-[#111313]'
                    : 'bg-[#FAF8F5] text-[#191B1B] border border-[#EAE5DC]'
                }`}
              >
                {msg.content}
              </div>
              <span className="font-mono text-[9px] text-[#8C8C87] mt-1 px-1">
                {msg.role === 'user' ? 'Tú' : 'CRUDA IA'} · {msg.timestamp}
              </span>
            </div>
          ))}

          {cargando && (
            <div className="flex flex-col items-start">
              <div className="bg-[#FAF8F5] border border-[#EAE5DC] px-4 py-3 text-xs font-mono text-[#5C5C57] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#B6A17E] animate-ping" />
                <span>Consultando n8n &amp; PostgreSQL...</span>
              </div>
            </div>
          )}

          {mensajeError && (
            <div className="p-3 bg-red-50 border border-red-300 text-red-800 font-mono text-[11px]">
              {mensajeError}
            </div>
          )}

          <div ref={finMensajesRef} />
        </div>

        {mensajes.length <= 2 && !cargando && (
          <div className="px-4 py-2.5 bg-[#FAF8F5] border-t border-[#EAE5DC] space-y-1.5">
            <span className="block font-mono text-[9px] uppercase tracking-wider text-[#8C8C87]">
              Preguntas rápidas:
            </span>
            <div className="flex flex-col gap-1.5">
              {SUGERENCIAS_RAPIDAS.map((sugerencia) => (
                <button
                  key={sugerencia}
                  type="button"
                  onClick={() => enviarMensaje(sugerencia)}
                  className="text-left px-2.5 py-1.5 bg-[#FDFCFA] hover:bg-[#111313] hover:text-[#FDFCFA] border border-[#EAE5DC] font-mono text-[10px] text-[#191B1B] transition-colors truncate"
                >
                  → {sugerencia}
                </button>
              ))}
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            enviarMensaje();
          }}
          className="p-3 bg-[#FAF8F5] border-t border-[#EAE5DC] flex gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={entrada}
            onChange={(e) => setEntrada(e.target.value)}
            disabled={cargando}
            placeholder="Pregunta por materas, precios o cotiza aquí..."
            className="flex-1 bg-[#FDFCFA] text-[#111313] placeholder:text-[#6B6B66] caret-[#111313] border border-[#D5CFC4] focus:border-[#111313] px-3 py-2.5 text-xs font-medium outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={cargando || !entrada.trim()}
            className="px-4 py-2.5 bg-[#111313] hover:bg-[#2B2D2D] disabled:opacity-40 text-[#FDFCFA] font-mono text-xs uppercase flex items-center justify-center transition-colors"
            aria-label="Enviar mensaje"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </aside>
    </>
  );
};

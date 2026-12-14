import React, { useState } from 'react';
import { Mail, MessageSquare, ShieldCheck, Truck } from 'lucide-react';
import { CORREO_CONTACTO } from '../../compartido/constantes';
import { enviarConsultaContacto } from '../servicios/contactoServicio';
import type { FormularioContacto } from '../tipos/tienda';
import { obtenerMensajeError } from '../utilidades/errores';
import { construirEnlaceWhatsapp } from '../utilidades/formato';

const FORMULARIO_INICIAL: FormularioContacto = {
  name: '',
  phone: '',
  email: '',
  message: '',
};

export const ContactoSeccion: React.FC = () => {
  const [formulario, setFormulario] = useState<FormularioContacto>(FORMULARIO_INICIAL);
  const [estadoEnvio, setEstadoEnvio] = useState<{ texto: string; esError: boolean } | null>(null);
  const [enviando, setEnviando] = useState<boolean>(false);

  const manejarEnvio = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setEstadoEnvio(null);
    try {
      await enviarConsultaContacto(formulario);
      setEstadoEnvio({
        texto: '¡Mensaje recibido! Nos comunicaremos a tu WhatsApp en breve.',
        esError: false,
      });
      setFormulario(FORMULARIO_INICIAL);
    } catch (err: unknown) {
      setEstadoEnvio({
        texto: obtenerMensajeError(err, 'Error al enviar mensaje.'),
        esError: true,
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section id="contacto" className="py-20 bg-[#111110] text-[#F3F0EA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-6 space-y-6">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#B6A17E] block mb-1.5">
                Atención Inmediata
              </span>
              <h2 className="font-serif text-4xl sm:text-[52px] leading-[1.04] tracking-[-0.02em] font-normal text-[#F1F0EB]">
                Compra y asesoría <em className="italic">personalizada</em>
              </h2>
            </div>

            <p className="font-sans text-[15px] text-[#A7A7A2] font-normal leading-[1.68]">
              ¿Buscas asesoría para elegir tus materas, medidas especiales o deseas consultar disponibilidad inmediata? Escríbenos directamente a nuestra línea de WhatsApp.
            </p>

            <div className="border border-[#25D366]/40 bg-[#25D366]/10 p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#25D366] text-[#111313] flex items-center justify-center rounded-full">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-2xl leading-[1.15] font-normal text-[#F1F0EB]">
                    Canal Comercial Oficial
                  </h3>
                  <p className="font-mono text-xs tracking-[0.04em] text-[#C8C7C2]">+57 304 389 5930</p>
                </div>
              </div>

              <p className="font-sans text-[13px] text-[#C8C7C2] leading-relaxed">
                Atención personalizada de lunes a sábado de 8:00 AM a 6:00 PM. Despachos y visitas a taller en Bogotá con cita previa.
              </p>

              <a
                href={construirEnlaceWhatsapp('Hola CRUDA, deseo consultar sobre sus materas de concreto.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full py-3 bg-[#25D366] hover:bg-[#20ba5a] text-[#111313] font-sans text-[12px] uppercase tracking-[0.12em] font-semibold transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Iniciar Chat en WhatsApp</span>
              </a>
            </div>

            <div className="border border-[#2A2E30] bg-[#181B1C] p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#111313] border border-[#2E3335] text-[#B6A17E] flex items-center justify-center rounded-full shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-[0.15em] text-[#B6A17E]">
                    Correo Oficial
                  </span>
                  <a
                    href={`mailto:${CORREO_CONTACTO}`}
                    className="font-mono text-xs tracking-[0.04em] text-[#F1F0EB] hover:text-[#B6A17E] transition-colors"
                  >
                    {CORREO_CONTACTO}
                  </a>
                </div>
              </div>
              <a
                href={`mailto:${CORREO_CONTACTO}?subject=${encodeURIComponent('Consulta CRUDA — Materas de Concreto')}`}
                className="px-3.5 py-2 border border-[#B6A17E]/60 text-[#F1F0EB] hover:bg-[#B6A17E] hover:text-[#111313] font-mono text-[10px] uppercase tracking-[0.12em] transition-colors shrink-0"
              >
                Escribir
              </a>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 font-mono text-xs text-[#A7A7A2]">
              <div className="flex items-start gap-2">
                <Truck className="w-4 h-4 text-[#B6A17E] shrink-0 mt-0.5" />
                <span>Envíos en huacal de madera a toda Colombia</span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#B6A17E] shrink-0 mt-0.5" />
                <span>5 años de garantía estructural</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#181B1C] border border-[#2A2E30] p-6 sm:p-8 text-[#E2E0D8]">
            <h3 className="font-serif text-[26px] leading-[1.15] tracking-[-0.015em] font-normal text-[#F1F0EB] mb-4">
              Enviar mensaje al taller
            </h3>
            <form onSubmit={manejarEnvio} className="space-y-4">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  value={formulario.name}
                  onChange={(e) => setFormulario({ ...formulario, name: e.target.value })}
                  placeholder="Ej. Juan Pérez"
                  className="w-full bg-[#111313] border border-[#2E3335] text-[#F1F0EB] placeholder:text-[#6E7274] px-3.5 py-2.5 text-xs font-sans outline-none focus:border-[#B6A17E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
                    Celular / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formulario.phone}
                    onChange={(e) => setFormulario({ ...formulario, phone: e.target.value })}
                    placeholder="+57 300 000 0000"
                    className="w-full bg-[#111313] border border-[#2E3335] text-[#F1F0EB] placeholder:text-[#6E7274] px-3.5 py-2.5 text-xs font-mono outline-none focus:border-[#B6A17E]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    value={formulario.email}
                    onChange={(e) => setFormulario({ ...formulario, email: e.target.value })}
                    placeholder="tu@correo.com"
                    className="w-full bg-[#111313] border border-[#2E3335] text-[#F1F0EB] placeholder:text-[#6E7274] px-3.5 py-2.5 text-xs font-sans outline-none focus:border-[#B6A17E]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-wider text-[#A7A7A2] mb-1">
                  Mensaje o Consulta *
                </label>
                <textarea
                  required
                  rows={3}
                  value={formulario.message}
                  onChange={(e) => setFormulario({ ...formulario, message: e.target.value })}
                  placeholder="¿Qué modelo o dimensiones requieres para tu espacio?"
                  className="w-full bg-[#111313] border border-[#2E3335] text-[#F1F0EB] placeholder:text-[#6E7274] px-3.5 py-2.5 text-xs font-sans outline-none focus:border-[#B6A17E]"
                />
              </div>

              {estadoEnvio && (
                <p className={`text-xs font-mono ${estadoEnvio.esError ? 'text-red-400' : 'text-emerald-400'}`}>
                  {estadoEnvio.texto}
                </p>
              )}

              <button
                type="submit"
                disabled={enviando}
                className="w-full py-3 bg-[#B6A17E] hover:bg-[#C7B390] disabled:opacity-50 text-[#111313] font-sans text-[12px] uppercase tracking-[0.12em] font-semibold transition-colors"
              >
                {enviando ? 'Enviando...' : 'Enviar Consulta'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};

import React from 'react';
import {
  CORREO_CONTACTO,
  FACEBOOK_NOMBRE,
  FACEBOOK_URL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
} from '../../compartido/constantes';
import { IconoFacebook, IconoInstagram } from '../componentes/IconosRedes';
import type { TipoDocumentoLegal } from '../modales/ModalLegal';
import { navegarA } from '../utilidades/navegacion';

interface PropiedadesPiePagina {
  alAbrirRastreo: () => void;
  alAbrirAdmin: () => void;
  alAbrirLegal: (doc: TipoDocumentoLegal) => void;
  modoAdminActivo?: boolean;
}

export const PiePagina: React.FC<PropiedadesPiePagina> = ({
  alAbrirRastreo,
  alAbrirAdmin,
  alAbrirLegal,
  modoAdminActivo = false,
}) => {
  return (
    <footer className="border-t border-[#292B2B] bg-[#16191A] py-12 text-[#A7A7A2] font-sans text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="font-sans text-base tracking-[0.32em] uppercase text-[#F1F0EB] font-semibold">CRUDA</span>
          <span className="font-mono text-[11px] text-[#A7A7A2]">· Concreto como Expresión de Diseño</span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-[11px] font-medium uppercase tracking-[0.1em]">
          <a href="#visualizador-3d" className="hover:text-[#F1F0EB] transition-colors">
            Explorar 3D
          </a>
          <a href="#coleccion" className="hover:text-[#F1F0EB] transition-colors">
            Catálogo
          </a>
          <a href="#contacto" className="hover:text-[#F1F0EB] transition-colors">
            Contacto
          </a>
          <a
            href={`mailto:${CORREO_CONTACTO}`}
            className="hover:text-[#F1F0EB] lowercase tracking-normal font-mono transition-colors"
          >
            {CORREO_CONTACTO}
          </a>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 text-[#F1F0EB] hover:text-[#B6A17E] lowercase tracking-normal font-mono transition-colors"
          >
            <span className="w-6 h-6 bg-[#111313] border border-[#292B2B] flex items-center justify-center brand-glow-instagram">
              <IconoInstagram className="w-3.5 h-3.5 transition-transform duration-300 group-hover:scale-105" />
            </span>
            <span>{INSTAGRAM_HANDLE}</span>
          </a>
          <a
            href={FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 text-[#F1F0EB] hover:text-[#B6A17E] normal-case tracking-normal font-mono transition-colors"
          >
            <span className="w-6 h-6 bg-[#111313] border border-[#292B2B] flex items-center justify-center brand-glow-facebook">
              <IconoFacebook className="w-3.5 h-3.5 transition-transform duration-300 group-hover:scale-105" />
            </span>
            <span>{FACEBOOK_NOMBRE}</span>
          </a>
          <button
            type="button"
            onClick={alAbrirRastreo}
            className="text-[#B6A17E] hover:underline"
          >
            Rastrear Pedido
          </button>
          <button
            type="button"
            onClick={() => alAbrirLegal('privacidad')}
            className="text-[#A7A7A2] hover:text-[#F1F0EB] hover:underline transition-colors"
          >
            Política de Datos
          </button>
          <button
            type="button"
            onClick={() => alAbrirLegal('terminos')}
            className="text-[#A7A7A2] hover:text-[#F1F0EB] hover:underline transition-colors"
          >
            Términos
          </button>
          <button
            type="button"
            onClick={alAbrirAdmin}
            className={`hover:underline transition-colors ${modoAdminActivo ? 'text-[#B6A17E]' : 'text-[#A7A7A2] hover:text-[#F1F0EB]'
              }`}
          >
            {modoAdminActivo ? 'Modo Admin (Activo)' : 'Modo Admin'}
          </button>
          <button
            type="button"
            onClick={() => navegarA('/mapa')}
            className="inline-flex items-center gap-1.5 text-[#A7A7A2] hover:text-[#B6A17E] transition-colors"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>Mapa del Sistema</span>
          </button>
        </div>

        <div className="text-[10px]">
          © {new Date().getFullYear()} CRUDA. Bogotá, Colombia. Todos los derechos reservados.
        </div>
      </div>
    </footer>
  );
};

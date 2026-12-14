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
    <footer className="border-t border-[#262421] bg-[#111110] py-12 text-[#9A948A] font-sans text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="font-sans text-base tracking-[0.34em] uppercase text-[#F3F0EA] font-medium">CRUDA</span>
          <span className="font-sans text-[11px] text-[#9A948A]">· Concreto como Expresión de Diseño</span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-[11px] font-medium uppercase tracking-[0.1em]">
          <a href="#colecciones" className="hover:text-[#F3F0EA] transition-colors">
            Colecciones
          </a>
          <a href="#visualizador-3d" className="hover:text-[#F3F0EA] transition-colors">
            Visor 3D
          </a>
          <a href="#coleccion" className="hover:text-[#F3F0EA] transition-colors">
            Catálogo
          </a>
          <a href="#contacto" className="hover:text-[#F3F0EA] transition-colors">
            Contacto
          </a>
          <a
            href={`mailto:${CORREO_CONTACTO}`}
            className="hover:text-[#F3F0EA] lowercase tracking-normal font-mono transition-colors"
          >
            {CORREO_CONTACTO}
          </a>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 text-[#F3F0EA] hover:text-[#D2BC9B] lowercase tracking-normal font-mono transition-colors"
          >
            <span className="w-6 h-6 bg-[#191919] border border-[#2D2A26] flex items-center justify-center rounded-[3px] brand-glow-instagram">
              <IconoInstagram className="w-3.5 h-3.5 transition-transform duration-300 group-hover:scale-105" />
            </span>
            <span>{INSTAGRAM_HANDLE}</span>
          </a>
          <a
            href={FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 text-[#F3F0EA] hover:text-[#D2BC9B] normal-case tracking-normal font-mono transition-colors"
          >
            <span className="w-6 h-6 bg-[#191919] border border-[#2D2A26] flex items-center justify-center rounded-[3px] brand-glow-facebook">
              <IconoFacebook className="w-3.5 h-3.5 transition-transform duration-300 group-hover:scale-105" />
            </span>
            <span>{FACEBOOK_NOMBRE}</span>
          </a>
          <button
            type="button"
            onClick={alAbrirRastreo}
            className="text-[#D2BC9B] hover:underline"
          >
            Rastrear Pedido
          </button>
          <button
            type="button"
            onClick={() => alAbrirLegal('privacidad')}
            className="text-[#9A948A] hover:text-[#F3F0EA] hover:underline transition-colors"
          >
            Política de Datos
          </button>
          <button
            type="button"
            onClick={() => alAbrirLegal('terminos')}
            className="text-[#9A948A] hover:text-[#F3F0EA] hover:underline transition-colors"
          >
            Términos
          </button>
          <button
            type="button"
            onClick={alAbrirAdmin}
            className={`hover:underline transition-colors ${modoAdminActivo ? 'text-[#D2BC9B]' : 'text-[#9A948A] hover:text-[#F3F0EA]'
              }`}
          >
            {modoAdminActivo ? 'Modo Admin (Activo)' : 'Admin'}
          </button>
        </div>

        <div className="text-[10px]">
          © {new Date().getFullYear()} CRUDA. Bogotá, Colombia. Todos los derechos reservados.
        </div>
      </div>
    </footer>
  );
};

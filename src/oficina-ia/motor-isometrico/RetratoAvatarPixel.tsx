import React from 'react';
import type { AparienciaAvatar16Bit, EstadoAgenteIa } from '../../../compartido/oficinaIa';
import { ETIQUETAS_ESTADO_AGENTE } from '../../../compartido/oficinaIa';

interface PropiedadesRetratoAvatarPixel {
  apariencia: AparienciaAvatar16Bit;
  estado?: EstadoAgenteIa;
  tamano?: 'sm' | 'md' | 'lg';
}

export const RetratoAvatarPixel: React.FC<PropiedadesRetratoAvatarPixel> = ({
  apariencia,
  estado = 'disponible',
  tamano = 'md',
}) => {
  const dims =
    tamano === 'sm'
      ? 'w-9 h-9'
      : tamano === 'lg'
        ? 'w-16 h-16'
        : 'w-11 h-11';

  const metaEstado = ETIQUETAS_ESTADO_AGENTE[estado];

  return (
    <div
      className={`relative ${dims} shrink-0 bg-[#1B1A18] border-2 border-[#111110] shadow-[inset_0_0_0_1px_rgba(210,188,155,0.22)] flex items-center justify-center overflow-hidden select-none`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 16 16"
        className="w-full h-full"
        style={{ imageRendering: 'pixelated' }}
        shapeRendering="crispEdges"
      >
        {/* Fondo retro */}
        <rect x="0" y="0" width="16" height="16" fill="#23211E" />

        {/* Cabello / Casco / Boina */}
        {apariencia.accesorio === 'casco' ? (
          <>
            <rect x="3" y="1" width="10" height="3" fill="#F59E0B" />
            <rect x="2" y="3" width="12" height="1" fill="#D97706" />
          </>
        ) : apariencia.accesorio === 'boina' ? (
          <rect x="3" y="2" width="10" height="2" fill={apariencia.acentoHex} />
        ) : (
          <>
            <rect x="4" y="2" width="8" height="2" fill={apariencia.cabelloHex} />
            <rect x="3" y="3" width="2" height="3" fill={apariencia.cabelloHex} />
            <rect x="11" y="3" width="2" height="2" fill={apariencia.cabelloHex} />
          </>
        )}

        {/* Rostro */}
        <rect x="4" y="4" width="8" height="6" fill={apariencia.pielHex} />

        {/* Ojos */}
        <rect x="5" y="6" width="1" height="2" fill="#111313" />
        <rect x="10" y="6" width="1" height="2" fill="#111313" />

        {/* Accesorios cara */}
        {apariencia.accesorio === 'gafas' && (
          <>
            <rect x="4" y="6" width="3" height="2" fill="#38BDF8" fillOpacity="0.4" />
            <rect x="9" y="6" width="3" height="2" fill="#38BDF8" fillOpacity="0.4" />
            <rect x="7" y="6" width="2" height="1" fill="#111313" />
          </>
        )}
        {apariencia.accesorio === 'headset' && (
          <>
            <rect x="3" y="6" width="1" height="3" fill="#0F172A" />
            <rect x="12" y="6" width="1" height="3" fill={apariencia.acentoHex} />
          </>
        )}

        {/* Camisa / Torso */}
        <rect x="3" y="10" width="10" height="6" fill={apariencia.camisaHex} />
        {apariencia.accesorio === 'corbata' ? (
          <rect x="7" y="10" width="2" height="5" fill={apariencia.acentoHex} />
        ) : (
          <rect x="10" y="11" width="2" height="2" fill={apariencia.acentoHex} />
        )}
      </svg>

      <span
        className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 border border-[#111110]"
        style={{ backgroundColor: metaEstado.colorHex }}
      />
    </div>
  );
};

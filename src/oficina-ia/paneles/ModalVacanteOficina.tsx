import React, { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  ETIQUETAS_AREA_VACANTE,
  ETIQUETAS_CONECTOR_AGENTE,
  type AreaVacanteIa,
  type PrioridadTareaIa,
  type TipoConectorAgente,
} from '../../../compartido/oficinaIa';
import type { PayloadCrearVacanteIa } from '../../servicios/oficinaIaServicio';

interface PropiedadesModalVacanteOficina {
  abierto: boolean;
  guardando: boolean;
  areaInicial?: AreaVacanteIa;
  alCerrar: () => void;
  alCrear: (payload: PayloadCrearVacanteIa) => Promise<boolean>;
}

export const ModalVacanteOficina: React.FC<PropiedadesModalVacanteOficina> = ({
  abierto,
  guardando,
  areaInicial = 'ventas',
  alCerrar,
  alCrear,
}) => {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  const [cargo, setCargo] = useState('');
  const [area, setArea] = useState<AreaVacanteIa>(areaInicial);
  const [resumen, setResumen] = useState('');
  const [disparadorNegocio, setDisparadorNegocio] = useState('');
  const [impactoEsperado, setImpactoEsperado] = useState('');
  const [integracionesTexto, setIntegracionesTexto] = useState('n8n Webhook, Motor Operativo CRUDA');
  const [conectorRecomendado, setConectorRecomendado] =
    useState<TipoConectorAgente>('cruda_internal');
  const [prioridad, setPrioridad] = useState<PrioridadTareaIa>('alta');
  const [instruccionesBase, setInstruccionesBase] = useState('');

  useEffect(() => {
    if (abierto) {
      setArea(areaInicial);
    }
  }, [abierto, areaInicial]);

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) {
      dialogo.showModal();
    } else if (!abierto && dialogo.open) {
      dialogo.close();
    }
  }, [abierto]);

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const integracionesSugeridas = integracionesTexto
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const ok = await alCrear({
      cargo: cargo.trim(),
      area,
      resumen: resumen.trim(),
      disparadorNegocio: disparadorNegocio.trim(),
      impactoEsperado: impactoEsperado.trim(),
      integracionesSugeridas,
      conectorRecomendado,
      instruccionesBase:
        instruccionesBase.trim() ||
        `Eres ${cargo.trim()} en el área de ${area} de CRUDA. Automatiza seguimiento, reportes y alertas cuidando rentabilidad.`,
      prioridad,
      estado: prioridad === 'alta' || prioridad === 'critica' ? 'prioritaria' : 'proyectada',
    });

    if (ok) {
      setCargo('');
      setResumen('');
      setDisparadorNegocio('');
      setImpactoEsperado('');
      setInstruccionesBase('');
      alCerrar();
    }
  };

  return (
    <dialog
      ref={dialogoRef}
      aria-labelledby={idTitulo}
      onClose={alCerrar}
      className="w-full max-w-xl bg-[#161514] text-[#F3F0EA] border-2 border-[#B6A17E] shadow-[6px_6px_0_#000] p-0 m-auto"
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b-2 border-[#2A2825] bg-[#1D1B19]">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D2BC9B] block">
            Planeación de Escalabilidad · Vacantes IA
          </span>
          <h1 id={idTitulo} className="font-serif text-xl text-[#F3F0EA]">
            Proyectar Nuevo Cargo IA en CRUDA
          </h1>
        </div>
        <button
          type="button"
          onClick={alCerrar}
          className="p-1.5 text-[#A7A299] hover:text-[#F3F0EA]"
          aria-label="Cerrar ventana de nueva vacante IA"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={manejarSubmit} className="p-5 space-y-3.5 max-h-[78vh] overflow-y-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Cargo IA Proyectado *
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={100}
              value={cargo}
              onChange={(e) => setCargo(e.target.value)}
              placeholder="Ej: Auditor IA de Costos de Flete"
              className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2 text-xs font-mono outline-none"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Departamento *
            </label>
            <select
              value={area}
              onChange={(e) => setArea(e.target.value as AreaVacanteIa)}
              className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono"
            >
              {(Object.keys(ETIQUETAS_AREA_VACANTE) as AreaVacanteIa[]).map((k) => (
                <option key={k} value={k}>
                  {ETIQUETAS_AREA_VACANTE[k].etiqueta}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
            Misión y Alcance del Cargo *
          </label>
          <textarea
            rows={2}
            required
            maxLength={380}
            value={resumen}
            onChange={(e) => setResumen(e.target.value)}
            placeholder="Qué proceso operativo o comercial automatizará este agente..."
            className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2 text-xs font-mono outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Disparador de Negocio (Cuándo activarlo)
            </label>
            <input
              type="text"
              maxLength={220}
              value={disparadorNegocio}
              onChange={(e) => setDisparadorNegocio(e.target.value)}
              placeholder="Ej: >30 envíos nacionales al mes"
              className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono outline-none"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Impacto Esperado (KPI)
            </label>
            <input
              type="text"
              maxLength={220}
              value={impactoEsperado}
              onChange={(e) => setImpactoEsperado(e.target.value)}
              placeholder="Ej: Reducir sobrecostos logísticos un 18%"
              className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Conector Recomendado
            </label>
            <select
              value={conectorRecomendado}
              onChange={(e) => setConectorRecomendado(e.target.value as TipoConectorAgente)}
              className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono"
            >
              {(Object.keys(ETIQUETAS_CONECTOR_AGENTE) as TipoConectorAgente[]).map((k) => (
                <option key={k} value={k}>
                  {ETIQUETAS_CONECTOR_AGENTE[k].nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Prioridad de Activación
            </label>
            <select
              value={prioridad}
              onChange={(e) => setPrioridad(e.target.value as PrioridadTareaIa)}
              className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono"
            >
              <option value="baja">Baja (Exploración)</option>
              <option value="media">Media (Fase 2)</option>
              <option value="alta">Alta (Próximo trimestre)</option>
              <option value="critica">Crítica (Inmediata)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
            Integraciones Sugeridas (separadas por coma)
          </label>
          <input
            type="text"
            maxLength={200}
            value={integracionesTexto}
            onChange={(e) => setIntegracionesTexto(e.target.value)}
            className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono outline-none"
          />
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
            Prompt Base al Contratar (Opcional)
          </label>
          <textarea
            rows={2}
            maxLength={1500}
            value={instruccionesBase}
            onChange={(e) => setInstruccionesBase(e.target.value)}
            placeholder="Instrucciones iniciales cuando se active este cargo en la oficina..."
            className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#2A2825]">
          <button
            type="button"
            onClick={alCerrar}
            className="px-4 py-2 border border-[#33302B] font-mono text-xs uppercase text-[#C8C3B8] hover:border-[#B6A17E]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="px-5 py-2 bg-[#D2BC9B] hover:bg-[#E0CCA9] disabled:opacity-50 text-[#111313] border-2 border-[#111313] shadow-[2px_2px_0_#000] font-mono text-xs uppercase font-bold"
          >
            {guardando ? 'Guardando...' : 'Guardar Vacante IA'}
          </button>
        </div>
      </form>
    </dialog>
  );
};

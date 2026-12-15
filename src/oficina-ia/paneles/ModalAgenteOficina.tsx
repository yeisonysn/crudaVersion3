import React, { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  ESTACIONES_ESCRITORIO_IDS,
  ETIQUETAS_AREA_EMPRESA,
  ETIQUETAS_CONECTOR_AGENTE,
  MUEBLES_OFICINA_ISOMETRICA,
  PALETAS_AVATAR_PRESET,
  type AccesorioAvatar,
  type AgenteOficinaIa,
  type AparienciaAvatar16Bit,
  type AreaEmpresaCruda,
  type EstadoAgenteIa,
  type TipoConectorAgente,
  type ZonaOficinaId,
} from '../../../compartido/oficinaIa';
import type { PayloadCrearAgenteIa } from '../../servicios/oficinaIaServicio';
import { RetratoAvatarPixel } from '../motor-isometrico/RetratoAvatarPixel';

interface PropiedadesModalAgenteOficina {
  abierto: boolean;
  agenteEditar: AgenteOficinaIa | null;
  guardando: boolean;
  alCerrar: () => void;
  alGuardar: (payload: PayloadCrearAgenteIa, editarId?: string) => Promise<boolean>;
}

export const ModalAgenteOficina: React.FC<PropiedadesModalAgenteOficina> = ({
  abierto,
  agenteEditar,
  guardando,
  alCerrar,
  alGuardar,
}) => {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  const [nombre, setNombre] = useState('');
  const [cargo, setCargo] = useState('');
  const [area, setArea] = useState<AreaEmpresaCruda>('ventas');
  const [descripcion, setDescripcion] = useState('');
  const [instruccionesSistema, setInstruccionesSistema] = useState('');
  const [zonaBase, setZonaBase] = useState<ZonaOficinaId>('escritorios');
  const [estacionId, setEstacionId] = useState<string>('desk-expansion-1');
  const [estado, setEstado] = useState<EstadoAgenteIa>('disponible');
  const [apariencia, setApariencia] = useState<AparienciaAvatar16Bit>(
    PALETAS_AVATAR_PRESET[0].apariencia
  );
  const [tipoConector, setTipoConector] = useState<TipoConectorAgente>('cruda_internal');
  const [modeloIa, setModeloIa] = useState('gemini-2.5-flash');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [cabeceraSecreta, setCabeceraSecreta] = useState(true);

  useEffect(() => {
    if (!abierto) return;
    if (agenteEditar) {
      setNombre(agenteEditar.nombre);
      setCargo(agenteEditar.cargo);
      setArea(agenteEditar.area);
      setDescripcion(agenteEditar.descripcion);
      setInstruccionesSistema(agenteEditar.instruccionesSistema);
      setZonaBase(agenteEditar.zonaBase);
      setEstacionId(agenteEditar.estacionId);
      setEstado(agenteEditar.estado);
      setApariencia({ ...agenteEditar.apariencia });
      setTipoConector(agenteEditar.conector.tipo);
      setModeloIa(agenteEditar.conector.modeloIa || 'gemini-2.5-flash');
      setWebhookUrl(agenteEditar.conector.webhookUrl || '');
      setCabeceraSecreta(agenteEditar.conector.cabeceraSecreta !== false);
    } else {
      setNombre('');
      setCargo('');
      setArea('ventas');
      setDescripcion('');
      setInstruccionesSistema(
        'Eres un agente especialista de CRUDA (materas arquitectónicas en concreto UHPC en Colombia). Entrega análisis accionables, breves y enfocados en rentabilidad.'
      );
      setZonaBase('escritorios');
      setEstacionId('desk-expansion-1');
      setEstado('disponible');
      setApariencia({ ...PALETAS_AVATAR_PRESET[1].apariencia });
      setTipoConector('cruda_internal');
      setModeloIa('gemini-2.5-flash');
      setWebhookUrl('');
      setCabeceraSecreta(true);
    }
  }, [abierto, agenteEditar]);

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
    const ok = await alGuardar(
      {
        nombre: nombre.trim(),
        cargo: cargo.trim(),
        area,
        descripcion: descripcion.trim(),
        instruccionesSistema: instruccionesSistema.trim(),
        zonaBase,
        estacionId,
        estado,
        apariencia,
        conector: {
          tipo: tipoConector,
          modeloIa: modeloIa.trim() || 'gemini-2.5-flash',
          webhookUrl: webhookUrl.trim() || undefined,
          metodoHttp: 'POST',
          timeoutMs: 12000,
          cabeceraSecreta,
        },
      },
      agenteEditar?.id
    );
    if (ok) {
      alCerrar();
    }
  };

  return (
    <dialog
      ref={dialogoRef}
      aria-labelledby={idTitulo}
      onClose={alCerrar}
      className="w-full max-w-2xl bg-[#161514] text-[#F3F0EA] border-2 border-[#B6A17E] shadow-[6px_6px_0_#000] p-0 m-auto"
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b-2 border-[#2A2825] bg-[#1D1B19]">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D2BC9B] block">
            Oficina Virtual CRUDA · Gestión de Plantilla IA
          </span>
          <h1 id={idTitulo} className="font-serif text-xl text-[#F3F0EA]">
            {agenteEditar ? `Configurar Agente: ${agenteEditar.nombre}` : 'Incorporar Nuevo Agente IA'}
          </h1>
        </div>
        <button
          type="button"
          onClick={alCerrar}
          className="p-1.5 text-[#A7A299] hover:text-[#F3F0EA]"
          aria-label="Cerrar ventana de configuración de agente"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={manejarSubmit} className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
        {/* Vista previa Avatar 16-bit + Paleta */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 bg-[#1E1C1A] border border-[#302D28]">
          <RetratoAvatarPixel apariencia={apariencia} estado={estado} tamano="lg" />
          <div className="flex-1 space-y-2 w-full">
            <div className="flex flex-wrap items-center gap-1.5">
              {PALETAS_AVATAR_PRESET.map((preset) => (
                <button
                  key={preset.nombre}
                  type="button"
                  onClick={() => setApariencia({ ...preset.apariencia })}
                  className="px-2 py-1 font-mono text-[10px] bg-[#141312] border border-[#33302B] hover:border-[#D2BC9B] text-[#DBD6CC]"
                >
                  {preset.nombre}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#B5AFA4]">
              <label className="inline-flex items-center gap-1.5">
                <span>Piel</span>
                <input
                  type="color"
                  value={apariencia.pielHex}
                  onChange={(e) => setApariencia((p) => ({ ...p, pielHex: e.target.value }))}
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span>Uniforme</span>
                <input
                  type="color"
                  value={apariencia.camisaHex}
                  onChange={(e) => setApariencia((p) => ({ ...p, camisaHex: e.target.value }))}
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span>Cabello</span>
                <input
                  type="color"
                  value={apariencia.cabelloHex}
                  onChange={(e) => setApariencia((p) => ({ ...p, cabelloHex: e.target.value }))}
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                />
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span>Accesorio</span>
                <select
                  value={apariencia.accesorio}
                  onChange={(e) =>
                    setApariencia((p) => ({
                      ...p,
                      accesorio: e.target.value as AccesorioAvatar,
                    }))
                  }
                  className="bg-[#141312] border border-[#33302B] px-1.5 py-0.5 text-[10px] text-[#F3F0EA]"
                >
                  <option value="ninguno">Ninguno</option>
                  <option value="corbata">Corbata</option>
                  <option value="headset">Headset IA</option>
                  <option value="gafas">Gafas</option>
                  <option value="casco">Casco Taller</option>
                  <option value="boina">Boina Diseño</option>
                </select>
              </label>
            </div>
          </div>
        </div>

        {/* Datos principales */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Nombre del Agente *
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={60}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Analista B2B Hotelería"
              className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2 text-xs font-mono outline-none"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Cargo / Especialidad *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={cargo}
              onChange={(e) => setCargo(e.target.value)}
              placeholder="Ej: Cotizaciones Mayoristas & Licitaciones"
              className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2 text-xs font-mono outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Área CRUDA
            </label>
            <select
              value={area}
              onChange={(e) => setArea(e.target.value as AreaEmpresaCruda)}
              className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono"
            >
              {(Object.keys(ETIQUETAS_AREA_EMPRESA) as AreaEmpresaCruda[]).map((k) => (
                <option key={k} value={k}>
                  {ETIQUETAS_AREA_EMPRESA[k]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Escritorio Asignado
            </label>
            <select
              value={estacionId}
              onChange={(e) => setEstacionId(e.target.value)}
              className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono"
            >
              {ESTACIONES_ESCRITORIO_IDS.map((id) => {
                const info = MUEBLES_OFICINA_ISOMETRICA.find((m) => m.id === id);
                return (
                  <option key={id} value={id}>
                    {info?.etiqueta || id}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
              Zona Actual
            </label>
            <select
              value={zonaBase}
              onChange={(e) => setZonaBase(e.target.value as ZonaOficinaId)}
              className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono"
            >
              <option value="escritorios">Escritorios</option>
              <option value="sala_reuniones">Sala de Reuniones</option>
              <option value="servidores">Cuarto Servidores</option>
              <option value="cafeteria">Cafetería</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
            Descripción Operativa
          </label>
          <input
            type="text"
            maxLength={350}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Responsabilidad principal del agente dentro de CRUDA..."
            className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2 text-xs font-mono outline-none"
          />
        </div>

        {/* Conector de Ejecución Modular */}
        <div className="p-3.5 bg-[#1B1A18] border border-[#33302B] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#D2BC9B] font-bold">
              Conector Modular de Ejecución (Desacoplado de UI)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
                Motor / Integración
              </label>
              <select
                value={tipoConector}
                onChange={(e) => setTipoConector(e.target.value as TipoConectorAgente)}
                className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono"
              >
                {(Object.keys(ETIQUETAS_CONECTOR_AGENTE) as TipoConectorAgente[]).map((k) => (
                  <option key={k} value={k}>
                    {ETIQUETAS_CONECTOR_AGENTE[k].nombre}
                  </option>
                ))}
              </select>
              <p className="font-mono text-[10px] text-[#8E887E] mt-1">
                {ETIQUETAS_CONECTOR_AGENTE[tipoConector].resumen}
              </p>
            </div>

            {(tipoConector === 'gemini_api' || tipoConector === 'cruda_internal') && (
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
                  Modelo IA Preferido
                </label>
                <input
                  type="text"
                  value={modeloIa}
                  onChange={(e) => setModeloIa(e.target.value)}
                  placeholder="gemini-2.5-flash"
                  className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono outline-none"
                />
              </div>
            )}

            {(tipoConector === 'n8n_webhook' || tipoConector === 'http_webhook') && (
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
                  URL Webhook {tipoConector === 'http_webhook' ? '(HTTPS Obligatorio en Prod)' : '(Opcional si usa N8N_AGENTS_WEBHOOK_URL)'}
                </label>
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://n8n.tudominio.com/webhook/cruda-agente"
                  className="w-full bg-[#111110] border border-[#33302B] p-2 text-xs font-mono outline-none"
                />
                <label className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] text-[#B5AFA4]">
                  <input
                    type="checkbox"
                    checked={cabeceraSecreta}
                    onChange={(e) => setCabeceraSecreta(e.target.checked)}
                  />
                  <span>Firmar petición con cabecera X-CRUDA-Secret</span>
                </label>
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-[#B5AFA4] mb-1">
            System Prompt / Instrucciones del Agente
          </label>
          <textarea
            rows={3}
            maxLength={2500}
            value={instruccionesSistema}
            onChange={(e) => setInstruccionesSistema(e.target.value)}
            className="w-full bg-[#111110] border border-[#33302B] focus:border-[#D2BC9B] p-2 text-xs font-mono outline-none"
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
            {guardando ? 'Guardando...' : agenteEditar ? 'Guardar Cambios' : 'Crear Agente en Oficina'}
          </button>
        </div>
      </form>
    </dialog>
  );
};

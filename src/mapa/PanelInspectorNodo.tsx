import React from 'react';
import { ArrowDownLeft, ArrowUpRight, Clock, Layers, X } from 'lucide-react';
import type {
  EstadoNodoVivo,
  EstadoTestigo,
  IdNodoSistema,
} from '../../compartido/sistemaArquitectura';
import {
  CAPAS_ARQUITECTURA,
  CONEXIONES_ARQUITECTURA,
  CONFIG_TESTIGOS,
  CONFIG_TIPOS_CUERDA,
  MAPAS_PROCESOS,
  NODOS_ARQUITECTURA,
} from './datosMapa';
import { IconoNodo } from './IconoNodo';

interface PropiedadesInspectorNodo {
  nodoId: IdNodoSistema;
  estadosNodos: Record<IdNodoSistema, EstadoNodoVivo>;
  modoSimulacion: boolean;
  alCerrar: () => void;
  alSeleccionarNodo: (id: IdNodoSistema) => void;
  alCambiarMapa: (idMapa: string) => void;
}

const NODOS_POR_ID = new Map(NODOS_ARQUITECTURA.map((n) => [n.id, n]));
const CAPAS_POR_ID = new Map(CAPAS_ARQUITECTURA.map((c) => [c.id, c]));

export const PanelInspectorNodo: React.FC<PropiedadesInspectorNodo> = ({
  nodoId,
  estadosNodos,
  modoSimulacion,
  alCerrar,
  alSeleccionarNodo,
  alCambiarMapa,
}) => {
  const nodo = NODOS_POR_ID.get(nodoId);
  if (!nodo) return null;

  const capa = CAPAS_POR_ID.get(nodo.capa);
  const estadoVivo = estadosNodos[nodoId];
  const estadoEfectivo: EstadoTestigo = modoSimulacion
    ? 'operativo'
    : estadoVivo?.estado ?? 'operativo';
  const cfgTestigo = CONFIG_TESTIGOS[estadoEfectivo];

  const entradas = CONEXIONES_ARQUITECTURA.filter((c) => c.hacia === nodoId);
  const salidas = CONEXIONES_ARQUITECTURA.filter((c) => c.desde === nodoId);
  const procesosRelacionados = MAPAS_PROCESOS.filter(
    (m) => m.id !== 'ecosistema' && m.nodosActivos.includes(nodoId)
  );

  return (
    <aside
      aria-label={`Detalle de ${nodo.nombre}`}
      className="fixed right-3 top-[148px] bottom-3 z-40 w-[min(410px,calc(100vw-24px))] bg-[#151819]/98 backdrop-blur-xl border border-[#2F3335] shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden"
    >
      {/* Cabecera */}
      <div className="p-4 border-b border-[#26292A] flex items-start justify-between gap-3 bg-[#111313]">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-10 h-10 flex items-center justify-center border border-[#2F3335] bg-[#181B1C] shrink-0"
            style={{ borderColor: capa?.color || '#B6A17E' }}
          >
            <IconoNodo clave={nodo.icono} className="w-5 h-5 text-[#F1F0EB]" />
          </div>
          <div className="min-w-0">
            <span
              className="font-mono text-[9px] uppercase tracking-[0.16em] block"
              style={{ color: capa?.color || '#B6A17E' }}
            >
              {capa?.nombre}
            </span>
            <h2 className="font-serif text-lg text-[#F1F0EB] leading-snug">{nodo.nombre}</h2>
            <p className="font-mono text-[11px] text-[#A7A7A2]">{nodo.subtitulo}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={alCerrar}
          className="p-1.5 border border-[#292B2B] hover:border-[#B6A17E] text-[#A7A7A2] hover:text-[#F1F0EB] transition-colors shrink-0"
          aria-label="Cerrar panel de detalle"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Cuerpo scrollable */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">
        {/* Testigo de estado en vivo */}
        <div className={`p-3 border ${cfgTestigo.borde} ${cfgTestigo.bgSuave} space-y-1.5`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${cfgTestigo.clasePulso}`}
                style={{ backgroundColor: cfgTestigo.color }}
              />
              <span className={`font-mono text-xs uppercase font-semibold ${cfgTestigo.texto}`}>
                {modoSimulacion ? 'Simulado 100% Activo' : estadoVivo?.etiquetaEstado || cfgTestigo.etiqueta}
              </span>
            </div>

            {typeof estadoVivo?.latenciaMs === 'number' && !modoSimulacion && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#C8C7C2]">
                <Clock className="w-3 h-3" />
                {estadoVivo.latenciaMs} ms
              </span>
            )}
          </div>

          <p className="text-xs text-[#E5E3DD] leading-relaxed">
            {modoSimulacion
              ? 'Modo demostración activo: este módulo opera en condiciones ideales dentro del flujo completo.'
              : estadoVivo?.detalle}
          </p>
        </div>

        {/* Explicación para el socio */}
        <div className="space-y-3">
          <div className="p-3 bg-[#1A1D1E] border border-[#272A2B] space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B6A17E]">
              ¿Qué hace en CRUDA?
            </span>
            <p className="text-xs text-[#E5E3DD] leading-relaxed">{nodo.resumenNegocio}</p>
          </div>

          <div className="p-3 bg-[#1A1D1E] border border-[#272A2B] space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-300">
              Valor para el negocio
            </span>
            <p className="text-xs text-[#E5E3DD] leading-relaxed">{nodo.impactoSocio}</p>
          </div>
        </div>

        {/* Métricas vivas */}
        {estadoVivo?.metricas && estadoVivo.metricas.length > 0 && (
          <div className="space-y-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7A7A2] block">
              Telemetría actual ({nodo.tecnologia})
            </span>
            <div className="grid grid-cols-2 gap-2">
              {estadoVivo.metricas.map((m) => (
                <div key={m.clave} className="p-2.5 bg-[#111313] border border-[#26292A]">
                  <div className="font-mono text-[9px] uppercase text-[#8E908B]">{m.clave}</div>
                  <div className="font-mono text-xs text-[#F1F0EB] font-medium truncate" title={m.valor}>
                    {m.valor}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cuerditas que entran */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7A7A2]">
            <ArrowDownLeft className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Datos que llegan ({entradas.length})</span>
          </div>
          {entradas.length === 0 ? (
            <p className="font-mono text-[11px] text-[#787A76]">Punto de origen en el ecosistema.</p>
          ) : (
            <div className="space-y-1.5">
              {entradas.map((con) => {
                const origen = NODOS_POR_ID.get(con.desde);
                const tipoCfg = CONFIG_TIPOS_CUERDA[con.tipoDato];
                const estOrigen = modoSimulacion
                  ? 'operativo'
                  : estadosNodos[con.desde]?.estado ?? 'operativo';
                return (
                  <button
                    key={con.id}
                    type="button"
                    onClick={() => alSeleccionarNodo(con.desde)}
                    className="w-full text-left p-2.5 bg-[#111313] hover:bg-[#1C1F20] border border-[#26292A] hover:border-[#B6A17E]/50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F1F0EB]">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: CONFIG_TESTIGOS[estOrigen].color }}
                        />
                        {origen?.nombre}
                      </span>
                      <span
                        className="font-mono text-[9px] uppercase px-1.5 py-0.5 border"
                        style={{ color: tipoCfg.color, borderColor: `${tipoCfg.color}55` }}
                      >
                        {con.etiqueta}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A7A7A2] mt-1 leading-snug">{con.descripcion}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Cuerditas que salen */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7A7A2]">
            <ArrowUpRight className="w-3.5 h-3.5 text-[#B6A17E]" />
            <span>Datos que envía ({salidas.length})</span>
          </div>
          {salidas.length === 0 ? (
            <p className="font-mono text-[11px] text-[#787A76]">Destino final del flujo.</p>
          ) : (
            <div className="space-y-1.5">
              {salidas.map((con) => {
                const destino = NODOS_POR_ID.get(con.hacia);
                const tipoCfg = CONFIG_TIPOS_CUERDA[con.tipoDato];
                const estDestino = modoSimulacion
                  ? 'operativo'
                  : estadosNodos[con.hacia]?.estado ?? 'operativo';
                return (
                  <button
                    key={con.id}
                    type="button"
                    onClick={() => alSeleccionarNodo(con.hacia)}
                    className="w-full text-left p-2.5 bg-[#111313] hover:bg-[#1C1F20] border border-[#26292A] hover:border-[#B6A17E]/50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F1F0EB]">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: CONFIG_TESTIGOS[estDestino].color }}
                        />
                        {destino?.nombre}
                      </span>
                      <span
                        className="font-mono text-[9px] uppercase px-1.5 py-0.5 border"
                        style={{ color: tipoCfg.color, borderColor: `${tipoCfg.color}55` }}
                      >
                        {con.etiqueta}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A7A7A2] mt-1 leading-snug">{con.descripcion}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Procesos donde participa */}
        {procesosRelacionados.length > 0 && (
          <div className="space-y-2 pb-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7A7A2]">
              <Layers className="w-3.5 h-3.5 text-[#B6A17E]" />
              <span>Ver en flujograma de proceso</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {procesosRelacionados.map((proc) => (
                <button
                  key={proc.id}
                  type="button"
                  onClick={() => alCambiarMapa(proc.id)}
                  className="px-2.5 py-1.5 bg-[#111313] hover:bg-[#222526] border border-[#292B2B] hover:border-[#B6A17E] font-mono text-[10px] text-[#F1F0EB] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: proc.colorAcento }}
                  />
                  <span>{proc.nombreCorto}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

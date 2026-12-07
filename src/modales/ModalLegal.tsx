import React, { useEffect, useRef, useState } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';
import {
  CORREO_CONTACTO,
  UMBRAL_ENVIO_GRATIS_COP,
} from '../../compartido/constantes';
import { formatearPrecioCop } from '../utilidades/formato';

export type TipoDocumentoLegal = 'privacidad' | 'terminos';

interface PropiedadesModalLegal {
  documento: TipoDocumentoLegal | null;
  alCerrar: () => void;
}

export const ModalLegal: React.FC<PropiedadesModalLegal> = ({ documento, alCerrar }) => {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const [pestana, setPestana] = useState<TipoDocumentoLegal>('privacidad');

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;

    if (documento) {
      setPestana(documento);
      if (!dialogo.open) {
        dialogo.showModal();
      }
    } else if (dialogo.open) {
      dialogo.close();
    }
  }, [documento]);

  return (
    <dialog
      ref={dialogoRef}
      onClose={alCerrar}
      className="w-full max-w-2xl bg-[#FDFCFA] text-[#191B1B] border border-[#111313] p-6 shadow-2xl m-auto"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[#EAE5DC] mb-4">
        <div className="flex items-center gap-2">
          {pestana === 'privacidad' ? (
            <ShieldCheck className="w-5 h-5 text-[#8C7A5E]" />
          ) : (
            <FileText className="w-5 h-5 text-[#8C7A5E]" />
          )}
          <h3 className="font-serif text-xl sm:text-2xl text-[#111313]">
            {pestana === 'privacidad'
              ? 'Política de Tratamiento de Datos'
              : 'Términos y Condiciones Comerciales'}
          </h3>
        </div>
        <button
          type="button"
          onClick={alCerrar}
          className="p-1 hover:text-[#B6A17E]"
          aria-label="Cerrar documento legal"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex gap-2 border-b border-[#EAE5DC] pb-3 mb-4 font-mono text-[10px] uppercase tracking-wider">
        <button
          type="button"
          onClick={() => setPestana('privacidad')}
          className={`px-3 py-1.5 border transition-colors ${
            pestana === 'privacidad'
              ? 'bg-[#111313] text-[#FDFCFA] border-[#111313] font-semibold'
              : 'bg-[#FAF8F5] text-[#5C5C57] border-[#EAE5DC] hover:border-[#111313]'
          }`}
        >
          Política de Datos (Ley 1581/2012)
        </button>
        <button
          type="button"
          onClick={() => setPestana('terminos')}
          className={`px-3 py-1.5 border transition-colors ${
            pestana === 'terminos'
              ? 'bg-[#111313] text-[#FDFCFA] border-[#111313] font-semibold'
              : 'bg-[#FAF8F5] text-[#5C5C57] border-[#EAE5DC] hover:border-[#111313]'
          }`}
        >
          Términos Comerciales
        </button>
      </div>

      <div className="max-h-[58vh] overflow-y-auto pr-1 space-y-4 text-xs sm:text-[13px] text-[#3A3C3C] leading-relaxed">
        {pestana === 'privacidad' ? (
          <>
            <p>
              <strong>1. Responsable del tratamiento:</strong> CRUDA — Objetos en Concreto
              (Bogotá D.C., Colombia), canal oficial de atención{' '}
              <a href={`mailto:${CORREO_CONTACTO}`} className="underline text-[#111313]">
                {CORREO_CONTACTO}
              </a>{' '}
              y WhatsApp <strong>+57 304 389 5930</strong>.
            </p>
            <p>
              <strong>2. Datos recolectados y finalidad:</strong> Al realizar un pedido o enviar
              una consulta solicitamos nombre completo, correo electrónico, celular/WhatsApp,
              ciudad y dirección de entrega únicamente para gestionar fabricación, despacho en
              huacal, notificaciones de estado del pedido y soporte postventa.
            </p>
            <p>
              <strong>3. Procesamiento de pagos con Wompi:</strong> Los pagos en línea se procesan
              a través de la pasarela certificada Wompi (tarjetas, PSE, Nequi y Bancolombia). CRUDA
              no almacena números de tarjetas ni credenciales bancarias en sus servidores.
            </p>
            <p>
              <strong>4. Derechos del titular (Habeas Data — Ley 1581 de 2012):</strong> Como
              titular puedes conocer, actualizar, rectificar o solicitar la supresión de tus datos y
              revocar la autorización escribiendo a{' '}
              <a href={`mailto:${CORREO_CONTACTO}`} className="underline text-[#111313]">
                {CORREO_CONTACTO}
              </a>
              .
            </p>
          </>
        ) : (
          <>
            <p>
              <strong>1. Precios e impuestos:</strong> Todos los valores publicados están expresados
              en pesos colombianos (COP) e incluyen el IVA vigente (19%). Las piezas personalizadas
              en taller o bajo modelo .STL pueden requerir confirmación técnica previa.
            </p>
            <p>
              <strong>2. Tiempos de despacho y fabricación:</strong> Las referencias en stock se
              despachan en <strong>3 a 6 días hábiles</strong>. Las piezas fabricadas bajo pedido y
              modelos .STL requieren <strong>8 a 10 días hábiles</strong> para vaciado, curado en
              concreto UHPC y sellado hidrófugo.
            </p>
            <p>
              <strong>3. Envíos y embalaje:</strong> Despachamos en huacal estructural asegurado.
              En Bogotá D.C. y Sabana el envío es <strong>gratuito</strong> para pedidos desde{' '}
              <strong>${formatearPrecioCop(UMBRAL_ENVIO_GRATIS_COP)} COP</strong>; para otras
              ciudades aplica la tarifa indicada según zona o recogida sin costo en taller.
            </p>
            <p>
              <strong>4. Garantía y retracto (Ley 1480 de 2011):</strong> Todas las materas cuentan
              con <strong>5 años de garantía estructural</strong> frente a defectos de fabricación
              (no cubre fisuras o roturas por golpes, caídas o manipulación indebida). Para
              productos estándar de catálogo aplica el derecho de retracto dentro de los 5 días
              hábiles posteriores a la entrega, siempre que la pieza se devuelva sin uso y en su
              embalaje original; las piezas personalizadas bajo pedido (.STL o tono a medida) se
              rigen por las excepciones legales de confección personalizada.
            </p>
          </>
        )}
      </div>

      <div className="pt-4 mt-4 border-t border-[#EAE5DC]">
        <button
          type="button"
          onClick={alCerrar}
          className="w-full py-2.5 bg-[#111313] hover:bg-[#2B2D2D] text-[#FDFCFA] font-mono text-xs uppercase tracking-wider font-bold transition-colors"
        >
          Entendido
        </button>
      </div>
    </dialog>
  );
};

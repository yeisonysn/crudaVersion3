import type { ConfiguracionCheckoutWompi, ResultadoVerificacionWompi } from '../tipos/tienda';
import { peticionApi } from './apiCliente';

export interface OpcionesWidgetWompi {
  currency: 'COP';
  amountInCents: number;
  reference: string;
  publicKey: string;
  redirectUrl?: string;
  signature: {
    integrity: string;
  };
  customerData?: {
    email?: string;
    fullName?: string;
    phoneNumber?: string;
    phoneNumberPrefix?: string;
    legalId?: string;
    legalIdType?: string;
  };
}

export interface ResultadoWidgetWompi {
  transaction?: {
    id?: string;
    status?: string;
    reference?: string;
    paymentMethodType?: string;
  };
}

interface InstanciaWidgetWompi {
  open: (callback: (resultado: ResultadoWidgetWompi) => void) => void;
}

interface ConstructorWidgetWompi {
  new (opciones: OpcionesWidgetWompi): InstanciaWidgetWompi;
}

declare global {
  interface Window {
    WidgetCheckout?: ConstructorWidgetWompi;
  }
}

const URL_WIDGET_WOMPI = 'https://checkout.wompi.co/widget.js';
let promesaCargaScript: Promise<ConstructorWidgetWompi> | null = null;

export function cargarScriptWompi(): Promise<ConstructorWidgetWompi> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('El checkout de Wompi solo está disponible en el navegador.'));
  }

  if (window.WidgetCheckout) {
    return Promise.resolve(window.WidgetCheckout);
  }

  if (promesaCargaScript) {
    return promesaCargaScript;
  }

  promesaCargaScript = new Promise<ConstructorWidgetWompi>((resolve, reject) => {
    const existente = document.querySelector<HTMLScriptElement>(
      `script[src="${URL_WIDGET_WOMPI}"]`
    );

    const completar = () => {
      if (window.WidgetCheckout) {
        resolve(window.WidgetCheckout);
      } else {
        promesaCargaScript = null;
        reject(new Error('Wompi cargó el script pero WidgetCheckout no quedó disponible.'));
      }
    };

    const fallar = () => {
      promesaCargaScript = null;
      reject(new Error('No fue posible cargar la pasarela de pagos Wompi. Revisa tu conexión.'));
    };

    if (existente) {
      existente.addEventListener('load', completar, { once: true });
      existente.addEventListener('error', fallar, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = URL_WIDGET_WOMPI;
    script.async = true;
    script.onload = completar;
    script.onerror = fallar;
    document.head.appendChild(script);
  });

  return promesaCargaScript;
}

export function sanitizarTelefonoColombiano(telefono: string): string {
  const digitos = telefono.replace(/\D/g, '');
  if (digitos.length === 12 && digitos.startsWith('57')) {
    return digitos.slice(2);
  }
  return digitos.slice(-10);
}

export async function abrirCheckoutWidgetWompi(
  config: ConfiguracionCheckoutWompi,
  datosCliente: { fullName: string; email: string; phone: string }
): Promise<ResultadoWidgetWompi> {
  const WidgetCheckout = await cargarScriptWompi();
  const telefonoLimpio = sanitizarTelefonoColombiano(datosCliente.phone);

  const widget = new WidgetCheckout({
    currency: config.currency,
    amountInCents: config.amountInCents,
    reference: config.reference,
    publicKey: config.publicKey,
    redirectUrl: config.redirectUrl,
    signature: {
      integrity: config.integritySignature,
    },
    customerData: {
      email: datosCliente.email,
      fullName: datosCliente.fullName,
      ...(telefonoLimpio.length === 10
        ? { phoneNumber: telefonoLimpio, phoneNumberPrefix: '+57' }
        : {}),
    },
  });

  return new Promise<ResultadoWidgetWompi>((resolve) => {
    widget.open((resultado) => {
      resolve(resultado || {});
    });
  });
}

export async function verificarPagoWompi(transactionId: string): Promise<ResultadoVerificacionWompi> {
  return peticionApi<ResultadoVerificacionWompi>('/payments/wompi/verify', {
    method: 'POST',
    body: JSON.stringify({ transactionId }),
  });
}

export async function obtenerEstadoWompi(): Promise<{
  configured: boolean;
  sandbox: boolean;
  eventsConfigured: boolean;
}> {
  return peticionApi<{ configured: boolean; sandbox: boolean; eventsConfigured: boolean }>(
    '/payments/wompi/status'
  );
}

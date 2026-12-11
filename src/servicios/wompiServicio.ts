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
  blocked?: boolean;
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
const URL_WEB_CHECKOUT_WOMPI = 'https://checkout.wompi.co/p/';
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
    if (existente) {
      existente.remove();
    }

    let finalizado = false;
    const temporizador = window.setTimeout(() => {
      if (finalizado) return;
      finalizado = true;
      promesaCargaScript = null;
      reject(new Error('Tiempo de espera agotado al cargar Wompi. Intenta nuevamente o usa el enlace directo.'));
    }, 12000);

    const completar = () => {
      if (finalizado) return;
      finalizado = true;
      window.clearTimeout(temporizador);
      if (window.WidgetCheckout) {
        resolve(window.WidgetCheckout);
      } else {
        promesaCargaScript = null;
        reject(new Error('Wompi cargó el script pero WidgetCheckout no quedó disponible.'));
      }
    };

    const fallar = () => {
      if (finalizado) return;
      finalizado = true;
      window.clearTimeout(temporizador);
      promesaCargaScript = null;
      reject(new Error('No fue posible cargar la pasarela de pagos Wompi. Revisa tu conexión o bloqueadores.'));
    };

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

export function construirUrlWebCheckoutWompi(
  config: ConfiguracionCheckoutWompi,
  datosCliente?: { fullName?: string; email?: string; phone?: string }
): string {
  const pares: Array<[string, string]> = [
    ['public-key', config.publicKey.trim()],
    ['currency', config.currency],
    ['amount-in-cents', String(Math.round(config.amountInCents))],
    ['reference', config.reference.trim()],
    ['signature:integrity', config.integritySignature.trim()],
  ];

  if (config.redirectUrl?.trim()) {
    pares.push(['redirect-url', config.redirectUrl.trim()]);
  }
  if (datosCliente?.email?.trim()) {
    pares.push(['customer-data:email', datosCliente.email.trim()]);
  }
  if (datosCliente?.fullName?.trim()) {
    pares.push(['customer-data:full-name', datosCliente.fullName.trim()]);
  }
  if (datosCliente?.phone) {
    const telefonoLimpio = sanitizarTelefonoColombiano(datosCliente.phone);
    if (telefonoLimpio.length === 10) {
      pares.push(['customer-data:phone-number', telefonoLimpio]);
      pares.push(['customer-data:phone-number-prefix', '+57']);
    }
  }

  const query = pares.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  return `${URL_WEB_CHECKOUT_WOMPI}?${query}`;
}

export async function abrirCheckoutWidgetWompi(
  config: ConfiguracionCheckoutWompi,
  datosCliente: { fullName: string; email: string; phone: string },
  alAntesDeAbrir?: () => void
): Promise<ResultadoWidgetWompi> {
  if (!config.publicKey || !config.publicKey.trim().startsWith('pub_')) {
    throw new Error('La llave pública de Wompi no es válida (debe iniciar por "pub_").');
  }
  if (!Number.isInteger(config.amountInCents) || config.amountInCents <= 0) {
    throw new Error('El monto de pago en centavos para Wompi es inválido.');
  }
  if (!config.reference?.trim() || !config.integritySignature?.trim()) {
    throw new Error('Faltan la referencia o la firma de integridad para abrir Wompi.');
  }

  const WidgetCheckout = await cargarScriptWompi();
  const telefonoLimpio = sanitizarTelefonoColombiano(datosCliente.phone);

  let widget: InstanciaWidgetWompi;
  try {
    widget = new WidgetCheckout({
      currency: config.currency,
      amountInCents: config.amountInCents,
      reference: config.reference.trim(),
      publicKey: config.publicKey.trim(),
      redirectUrl: config.redirectUrl,
      signature: {
        integrity: config.integritySignature.trim(),
      },
      customerData: {
        email: datosCliente.email,
        fullName: datosCliente.fullName,
        ...(telefonoLimpio.length === 10
          ? { phoneNumber: telefonoLimpio, phoneNumberPrefix: '+57' }
          : {}),
      },
    });
  } catch (err: unknown) {
    const mensaje =
      err instanceof Error ? err.message : typeof err === 'string' ? err : 'No se pudo inicializar Wompi.';
    throw new Error(mensaje);
  }

  alAntesDeAbrir?.();
  window.scrollTo({ top: 0, behavior: 'auto' });

  return new Promise<ResultadoWidgetWompi>((resolve) => {
    let resuelto = false;
    let observador: MutationObserver | null = null;
    let timerCierre: number | null = null;
    let timerEscape: number | null = null;
    let botonEscape: HTMLButtonElement | null = null;

    const limpiarEscape = () => {
      if (timerEscape !== null) window.clearTimeout(timerEscape);
      botonEscape?.remove();
      botonEscape = null;
      window.removeEventListener('keydown', manejarEscape, true);
    };

    const finalizar = (resultado: ResultadoWidgetWompi) => {
      if (resuelto) return;
      resuelto = true;
      if (timerCierre !== null) window.clearTimeout(timerCierre);
      limpiarEscape();
      observador?.disconnect();
      if (resultado.blocked) {
        document.querySelectorAll<HTMLElement>('.waybox-modal').forEach((m) => m.remove());
      }
      resolve(resultado);
    };

    const manejarEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finalizar({ blocked: true });
      }
    };

    window.addEventListener('keydown', manejarEscape, true);

    timerEscape = window.setTimeout(() => {
      if (resuelto || typeof document === 'undefined') return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '¿Wompi no carga? Cerrar y usar enlace directo';
      btn.style.cssText =
        'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483647;padding:10px 16px;background:#111313;color:#FDFCFA;border:1px solid #B6A17E;font-family:monospace;font-size:12px;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,0.45);';
      btn.onclick = () => finalizar({ blocked: true });
      document.body.appendChild(btn);
      botonEscape = btn;
    }, 4500);

    const modales = document.querySelectorAll<HTMLElement>('.waybox-modal');
    const modalWompi = modales[modales.length - 1];
    if (modalWompi) {
      observador = new MutationObserver(() => {
        const cerrado =
          modalWompi.hasAttribute('hidden') ||
          modalWompi.classList.contains('waybox-modal-final-close');
        if (cerrado && timerCierre === null) {
          timerCierre = window.setTimeout(() => {
            finalizar({});
          }, 250);
        }
      });
      observador.observe(modalWompi, {
        attributes: true,
        attributeFilter: ['class', 'hidden'],
      });
    }

    widget.open((resultado) => {
      finalizar(resultado || {});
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
  keyValid?: boolean;
  envMismatch?: boolean;
}> {
  return peticionApi<{
    configured: boolean;
    sandbox: boolean;
    eventsConfigured: boolean;
    keyValid?: boolean;
    envMismatch?: boolean;
  }>('/payments/wompi/status');
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Eye,
  HeartHandshake,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  calcularPrecioConDescuento,
  formatearEtiquetaTalla,
  obtenerAcabadoInicial,
  obtenerAcabadosDisponibles,
  obtenerDescuentoVariante,
  obtenerPrimeraVarianteDisponible,
  obtenerStockPorColor,
  type OpcionAcabadoColor,
  type OpcionVarianteProducto,
  type ProductoCatalogo,
  type TallaProducto,
} from '../../compartido/catalogo';
import { enviarMensajeChatIa, obtenerContextoSocial } from '../servicios/chatIaServicio';
import type { ItemCarrito } from '../tipos/tienda';
import { obtenerMensajeError } from '../utilidades/errores';
import { formatearPrecioCop } from '../utilidades/formato';

interface MensajeChat {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  productIds?: string[];
}

interface PropiedadesDrawerChatIa {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  productos: ProductoCatalogo[];
  alAgregarAlCarrito: (item: Omit<ItemCarrito, 'cartItemId'>) => void;
  alComprarAhora: (item: Omit<ItemCarrito, 'cartItemId'>) => void;
  alVerProducto: (
    producto: ProductoCatalogo,
    tallaInicial?: TallaProducto,
    acabadoInicialId?: string
  ) => void;
}

const SUGERENCIAS_RAPIDAS = [
  'Busco una matera mediana para mi sala',
  '¿Qué opciones tienen para mesa o escritorio?',
  'Quiero ver las materas disponibles y sus precios',
] as const;

function limpiarFormatoChat(texto: string): string {
  return texto
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/^\s*\*\s+/gm, '• ')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizarBusqueda(valor: string): string {
  return valor
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function detectarProductosRecomendados(
  texto: string,
  productos: ProductoCatalogo[]
): ProductoCatalogo[] {
  if (!texto || productos.length === 0) return [];
  const q = normalizarBusqueda(texto);
  const encontrados: Array<{ producto: ProductoCatalogo; indice: number }> = [];

  for (const prod of productos) {
    const nombreNorm = normalizarBusqueda(prod.name);
    const refNorm = normalizarBusqueda(prod.reference);
    const slugNorm = normalizarBusqueda(prod.slug.replace(/-/g, ' '));

    let pos = -1;
    if (nombreNorm.length >= 4) {
      pos = q.indexOf(nombreNorm);
    }
    if (pos === -1 && refNorm.length >= 4) {
      pos = q.indexOf(refNorm);
    }
    if (pos === -1 && slugNorm.length >= 4) {
      pos = q.indexOf(slugNorm);
    }
    if (pos === -1) {
      const palabras = nombreNorm.split(/\s+/).filter((w) => w.length >= 4);
      if (palabras.length >= 2) {
        const par = `${palabras[0]} ${palabras[1]}`;
        pos = q.indexOf(par);
      }
    }

    if (pos !== -1) {
      encontrados.push({ producto: prod, indice: pos });
    }
  }

  encontrados.sort((a, b) => a.indice - b.indice);
  return encontrados.slice(0, 4).map((e) => e.producto);
}

function horaActualColombia(): string {
  return new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

function crearMensajeBienvenida(): MensajeChat {
  return {
    id: 'welcome-cruda-ai',
    role: 'assistant',
    content:
      '¡Hola! Qué gusto saludarte. Estoy aquí para ayudarte a encontrar la matera perfecta sin enredos.\n\nCuéntame qué espacio quieres decorar (por ejemplo una mesa, un rincón de tu sala o un balcón) o qué planta tienes, y te muestro opciones reales con sus precios para que las veas y compres aquí mismo.',
    timestamp: horaActualColombia(),
  };
}

interface PropiedadesTarjetaProductoChat {
  producto: ProductoCatalogo;
  alAgregarAlCarrito: (item: Omit<ItemCarrito, 'cartItemId'>) => void;
  alComprarAhora: (item: Omit<ItemCarrito, 'cartItemId'>) => void;
  alVerProducto: (
    producto: ProductoCatalogo,
    tallaInicial?: TallaProducto,
    acabadoInicialId?: string
  ) => void;
}

const TarjetaProductoChat: React.FC<PropiedadesTarjetaProductoChat> = ({
  producto,
  alAgregarAlCarrito,
  alComprarAhora,
  alVerProducto,
}) => {
  const acabados = useMemo(
    () => obtenerAcabadosDisponibles(producto.availableColorIds),
    [producto.availableColorIds]
  );
  const varianteInicial = useMemo(
    () =>
      obtenerPrimeraVarianteDisponible(producto.variants) || producto.variants[0],
    [producto.variants]
  );
  const [tallaSeleccionada, setTallaSeleccionada] = useState<string>(
    varianteInicial?.size || 'M'
  );
  const [acabadoId, setAcabadoId] = useState<string>(
    () => obtenerAcabadoInicial(producto.availableColorIds, producto.defaultColorHex).id
  );
  const [agregadoReciente, setAgregadoReciente] = useState<boolean>(false);

  const varianteActual: OpcionVarianteProducto | undefined = useMemo(
    () => producto.variants.find((v) => v.size === tallaSeleccionada) || varianteInicial,
    [producto.variants, tallaSeleccionada, varianteInicial]
  );

  const acabadoActual: OpcionAcabadoColor = useMemo(
    () => acabados.find((a) => a.id === acabadoId) || acabados[0],
    [acabados, acabadoId]
  );

  if (!varianteActual) return null;

  const stockDisponible = obtenerStockPorColor(
    varianteActual,
    acabadoActual.id,
    producto.stockCount
  );

  const { activo: descuentoActivo, porcentaje } = obtenerDescuentoVariante(
    varianteActual,
    producto.discountActive,
    producto.discountPercent
  );
  const precioFinal = calcularPrecioConDescuento(
    varianteActual.priceCop + acabadoActual.surchargeCop,
    descuentoActivo,
    porcentaje
  );

  const fotoUrl = producto.imageUrl || producto.imageUrls?.[0] || '';

  const construirItemCarrito = (): Omit<ItemCarrito, 'cartItemId'> => ({
    productId: producto.id,
    sku: `${producto.reference}-${varianteActual.skuSuffix}`,
    name: producto.name,
    size: varianteActual.size,
    finish: acabadoActual.name,
    colorHex: acabadoActual.hex,
    unitPrice: precioFinal,
    quantity: 1,
    isCustomStl: false,
    leadTimeDays: producto.leadTimeDays,
  });

  const manejarAgregar = () => {
    if (stockDisponible <= 0) return;
    alAgregarAlCarrito(construirItemCarrito());
    setAgregadoReciente(true);
    window.setTimeout(() => setAgregadoReciente(false), 1800);
  };

  const manejarComprar = () => {
    if (stockDisponible <= 0) return;
    alComprarAhora(construirItemCarrito());
  };

  return (
    <div className="bg-[#FDFCFA] border border-[#E4DDD1] hover:border-[#B6A17E] transition-colors p-3 space-y-2.5 shadow-sm">
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => alVerProducto(producto, varianteActual.size, acabadoActual.id)}
          className="w-16 h-16 bg-[#F3EFE8] border border-[#EAE5DC] shrink-0 overflow-hidden flex items-center justify-center group"
          title="Ver detalle y 3D"
        >
          {fotoUrl ? (
            <img
              src={fotoUrl}
              alt={producto.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div
              className="w-8 h-8 rounded-sm border border-[#111313]/20"
              style={{ backgroundColor: acabadoActual.hex }}
            />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <span className="font-mono text-[9px] uppercase tracking-wider text-[#8C7A5E] block truncate">
            {producto.collection}
          </span>
          <h4 className="font-serif text-[13px] font-bold text-[#111313] leading-snug truncate">
            {producto.name}
          </h4>
          <p className="text-[11px] text-[#5C5C57] line-clamp-1">{producto.subtitle}</p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xs font-bold text-[#111313]">
              ${formatearPrecioCop(precioFinal)} COP
            </span>
            <span className="font-mono text-[9.5px] text-[#8C8C87]">{varianteActual.dimensions}</span>
          </div>
        </div>
      </div>

      {/* Selector rápido de tamaño y tono */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F0EBE2]">
        <div className="flex items-center gap-1">
          {producto.variants.map((v) => {
            const activa = v.size === varianteActual.size;
            return (
              <button
                key={v.size}
                type="button"
                onClick={() => setTallaSeleccionada(v.size)}
                className={`px-2 py-0.5 font-mono text-[10px] border transition-colors ${
                  activa
                    ? 'bg-[#111313] text-[#FDFCFA] border-[#111313] font-semibold'
                    : 'bg-[#FAF8F5] text-[#5C5C57] border-[#E4DDD1] hover:border-[#111313]'
                }`}
              >
                {v.size}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5" title={`Color: ${acabadoActual.name}`}>
          {acabados.map((ac) => {
            const seleccionado = ac.id === acabadoActual.id;
            return (
              <button
                key={ac.id}
                type="button"
                onClick={() => setAcabadoId(ac.id)}
                aria-label={ac.name}
                title={ac.name}
                className={`w-4 h-4 rounded-full border transition-transform ${
                  seleccionado ? 'border-[#111313] scale-110 ring-1 ring-[#B6A17E]' : 'border-[#CFC8BC]'
                }`}
                style={{ backgroundColor: ac.hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Acciones directas de compra */}
      <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5 pt-0.5">
        <button
          type="button"
          disabled={stockDisponible <= 0}
          onClick={manejarAgregar}
          className="py-1.5 px-2 bg-[#111313] hover:bg-[#2B2D2D] disabled:opacity-40 text-[#FDFCFA] font-mono text-[10px] uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-colors"
        >
          {agregadoReciente ? (
            <>
              <Check className="w-3 h-3 text-[#25D366]" />
              <span>Agregado</span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-3 h-3 text-[#B6A17E]" />
              <span>{stockDisponible > 0 ? 'Agregar' : 'Agotado'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={stockDisponible <= 0}
          onClick={manejarComprar}
          className="py-1.5 px-2 bg-[#B6A17E] hover:bg-[#C7B390] disabled:opacity-40 text-[#111313] font-mono text-[10px] uppercase font-bold tracking-wider inline-flex items-center justify-center gap-1 transition-colors"
        >
          <span>Comprar</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={() => alVerProducto(producto, varianteActual.size, acabadoActual.id)}
          className="py-1.5 px-2 border border-[#D5CFC4] hover:border-[#111313] text-[#191B1B] font-mono text-[10px] inline-flex items-center justify-center transition-colors"
          title={`Ver detalle de ${formatearEtiquetaTalla(varianteActual.size)}`}
          aria-label={`Ver detalle de ${producto.name}`}
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const DrawerChatIa: React.FC<PropiedadesDrawerChatIa> = ({
  isOpen,
  onOpen,
  onClose,
  productos,
  alAgregarAlCarrito,
  alComprarAhora,
  alVerProducto,
}) => {
  const [sessionId, setSessionId] = useState<string>(() => {
    try {
      const guardada = localStorage.getItem('cruda_n8n_session_id');
      if (guardada) return guardada;
      const nueva = `cruda-web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem('cruda_n8n_session_id', nueva);
      return nueva;
    } catch {
      return `cruda-web-${Date.now()}`;
    }
  });

  const [mensajes, setMensajes] = useState<MensajeChat[]>(() => {
    try {
      const guardado = localStorage.getItem('cruda_n8n_chat_history');
      if (!guardado) return [crearMensajeBienvenida()];
      const parsed = JSON.parse(guardado) as MensajeChat[];
      return parsed.map((m) => ({ ...m, content: limpiarFormatoChat(m.content) }));
    } catch {
      return [crearMensajeBienvenida()];
    }
  });

  const [entrada, setEntrada] = useState<string>('');
  const [cargando, setCargando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [panelIzquierdoAbierto, setPanelIzquierdoAbierto] = useState<boolean>(true);
  const [contextoSocial] = useState(() => obtenerContextoSocial());
  const finMensajesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const productosPorId = useMemo(
    () => new Map(productos.map((p) => [p.id, p])),
    [productos]
  );

  // Últimos productos recomendados para mostrar en el panel izquierdo junto al chat
  const productosRecomendadosActuales = useMemo(() => {
    for (let i = mensajes.length - 1; i >= 0; i -= 1) {
      const msg = mensajes[i];
      if (msg.role !== 'assistant') continue;
      if (msg.productIds && msg.productIds.length > 0) {
        const lista = msg.productIds
          .map((id) => productosPorId.get(id))
          .filter((p): p is ProductoCatalogo => Boolean(p));
        if (lista.length > 0) return lista;
      }
      const detectados = detectarProductosRecomendados(msg.content, productos);
      if (detectados.length > 0) return detectados;
    }
    return [];
  }, [mensajes, productos, productosPorId]);

  useEffect(() => {
    try {
      localStorage.setItem('cruda_n8n_chat_history', JSON.stringify(mensajes));
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [mensajes]);

  useEffect(() => {
    if (!isOpen) return;
    finMensajesRef.current?.scrollIntoView({ behavior: 'smooth' });
    const timer = setTimeout(() => inputRef.current?.focus(), 150);
    return () => clearTimeout(timer);
  }, [isOpen, mensajes, cargando]);

  const reiniciarSesion = () => {
    const nueva = `cruda-web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setSessionId(nueva);
    setMensajes([crearMensajeBienvenida()]);
    setMensajeError(null);
    try {
      localStorage.setItem('cruda_n8n_session_id', nueva);
      localStorage.removeItem('cruda_n8n_chat_history');
    } catch {
      // Ignorar
    }
  };

  const enviarMensaje = async (textoForzado?: string) => {
    const textoLimpio = (textoForzado ?? entrada).trim();
    if (!textoLimpio || cargando) return;

    const mensajeUsuario: MensajeChat = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: textoLimpio,
      timestamp: horaActualColombia(),
    };

    setMensajes((prev) => [...prev, mensajeUsuario]);
    if (!textoForzado) setEntrada('');
    setCargando(true);
    setMensajeError(null);

    try {
      const respuestaCruda = await enviarMensajeChatIa(textoLimpio, sessionId, contextoSocial);
      const respuestaLimpia = limpiarFormatoChat(respuestaCruda);
      const productosDetectados = detectarProductosRecomendados(respuestaLimpia, productos);

      if (productosDetectados.length > 0) {
        setPanelIzquierdoAbierto(true);
      }

      setMensajes((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: respuestaLimpia,
          timestamp: horaActualColombia(),
          productIds: productosDetectados.map((p) => p.id),
        },
      ]);
    } catch (err: unknown) {
      setMensajeError(obtenerMensajeError(err, 'No fue posible conectar con nuestro asesor en este momento.'));
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-3 px-4 py-3.5 bg-[#111313] hover:bg-[#2B2D2D] text-[#FDFCFA] border border-[#B6A17E]/60 shadow-2xl transition-all group"
          aria-label="Abrir chat con Asesor CRUDA"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#25D366]" />
          </span>
          <Sparkles className="w-4 h-4 text-[#B6A17E] group-hover:rotate-12 transition-transform" />
          <div className="text-left">
            <span className="block font-mono text-[11px] uppercase tracking-widest font-bold leading-none">
              Asesor CRUDA
            </span>
            <span className="block font-mono text-[9px] text-[#B6A17E] tracking-wider mt-0.5">
              Te ayudamos a elegir
            </span>
          </div>
        </button>
      )}

      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-[#111313]/30 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none sm:pointer-events-none"
        />
      )}

      {/* Panel izquierdo flotante en escritorio cuando el chat recomienda materas */}
      {isOpen && panelIzquierdoAbierto && productosRecomendadosActuales.length > 0 && (
        <section
          aria-label="Materas recomendadas en el chat"
          className="hidden lg:flex fixed top-0 right-[410px] z-50 h-full w-[336px] bg-[#FAF8F5] border-l border-[#111313] shadow-2xl flex-col"
        >
          <div className="p-4 bg-[#181B1C] text-[#FDFCFA] border-b border-[#2B2D2D] flex items-center justify-between">
            <div>
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#B6A17E] block">
                Recomendadas para ti
              </span>
              <h3 className="font-serif text-sm font-bold text-[#FDFCFA]">
                Elige tamaño, color y compra aquí
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setPanelIzquierdoAbierto(false)}
              className="p-1.5 text-[#A7A7A2] hover:text-[#FDFCFA] transition-colors"
              title="Ocultar sugerencias"
              aria-label="Ocultar sugerencias"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {productosRecomendadosActuales.map((prod) => (
              <TarjetaProductoChat
                key={prod.id}
                producto={prod}
                alAgregarAlCarrito={alAgregarAlCarrito}
                alComprarAhora={alComprarAhora}
                alVerProducto={alVerProducto}
              />
            ))}
          </div>
        </section>
      )}

      <aside
        aria-label="Asesor CRUDA"
        className={`fixed top-0 right-0 z-50 h-full w-full sm:w-[410px] bg-[#FDFCFA] border-l border-[#111313] shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="p-4 bg-[#111313] text-[#FDFCFA] border-b border-[#2B2D2D] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-[#B6A17E]/20 border border-[#B6A17E] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[#B6A17E]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-base tracking-wider font-bold text-[#FDFCFA]">
                  ASESOR CRUDA
                </h3>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#25D366]/20 text-[#25D366] font-mono text-[9px] uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#25D366]" />
                  En línea
                </span>
              </div>
              <p className="font-mono text-[10px] text-[#B6A17E]">
                Te ayudo a elegir la matera ideal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {productosRecomendadosActuales.length > 0 && !panelIzquierdoAbierto && (
              <button
                type="button"
                onClick={() => setPanelIzquierdoAbierto(true)}
                className="hidden lg:inline-flex items-center gap-1 px-2 py-1 bg-[#B6A17E]/20 border border-[#B6A17E]/60 text-[#B6A17E] hover:text-[#FDFCFA] font-mono text-[9px] uppercase"
                title="Mostrar materas recomendadas a la izquierda"
              >
                <ShoppingBag className="w-3 h-3" />
                <span>Ver ({productosRecomendadosActuales.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={reiniciarSesion}
              title="Nueva conversación"
              className="p-1.5 text-[#8C8C87] hover:text-[#FDFCFA] border border-transparent hover:border-[#303333] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Cerrar chat"
              className="p-1.5 text-[#8C8C87] hover:text-[#FDFCFA] border border-transparent hover:border-[#303333] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-4 py-2 bg-[#FAF8F5] border-b border-[#EAE5DC] flex items-center justify-between gap-2 font-mono text-[10px] text-[#5C5C57]">
          <div className="flex items-center gap-2 min-w-0">
            <HeartHandshake className="w-3.5 h-3.5 text-[#8C7A5E] shrink-0" />
            <span className="truncate">Guía fácil para tu espacio · Compra directa aquí</span>
          </div>
          {contextoSocial?.ref && (
            <span className="shrink-0 px-1.5 py-0.5 bg-[#111313] text-[#B6A17E] text-[9px] uppercase">
              {contextoSocial.ref}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FDFCFA]">
          {mensajes.map((msg) => {
            const productosDelMensaje =
              msg.role === 'assistant'
                ? msg.productIds && msg.productIds.length > 0
                  ? msg.productIds
                      .map((id) => productosPorId.get(id))
                      .filter((p): p is ProductoCatalogo => Boolean(p))
                  : detectarProductosRecomendados(msg.content, productos)
                : [];

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] p-3.5 text-[13px] leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#111313] text-[#FDFCFA] border border-[#111313]'
                      : 'bg-[#FAF8F5] text-[#191B1B] border border-[#EAE5DC]'
                  }`}
                >
                  {limpiarFormatoChat(msg.content)}
                </div>

                {/* En pantallas pequeñas/móviles mostramos las tarjetas directo bajo el mensaje */}
                {productosDelMensaje.length > 0 && (
                  <div className="lg:hidden w-full max-w-[94%] mt-2 space-y-2">
                    {productosDelMensaje.map((prod) => (
                      <TarjetaProductoChat
                        key={`${msg.id}-${prod.id}`}
                        producto={prod}
                        alAgregarAlCarrito={alAgregarAlCarrito}
                        alComprarAhora={alComprarAhora}
                        alVerProducto={alVerProducto}
                      />
                    ))}
                  </div>
                )}

                <span className="font-mono text-[9px] text-[#8C8C87] mt-1 px-1">
                  {msg.role === 'user' ? 'Tú' : 'Asesor CRUDA'} · {msg.timestamp}
                </span>
              </div>
            );
          })}

          {cargando && (
            <div className="flex flex-col items-start">
              <div className="bg-[#FAF8F5] border border-[#EAE5DC] px-4 py-3 text-xs font-mono text-[#5C5C57] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#B6A17E] animate-ping" />
                <span>Buscando opciones para ti...</span>
              </div>
            </div>
          )}

          {mensajeError && (
            <div className="p-3 bg-red-50 border border-red-300 text-red-800 font-mono text-[11px]">
              {mensajeError}
            </div>
          )}

          <div ref={finMensajesRef} />
        </div>

        {mensajes.length <= 2 && !cargando && (
          <div className="px-4 py-2.5 bg-[#FAF8F5] border-t border-[#EAE5DC] space-y-1.5">
            <span className="block font-mono text-[9px] uppercase tracking-wider text-[#8C8C87]">
              Ideas para empezar:
            </span>
            <div className="flex flex-col gap-1.5">
              {SUGERENCIAS_RAPIDAS.map((sugerencia) => (
                <button
                  key={sugerencia}
                  type="button"
                  onClick={() => enviarMensaje(sugerencia)}
                  className="text-left px-2.5 py-1.5 bg-[#FDFCFA] hover:bg-[#111313] hover:text-[#FDFCFA] border border-[#EAE5DC] font-mono text-[10px] text-[#191B1B] transition-colors truncate"
                >
                  → {sugerencia}
                </button>
              ))}
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            enviarMensaje();
          }}
          className="p-3 bg-[#FAF8F5] border-t border-[#EAE5DC] flex gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={entrada}
            onChange={(e) => setEntrada(e.target.value)}
            disabled={cargando}
            placeholder="Cuéntame qué espacio o matera buscas..."
            className="flex-1 bg-[#FDFCFA] text-[#111313] placeholder:text-[#6B6B66] caret-[#111313] border border-[#D5CFC4] focus:border-[#111313] px-3 py-2.5 text-xs font-medium outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={cargando || !entrada.trim()}
            className="px-4 py-2.5 bg-[#111313] hover:bg-[#2B2D2D] disabled:opacity-40 text-[#FDFCFA] font-mono text-xs uppercase flex items-center justify-center transition-colors"
            aria-label="Enviar mensaje"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </aside>
    </>
  );
};

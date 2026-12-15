import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  MapPin,
  MessageSquare,
  Minus,
  Navigation,
  Package,
  Plus,
  RefreshCw,
  Ruler,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACABADOS_COLORES,
  MULTIPLICADORES_ESCALA,
  calcularPrecioConDescuento,
  derivarColoresDesdeVariantes,
  distribuirStockEnColores,
  formatearEtiquetaTalla,
  generarSufijoSkuTalla,
  limpiarNombreTalla,
  normalizarPorcentajeDescuento,
  obtenerAcabadoInicial,
  obtenerAcabadoPorHex,
  obtenerAcabadosDisponibles,
  obtenerDescuentoVariante,
  obtenerStockPorColor,
  obtenerStockVariante,
  obtenerVariantePrincipal,
  productoTieneAlgunaOfertaEnStock,
  recalcularPreciosVariantesExistentes,
  resumirDescuentoProducto,
  type OpcionVarianteProducto,
  type ProductoCatalogo,
} from '../../compartido/catalogo';
import {
  ETIQUETAS_ESTADO_PEDIDO,
  TRANSICIONES_PEDIDO_VALIDAS,
  type EstadoPedido,
} from '../../compartido/constantes';
import { iniciarSesionAdmin, type RolAcceso } from '../servicios/adminServicio';
import { actualizarMatera } from '../servicios/materasServicio';
import { actualizarEstadoPedido, obtenerPedidosAdmin } from '../servicios/pedidosServicio';
import { obtenerEstadoWompi } from '../servicios/wompiServicio';
import type { MateraStlServidor, RespuestaPedido } from '../tipos/tienda';
import { obtenerMensajeError } from '../utilidades/errores';
import { construirEnlaceWhatsapp, formatearPrecioCop } from '../utilidades/formato';
import { navegarA } from '../utilidades/navegacion';

function normalizarTelefonoWhatsappColombia(telefono: string): string {
  const digitos = telefono.replace(/\D/g, '');
  if (!digitos) return '';
  if (digitos.startsWith('57') && digitos.length >= 12) return digitos;
  if (digitos.length === 10) return `57${digitos}`;
  return digitos;
}

function construirMensajeWhatsappPedido(pedido: RespuestaPedido, estado: EstadoPedido): string {
  const primerNombre = pedido.customer.fullName.trim().split(/\s+/)[0] || pedido.customer.fullName;
  const piezas = pedido.items
    .map((it) => `${it.quantity}× ${it.name} (${formatearEtiquetaTalla(it.size)}, ${it.finish})`)
    .join(', ');

  switch (estado) {
    case 'PAID':
      return `¡Hola ${primerNombre}! Confirmamos el pago de tu orden ${pedido.orderNumber} (${piezas}). Ya la estamos alistando en nuestro taller en Bogotá; te avisamos en cuanto programemos la entrega.`;
    case 'IN_PRODUCTION':
      return `Hola ${primerNombre}, tu orden ${pedido.orderNumber} (${piezas}) ya está en alistamiento, revisión de sellado y empaque en CRUDA.`;
    case 'READY':
      return `¡Hola ${primerNombre}! Tu pedido ${pedido.orderNumber} (${piezas}) ya está empacado y listo para salir hacia ${pedido.customer.address}, ${pedido.customer.city}. ¿Qué horario te queda mejor para recibirlo?`;
    case 'SHIPPED':
      return `Hola ${primerNombre}, ¡ya vamos en camino con tu pedido ${pedido.orderNumber} hacia ${pedido.customer.address}! Te escribimos al estar cerca.`;
    case 'DELIVERED':
      return `¡Hola ${primerNombre}! Confirmamos la entrega de tu orden ${pedido.orderNumber}. ¡Gracias por elegir diseño en concreto CRUDA!`;
    default:
      return `Hola ${primerNombre}, te escribimos de CRUDA respecto a tu orden ${pedido.orderNumber} (${piezas}).`;
  }
}

export type PestanaModalAdmin = 'inventario' | 'pedidos';

interface BorradorVarianteAdmin {
  uid: string;
  size: string;
  label: string;
  dimensions: string;
  weightKg: string;
  priceCop: string;
  stockByColor: Record<string, string>;
  discountActive: boolean;
  discountPercent: string;
}

interface BorradorInventario {
  precio: string;
  variantes: BorradorVarianteAdmin[];
  porcentajeDescuento: string;
}

function crearUidVarianteAdmin(): string {
  return `var-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

interface PropiedadesModalAdmin {
  abierto: boolean;
  alCerrar: () => void;
  token: string;
  productos: ProductoCatalogo[];
  pestanaInicial?: PestanaModalAdmin;
  alIniciarSesion: (token: string, rol: RolAcceso) => void;
  alCerrarSesion: () => void;
  alActualizarMatera: (matera: MateraStlServidor) => void;
  alRecargarCatalogo: () => Promise<void> | void;
  notificar: (mensaje: string) => void;
}

const DESCUENTOS_RAPIDOS = [10, 15, 20, 30] as const;

function crearMapaStockVarianteAdmin(
  stockInicial: number,
  coloresDisponibles: readonly string[],
  colorInicialId: string,
  previo?: Record<string, number>
): Record<string, string> {
  const resultado: Record<string, string> = {};
  if (previo && Object.keys(previo).length > 0) {
    for (const c of ACABADOS_COLORES) {
      resultado[c.id] = String(Math.max(0, Math.floor(previo[c.id] ?? 0)));
    }
    return resultado;
  }
  const repartido = distribuirStockEnColores(stockInicial, coloresDisponibles, colorInicialId);
  for (const c of ACABADOS_COLORES) {
    resultado[c.id] = String(repartido[c.id] ?? 0);
  }
  return resultado;
}

function mapearVariantesABorrador(
  variantes: readonly OpcionVarianteProducto[],
  precioRespaldo: number,
  stockRespaldo: number,
  coloresDisponibles: readonly string[],
  colorInicialId: string,
  descProdActivo = false,
  descProdPct = 0
): BorradorVarianteAdmin[] {
  if (variantes.length > 0) {
    return variantes.map((v, idx) => {
      const { activo, porcentaje } = obtenerDescuentoVariante(v, descProdActivo, descProdPct);
      return {
        uid: `var-init-${idx}-${v.size}`,
        size: v.size,
        label: v.label || v.size,
        dimensions: v.dimensions || MULTIPLICADORES_ESCALA.M.dimensions,
        weightKg: String(v.weightKg ?? 8.2),
        priceCop: String(v.priceCop),
        stockByColor: crearMapaStockVarianteAdmin(
          obtenerStockVariante(v, stockRespaldo),
          coloresDisponibles,
          colorInicialId,
          v.stockByColor
        ),
        discountActive: activo,
        discountPercent: String(porcentaje > 0 ? porcentaje : descProdPct > 0 ? descProdPct : 15),
      };
    });
  }
  const pctDef = normalizarPorcentajeDescuento(descProdPct);
  const activoDef = Boolean(descProdActivo) && pctDef > 0;
  return [
    {
      uid: 'var-init-0-UNICA',
      size: 'UNICA',
      label: 'Medida única',
      dimensions: MULTIPLICADORES_ESCALA.UNICA.dimensions,
      weightKg: '8.2',
      priceCop: String(Math.max(0, precioRespaldo)),
      stockByColor: crearMapaStockVarianteAdmin(
        Math.max(0, stockRespaldo),
        coloresDisponibles,
        colorInicialId
      ),
      discountActive: activoDef,
      discountPercent: String(pctDef > 0 ? pctDef : 15),
    },
  ];
}

function crearBorradorDesdeProducto(p: ProductoCatalogo): BorradorInventario {
  const coloresDisponibles = obtenerAcabadosDisponibles(
    p.availableColorIds,
    p.defaultColorHex
  ).map((c) => c.id);
  const colorInicialId = obtenerAcabadoInicial(
    p.availableColorIds,
    p.defaultColorHex
  ).id;
  const resumen = resumirDescuentoProducto(p.variants, p.discountActive, p.discountPercent);
  return {
    precio: String(p.basePriceCop),
    variantes: mapearVariantesABorrador(
      p.variants,
      p.basePriceCop,
      p.stockCount,
      coloresDisponibles,
      colorInicialId,
      p.discountActive,
      p.discountPercent
    ),
    porcentajeDescuento: String(resumen.discountPercent > 0 ? resumen.discountPercent : 15),
  };
}

function calcularStockVarianteBorrador(v: BorradorVarianteAdmin): number {
  return ACABADOS_COLORES.reduce(
    (acc, c) => acc + Math.max(0, Math.floor(Number(v.stockByColor[c.id]) || 0)),
    0
  );
}

function calcularStockBorrador(b: BorradorInventario): number {
  return b.variantes.reduce(
    (acc, v) => acc + calcularStockVarianteBorrador(v),
    0
  );
}

function convertirBorradorAVariantes(borrador: BorradorInventario): OpcionVarianteProducto[] {
  return borrador.variantes.map((v) => {
    const sizeLimpio = limpiarNombreTalla(v.size) || 'Estándar';
    const stockByColorNum: Record<string, number> = {};
    let stockSum = 0;
    for (const c of ACABADOS_COLORES) {
      const val = Math.max(0, Math.floor(Number(v.stockByColor[c.id]) || 0));
      stockByColorNum[c.id] = val;
      stockSum += val;
    }
    const pctVar = normalizarPorcentajeDescuento(v.discountPercent);
    const descOk = v.discountActive && pctVar > 0;
    return {
      size: sizeLimpio,
      label: sizeLimpio === 'UNICA' ? 'Medida única' : v.label.trim() || sizeLimpio,
      dimensions: v.dimensions.trim() || MULTIPLICADORES_ESCALA.M.dimensions,
      weightKg: Math.max(0.1, Math.round((parseFloat(v.weightKg) || 8.2) * 10) / 10),
      priceCop: Math.max(0, Math.round(Number(v.priceCop) || 0)),
      stock: stockSum,
      stockByColor: stockByColorNum,
      discountActive: descOk,
      discountPercent: descOk ? pctVar : 0,
      skuSuffix: generarSufijoSkuTalla(sizeLimpio),
    };
  });
}

export const ModalAdmin: React.FC<PropiedadesModalAdmin> = ({
  abierto,
  alCerrar,
  token,
  productos,
  pestanaInicial = 'inventario',
  alIniciarSesion,
  alCerrarSesion,
  alActualizarMatera,
  alRecargarCatalogo,
  notificar,
}) => {
  const dialogoRef = useRef<HTMLDialogElement>(null);

  const [usuario, setUsuario] = useState<string>('');
  const [clave, setClave] = useState<string>('');
  const [errorLogin, setErrorLogin] = useState<string | null>(null);
  const [ingresando, setIngresando] = useState<boolean>(false);

  const [pestanaActiva, setPestanaActiva] = useState<PestanaModalAdmin>(pestanaInicial);
  const [filtroInventario, setFiltroInventario] = useState<'todas' | 'ofertas' | 'critico'>('todas');
  const [borradores, setBorradores] = useState<Record<string, BorradorInventario>>({});
  const [tamanosAbiertos, setTamanosAbiertos] = useState<Record<string, boolean>>({});
  const [guardandoMateraId, setGuardandoMateraId] = useState<string | null>(null);

  const [pedidosAdmin, setPedidosAdmin] = useState<RespuestaPedido[]>([]);
  const [cargandoPedidos, setCargandoPedidos] = useState<boolean>(false);
  const [actualizandoPedidoId, setActualizandoPedidoId] = useState<string | null>(null);
  const [estadoWompi, setEstadoWompi] = useState<{
    configured: boolean;
    sandbox: boolean;
    eventsConfigured: boolean;
  } | null>(null);

  const cargarEstadoWompi = useCallback(async () => {
    try {
      const estado = await obtenerEstadoWompi();
      setEstadoWompi(estado);
    } catch {
      setEstadoWompi(null);
    }
  }, []);

  const cargarPedidos = useCallback(
    async (jwtToken: string) => {
      if (!jwtToken) return;
      setCargandoPedidos(true);
      try {
        const lista = await obtenerPedidosAdmin(jwtToken);
        setPedidosAdmin(lista);
      } catch (err: unknown) {
        const msg = obtenerMensajeError(err, 'No se pudieron cargar los pedidos.');
        notificar(msg);
        if (msg.toLowerCase().includes('expirada') || msg.toLowerCase().includes('token')) {
          alCerrarSesion();
        }
      } finally {
        setCargandoPedidos(false);
      }
    },
    [alCerrarSesion, notificar]
  );

  useEffect(() => {
    if (abierto) {
      setPestanaActiva(pestanaInicial);
    }
  }, [abierto, pestanaInicial]);

  useEffect(() => {
    if (!abierto) return;
    setBorradores((prev) => {
      const siguiente: Record<string, BorradorInventario> = {};
      for (const p of productos) {
        siguiente[p.id] = prev[p.id] ?? crearBorradorDesdeProducto(p);
      }
      return siguiente;
    });
  }, [abierto, productos]);

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) {
      dialogo.showModal();
      if (token) {
        cargarPedidos(token);
        cargarEstadoWompi();
      }
    } else if (!abierto && dialogo.open) {
      dialogo.close();
    }
  }, [abierto, token, cargarPedidos, cargarEstadoWompi]);

  const resumenInventario = useMemo(() => {
    let unidadesTotales = 0;
    let agotadas = 0;
    let stockBajo = 0;
    let enOferta = 0;

    for (const p of productos) {
      const s = Math.max(0, p.stockCount);
      unidadesTotales += s;
      const tieneTallaAgotada = p.variants.some((v) => obtenerStockVariante(v, p.stockCount) === 0);
      const tieneTallaBaja = p.variants.some((v) => {
        const sv = obtenerStockVariante(v, p.stockCount);
        return sv > 0 && sv <= 1;
      });
      if (s === 0) agotadas += 1;
      else if (s <= 2 || tieneTallaAgotada || tieneTallaBaja) stockBajo += 1;
      if (productoTieneAlgunaOfertaEnStock(p)) enOferta += 1;
    }

    return {
      totalReferencias: productos.length,
      unidadesTotales,
      agotadas,
      stockBajo,
      enOferta,
    };
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    if (filtroInventario === 'ofertas') {
      return productos.filter((p) => {
        const b = borradores[p.id];
        return b
          ? b.variantes.some((v) => v.discountActive && normalizarPorcentajeDescuento(v.discountPercent) > 0)
          : productoTieneAlgunaOfertaEnStock(p);
      });
    }
    if (filtroInventario === 'critico') {
      return productos.filter(
        (p) =>
          p.stockCount <= 2 ||
          p.variants.some((v) => obtenerStockVariante(v, p.stockCount) <= 1)
      );
    }
    return productos;
  }, [productos, filtroInventario, borradores]);

  const actualizarPrecioBaseBorrador = (prod: ProductoCatalogo, valorPrecio: string) => {
    setBorradores((prev) => {
      const base = prev[prod.id] ?? crearBorradorDesdeProducto(prod);
      const precioValido =
        valorPrecio.trim() !== '' && Number.isFinite(Number(valorPrecio)) && Number(valorPrecio) >= 0;
      if (!precioValido) {
        return {
          ...prev,
          [prod.id]: { ...base, precio: valorPrecio },
        };
      }
      const nuevoPrecio = Math.round(Number(valorPrecio));
      const variantesPrevias = convertirBorradorAVariantes(base);
      const principalPrevia = obtenerVariantePrincipal(variantesPrevias);
      const recalc = recalcularPreciosVariantesExistentes(
        variantesPrevias,
        nuevoPrecio,
        principalPrevia?.priceCop
      );
      const variantesActualizadas = base.variantes.map((v, idx) => ({
        ...v,
        priceCop: String(recalc[idx]?.priceCop ?? nuevoPrecio),
      }));
      return {
        ...prev,
        [prod.id]: {
          ...base,
          precio: valorPrecio,
          variantes: variantesActualizadas,
        },
      };
    });
  };

  const actualizarCampoVariante = (
    prod: ProductoCatalogo,
    uid: string,
    cambios: Partial<BorradorVarianteAdmin>
  ) => {
    setBorradores((prev) => {
      const base = prev[prod.id] ?? crearBorradorDesdeProducto(prod);
      const siguientesVariantes = base.variantes.map((v) =>
        v.uid === uid ? { ...v, ...cambios } : v
      );
      let siguientePrecio = base.precio;
      if (cambios.priceCop !== undefined) {
        const idxPrincipal = siguientesVariantes.findIndex(
          (v) => v.size.trim().toUpperCase() === 'M'
        );
        const principal =
          (idxPrincipal >= 0 ? siguientesVariantes[idxPrincipal] : siguientesVariantes[0]) || null;
        if (principal && principal.uid === uid) {
          siguientePrecio = cambios.priceCop;
        }
      }
      return {
        ...prev,
        [prod.id]: {
          ...base,
          precio: siguientePrecio,
          variantes: siguientesVariantes,
        },
      };
    });
  };

  const actualizarStockColorVariante = (
    prod: ProductoCatalogo,
    uid: string,
    colorId: string,
    valor: string
  ) => {
    setBorradores((prev) => {
      const base = prev[prod.id] ?? crearBorradorDesdeProducto(prod);
      return {
        ...prev,
        [prod.id]: {
          ...base,
          variantes: base.variantes.map((v) =>
            v.uid === uid
              ? {
                ...v,
                stockByColor: {
                  ...v.stockByColor,
                  [colorId]: valor,
                },
              }
              : v
          ),
        },
      };
    });
  };

  const agregarVarianteBorrador = (prod: ProductoCatalogo) => {
    setBorradores((prev) => {
      const base = prev[prod.id] ?? crearBorradorDesdeProducto(prod);
      if (base.variantes.length >= 12) {
        notificar(`"${prod.name}" alcanzó el máximo de 12 tamaños.`);
        return prev;
      }
      const ultima = base.variantes[base.variantes.length - 1];
      const num = base.variantes.length + 1;
      const coloresActuales = derivarColoresDesdeVariantes(
        convertirBorradorAVariantes(base),
        prod.defaultColorHex
      );
      const colorInicialId = obtenerAcabadoInicial(coloresActuales, prod.defaultColorHex).id;
      const nueva: BorradorVarianteAdmin = {
        uid: crearUidVarianteAdmin(),
        size: `Medida ${num}`,
        label: `Medida ${num}`,
        dimensions: ultima?.dimensions || MULTIPLICADORES_ESCALA.M.dimensions,
        weightKg: ultima?.weightKg || '8.2',
        priceCop: ultima?.priceCop || base.precio || '45000',
        stockByColor: crearMapaStockVarianteAdmin(2, [colorInicialId], colorInicialId),
        discountActive: false,
        discountPercent: base.porcentajeDescuento || '15',
      };
      return {
        ...prev,
        [prod.id]: {
          ...base,
          variantes: [...base.variantes, nueva],
        },
      };
    });
    setTamanosAbiertos((prev) => ({ ...prev, [prod.id]: true }));
  };

  const eliminarVarianteBorrador = (prod: ProductoCatalogo, uid: string) => {
    setBorradores((prev) => {
      const base = prev[prod.id] ?? crearBorradorDesdeProducto(prod);
      if (base.variantes.length <= 1) {
        notificar(`"${prod.name}" debe conservar al menos 1 tamaño.`);
        return prev;
      }
      const restantes = base.variantes.filter((v) => v.uid !== uid);
      const principal =
        restantes.find((v) => v.size.trim().toUpperCase() === 'M') || restantes[0];
      return {
        ...prev,
        [prod.id]: {
          ...base,
          precio: principal ? principal.priceCop : base.precio,
          variantes: restantes,
        },
      };
    });
  };

  const alternarPromoTodasVariantes = (prod: ProductoCatalogo) => {
    setBorradores((prev) => {
      const base = prev[prod.id] ?? crearBorradorDesdeProducto(prod);
      const algunaActiva = base.variantes.some((v) => v.discountActive);
      const activar = !algunaActiva;
      const pctStr =
        normalizarPorcentajeDescuento(base.porcentajeDescuento) > 0
          ? base.porcentajeDescuento
          : '15';
      return {
        ...prev,
        [prod.id]: {
          ...base,
          porcentajeDescuento: pctStr,
          variantes: base.variantes.map((v) => ({
            ...v,
            discountActive: activar,
            discountPercent: activar
              ? normalizarPorcentajeDescuento(v.discountPercent) > 0
                ? v.discountPercent
                : pctStr
              : v.discountPercent,
          })),
        },
      };
    });
  };

  const actualizarPorcentajeGlobalBorrador = (prod: ProductoCatalogo, valorPct: string) => {
    setBorradores((prev) => {
      const base = prev[prod.id] ?? crearBorradorDesdeProducto(prod);
      return {
        ...prev,
        [prod.id]: {
          ...base,
          porcentajeDescuento: valorPct,
          variantes: base.variantes.map((v) =>
            v.discountActive ? { ...v, discountPercent: valorPct } : v
          ),
        },
      };
    });
  };

  const guardarCambiosMatera = async (prod: ProductoCatalogo) => {
    if (!token) return;
    const borrador = borradores[prod.id] ?? crearBorradorDesdeProducto(prod);

    if (borrador.variantes.length === 0) {
      notificar(`"${prod.name}" debe tener al menos 1 tamaño.`);
      return;
    }

    const nombresVistos = new Set<string>();
    for (const v of borrador.variantes) {
      const sizeLimpio = limpiarNombreTalla(v.size);
      if (!sizeLimpio) {
        notificar(`Todos los tamaños de "${prod.name}" deben tener nombre.`);
        return;
      }
      const clave = sizeLimpio.toLowerCase();
      if (nombresVistos.has(clave)) {
        notificar(`El tamaño "${sizeLimpio}" está repetido en "${prod.name}".`);
        return;
      }
      nombresVistos.add(clave);

      const precioVar = Number(v.priceCop);
      if (!Number.isFinite(precioVar) || precioVar < 0) {
        notificar(`Ingresa un precio válido (0 o mayor) para "${sizeLimpio}" en "${prod.name}".`);
        return;
      }
      for (const c of ACABADOS_COLORES) {
        const stockColor = Number(v.stockByColor[c.id] ?? '0');
        if (!Number.isFinite(stockColor) || stockColor < 0) {
          notificar(`Ingresa un stock válido (0 o mayor) para "${sizeLimpio}" en "${prod.name}".`);
          return;
        }
      }
      if (v.discountActive) {
        const pctVar = normalizarPorcentajeDescuento(v.discountPercent);
        if (pctVar < 1 || pctVar > 90) {
          notificar(`Para activar descuento en "${sizeLimpio}" de "${prod.name}" indica entre 1% y 90%.`);
          return;
        }
      }
    }

    const variantesActualizadas = convertirBorradorAVariantes(borrador);
    const varPrincipal = obtenerVariantePrincipal(variantesActualizadas);
    const precioNum = varPrincipal ? varPrincipal.priceCop : Math.round(Number(borrador.precio));
    if (!Number.isFinite(precioNum) || precioNum < 0) {
      notificar(`Ingresa un precio válido para "${prod.name}".`);
      return;
    }

    const stockTotal = variantesActualizadas.reduce((acc, v) => acc + (v.stock ?? 0), 0);
    const coloresDerivados = derivarColoresDesdeVariantes(
      variantesActualizadas,
      prod.defaultColorHex
    );
    const resumenDesc = resumirDescuentoProducto(variantesActualizadas);

    setGuardandoMateraId(prod.id);
    try {
      const actualizada = await actualizarMatera(token, prod.id, {
        precio: precioNum,
        stock: stockTotal,
        variantes: variantesActualizadas,
        ...(varPrincipal ? { dimensiones: varPrincipal.dimensions, pesoKg: varPrincipal.weightKg } : {}),
        coloresDisponibles: coloresDerivados,
        color: obtenerAcabadoInicial(coloresDerivados, prod.defaultColorHex).hex,
        descuentoActivo: resumenDesc.discountActive,
        porcentajeDescuento: resumenDesc.discountPercent,
      });

      alActualizarMatera(actualizada);
      const nuevosColores = obtenerAcabadosDisponibles(
        actualizada.coloresDisponibles,
        actualizada.color
      ).map((c) => c.id);
      const colorInicialId = obtenerAcabadoPorHex(actualizada.color).id;
      const nuevasVariantesBorrador = mapearVariantesABorrador(
        actualizada.variantes || [],
        actualizada.precio,
        Math.max(0, Number(actualizada.stock ?? 0)),
        nuevosColores,
        colorInicialId,
        actualizada.descuentoActivo,
        actualizada.porcentajeDescuento
      );
      setBorradores((prev) => ({
        ...prev,
        [prod.id]: {
          precio: String(actualizada.precio),
          variantes: nuevasVariantesBorrador,
          porcentajeDescuento: String(
            actualizada.porcentajeDescuento && actualizada.porcentajeDescuento > 0
              ? actualizada.porcentajeDescuento
              : 15
          ),
        },
      }));

      const descResumen =
        actualizada.descuentoActivo && actualizada.porcentajeDescuento
          ? ` · -${actualizada.porcentajeDescuento}% OFF`
          : '';
      notificar(
        `"${actualizada.nombre}" guardada: $${formatearPrecioCop(actualizada.precio)} COP · Stock ${actualizada.stock ?? 0}${descResumen}`
      );
    } catch (err: unknown) {
      const msg = obtenerMensajeError(err, `Error al actualizar "${prod.name}".`);
      notificar(msg);
      if (msg.toLowerCase().includes('expirada') || msg.toLowerCase().includes('token')) {
        alCerrarSesion();
      }
    } finally {
      setGuardandoMateraId(null);
    }
  };

  const manejarLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin(null);
    setIngresando(true);
    const usuarioLimpio = usuario.trim();

    try {
      const sesion = await iniciarSesionAdmin(usuarioLimpio, clave);
      setClave('');
      alIniciarSesion(sesion.token, sesion.role);
      if (sesion.role === 'ADMIN') {
        cargarEstadoWompi();
        notificar('Modo Admin activado directamente en el catálogo');
      }
    } catch (err: unknown) {
      setErrorLogin(obtenerMensajeError(err, 'Usuario o contraseña incorrectos.'));
    } finally {
      setIngresando(false);
    }
  };

  const manejarCambioEstadoPedido = async (idPedido: string, nuevoEstado: EstadoPedido) => {
    if (!token) return;
    setActualizandoPedidoId(idPedido);
    try {
      const actualizado = await actualizarEstadoPedido(token, idPedido, nuevoEstado);
      setPedidosAdmin((prev) => prev.map((p) => (p.id === actualizado.id ? actualizado : p)));
      if (nuevoEstado === 'CANCELLED' || nuevoEstado === 'REFUNDED') {
        await alRecargarCatalogo();
      }
      notificar(
        `Pedido ${actualizado.orderNumber} actualizado a ${ETIQUETAS_ESTADO_PEDIDO[nuevoEstado].etiqueta}${nuevoEstado === 'CANCELLED' || nuevoEstado === 'REFUNDED' ? ' (stock revisado)' : ''
        }`
      );
    } catch (err: unknown) {
      notificar(obtenerMensajeError(err, 'Error al actualizar estado del pedido.'));
    } finally {
      setActualizandoPedidoId(null);
    }
  };

  return (
    <dialog
      ref={dialogoRef}
      onClose={alCerrar}
      className={`w-full ${token ? 'max-w-4xl' : 'max-w-2xl'
        } bg-[#FDFCFA] text-[#191B1B] border border-[#111313] p-6 shadow-2xl m-auto`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-[#EAE5DC] mb-4 gap-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8C7A5E] block">
            {token ? 'Consola Administrativa CRUDA' : 'Autenticación'}
          </span>
          <h3 className="font-serif text-2xl text-[#111313]">
            {token
              ? pestanaActiva === 'inventario'
                ? 'Precios, Stock Real & Promociones'
                : 'Gestión de Pedidos CRUDA'
              : 'Acceso a Modo Administrador'}
          </h3>
        </div>
        <button type="button" onClick={alCerrar} className="p-1 hover:text-[#B6A17E]" aria-label="Cerrar panel admin">
          <X className="w-5 h-5" />
        </button>
      </div>

      {!token ? (
        <form onSubmit={manejarLogin} className="space-y-4 max-w-sm mx-auto py-4">
          <p className="font-mono text-[11px] text-[#5C5C57]">
            Ingresa con <span className="font-semibold text-[#111313]">admin</span> para gestionar precios, inventario, descuentos y pedidos, o con <span className="font-semibold text-[#111313]">back</span> para abrir el Mapa Vivo del Sistema.
          </p>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">Usuario Administrador</label>
            <input
              type="text"
              required
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              placeholder="admin"
              autoComplete="username"
              className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2.5 text-xs font-mono outline-none focus:border-[#111313]"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#8C8C87] mb-1">
              Contraseña de Administrador
            </label>
            <input
              type="password"
              required
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              placeholder="••••"
              autoComplete="current-password"
              className="w-full bg-[#FAF8F5] border border-[#EAE5DC] p-2.5 text-xs font-mono outline-none focus:border-[#111313]"
            />
          </div>
          {errorLogin && <p className="text-xs font-mono text-red-600">{errorLogin}</p>}
          <button
            type="submit"
            disabled={ingresando}
            className="w-full py-2.5 bg-[#111313] hover:bg-[#2B2D2D] disabled:opacity-50 text-[#FDFCFA] font-mono text-xs uppercase font-bold transition-colors"
          >
            {ingresando ? 'Ingresando...' : 'Activar Modo Admin'}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DC] pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPestanaActiva('inventario')}
                className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider border inline-flex items-center gap-1.5 transition-colors ${pestanaActiva === 'inventario'
                    ? 'bg-[#111313] text-[#FDFCFA] border-[#111313] font-bold'
                    : 'bg-[#FAF8F5] text-[#5C5C57] border-[#EAE5DC] hover:border-[#111313]'
                  }`}
              >
                <Tag className="w-3.5 h-3.5 text-[#D95D24]" />
                <span>Precios, Stock y Ofertas ({productos.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setPestanaActiva('pedidos')}
                className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider border inline-flex items-center gap-1.5 transition-colors ${pestanaActiva === 'pedidos'
                    ? 'bg-[#111313] text-[#FDFCFA] border-[#111313] font-bold'
                    : 'bg-[#FAF8F5] text-[#5C5C57] border-[#EAE5DC] hover:border-[#111313]'
                  }`}
              >
                <Package className="w-3.5 h-3.5 text-[#B6A17E]" />
                <span>Pedidos ({pedidosAdmin.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  alCerrar();
                  navegarA('/oficina-ia');
                }}
                className="px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider border bg-[#111313] hover:bg-[#2B2D2D] text-[#FDFCFA] border-[#111313] inline-flex items-center gap-1.5 transition-colors"
              >
                <Building2 className="w-3.5 h-3.5 text-[#D2BC9B]" />
                <span>Oficina IA</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setEstadoWompi(null);
                alCerrarSesion();
                alCerrar();
              }}
              className="font-mono text-[10px] uppercase text-[#8C8C87] hover:text-red-700"
            >
              Cerrar sesión
            </button>
          </div>

          {pestanaActiva === 'inventario' ? (
            <div className="space-y-4">
              {/* Indicadores logísticos */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 border border-[#EAE5DC] bg-[#FAF8F5]">
                  <span className="block font-mono text-[9px] uppercase text-[#8C8C87]">Referencias</span>
                  <strong className="font-serif text-xl text-[#111313]">{resumenInventario.totalReferencias}</strong>
                </div>
                <div className="p-2.5 border border-[#EAE5DC] bg-[#FAF8F5]">
                  <span className="block font-mono text-[9px] uppercase text-[#8C8C87]">Unidades en Stock</span>
                  <strong className="font-serif text-xl text-emerald-700">{resumenInventario.unidadesTotales}</strong>
                </div>
                <div className="p-2.5 border border-[#EAE5DC] bg-[#FAF8F5]">
                  <span className="block font-mono text-[9px] uppercase text-[#8C8C87] flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    <span>Stock Crítico</span>
                  </span>
                  <strong className="font-serif text-xl text-amber-700">
                    {resumenInventario.stockBajo} bajas · {resumenInventario.agotadas} agot.
                  </strong>
                </div>
                <div className="p-2.5 border border-[#D95D24]/30 bg-[#D95D24]/5">
                  <span className="block font-mono text-[9px] uppercase text-[#B54210]">Ofertas Activas</span>
                  <strong className="font-serif text-xl text-[#D95D24]">{resumenInventario.enOferta}</strong>
                </div>
              </div>

              {/* Filtros */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase">
                  {[
                    { id: 'todas', label: 'Todas' },
                    { id: 'ofertas', label: 'En promoción' },
                    { id: 'critico', label: 'Stock bajo / Agotadas' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFiltroInventario(f.id as 'todas' | 'ofertas' | 'critico')}
                      className={`px-2.5 py-1 border transition-colors ${filtroInventario === f.id
                          ? 'bg-[#B6A17E] text-[#111313] border-[#B6A17E] font-bold'
                          : 'bg-[#FAF8F5] text-[#5C5C57] border-[#EAE5DC] hover:border-[#111313]'
                        }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => alRecargarCatalogo()}
                  className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#5C5C57] hover:text-[#111313]"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Sincronizar</span>
                </button>
              </div>

              {/* Lista de materas editables */}
              <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                {productosFiltrados.length === 0 ? (
                  <p className="font-mono text-xs text-[#8C8C87] text-center py-8">
                    No hay referencias en este filtro.
                  </p>
                ) : (
                  productosFiltrados.map((prod) => {
                    const b = borradores[prod.id] ?? crearBorradorDesdeProducto(prod);
                    const precioNum = Math.max(0, Math.round(Number(b.precio) || 0));
                    const stockNum = calcularStockBorrador(b);
                    const variantesBorradorConv = convertirBorradorAVariantes(b);
                    const coloresActivosBorrador = derivarColoresDesdeVariantes(
                      variantesBorradorConv,
                      prod.defaultColorHex
                    );
                    const pctNum = normalizarPorcentajeDescuento(b.porcentajeDescuento);
                    const varPrincipalB =
                      obtenerVariantePrincipal(variantesBorradorConv) || variantesBorradorConv[0];
                    const descPrincipalB = obtenerDescuentoVariante(varPrincipalB);
                    const promoPrincipalActiva = descPrincipalB.activo;
                    const precioFinalPrincipal = calcularPrecioConDescuento(
                      precioNum,
                      promoPrincipalActiva,
                      descPrincipalB.porcentaje
                    );
                    const cantidadEnPromo = b.variantes.filter(
                      (v) => v.discountActive && normalizarPorcentajeDescuento(v.discountPercent) > 0
                    ).length;
                    const todasEnPromo =
                      b.variantes.length > 0 && cantidadEnPromo === b.variantes.length;
                    const promoParcial = cantidadEnPromo > 0 && !todasEnPromo;

                    const cambioEnVariantes =
                      b.variantes.length !== prod.variants.length ||
                      b.variantes.some((vb, idx) => {
                        const vp = prod.variants[idx];
                        if (!vp) return true;
                        const sizeLim = limpiarNombreTalla(vb.size);
                        const pesoNum = Math.max(0.1, Math.round((parseFloat(vb.weightKg) || 8.2) * 10) / 10);
                        const precioVar = Math.max(0, Math.round(Number(vb.priceCop) || 0));
                        const descActualVar = obtenerDescuentoVariante(
                          vp,
                          prod.discountActive,
                          prod.discountPercent
                        );
                        const pctVarB = normalizarPorcentajeDescuento(vb.discountPercent);
                        const descBAct = vb.discountActive && pctVarB > 0;
                        const cambioDescVar =
                          descBAct !== descActualVar.activo ||
                          (descBAct && pctVarB !== descActualVar.porcentaje);
                        const cambioEnColorDeTalla = ACABADOS_COLORES.some(
                          (c) =>
                            Math.max(0, Math.floor(Number(vb.stockByColor[c.id]) || 0)) !==
                            obtenerStockPorColor(vp, c.id, prod.stockCount)
                        );
                        return (
                          sizeLim !== vp.size ||
                          vb.dimensions.trim() !== vp.dimensions.trim() ||
                          pesoNum !== vp.weightKg ||
                          precioVar !== vp.priceCop ||
                          cambioDescVar ||
                          cambioEnColorDeTalla
                        );
                      });
                    const hayCambios =
                      precioNum !== prod.basePriceCop ||
                      stockNum !== Math.max(0, prod.stockCount) ||
                      cambioEnVariantes;

                    const tamanosDesplegados = Boolean(tamanosAbiertos[prod.id]);
                    const guardando = guardandoMateraId === prod.id;

                    return (
                      <div
                        key={prod.id}
                        className={`p-3.5 border transition-colors ${hayCambios
                            ? 'border-[#D95D24] bg-[#FFFDF9]'
                            : 'border-[#EAE5DC] bg-[#FAF8F5]'
                          }`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          {/* Info producto */}
                          <div className="flex items-center gap-3 min-w-0 lg:w-64 shrink-0">
                            <div className="w-12 h-12 shrink-0 border border-[#EAE5DC] bg-[#161818] overflow-hidden flex items-center justify-center">
                              {prod.imageUrl ? (
                                <img src={prod.imageUrl} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <Box className="w-5 h-5 text-[#B6A17E]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-[9px] uppercase text-[#8C7A5E] font-bold">
                                  {prod.reference}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 font-mono text-[9px] uppercase border ${stockNum === 0
                                      ? 'border-red-300 bg-red-50 text-red-700'
                                      : stockNum <= 2
                                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                                        : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    }`}
                                >
                                  {stockNum === 0 ? 'Agotado' : `${stockNum} uds`}
                                </span>
                              </div>
                              <h4 className="font-serif text-base text-[#111313] truncate">{prod.name}</h4>
                              <span className="font-mono text-[10px] text-[#8C8C87] block truncate">
                                {prod.collection}
                              </span>
                            </div>
                          </div>

                          {/* Controles de Stock por Tamaño × Color, Precio y Descuento */}
                          <div className="flex flex-wrap items-end gap-3 flex-1">
                            <div>
                              <label className="block font-mono text-[9px] uppercase text-[#8C8C87] mb-1">
                                Stock por Tamaño y Color
                              </label>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {b.variantes.map((v) => {
                                  const totalTalla = calcularStockVarianteBorrador(v);
                                  const etiquetaCorta =
                                    (v.size || '').trim().toUpperCase() === 'UNICA'
                                      ? 'Única'
                                      : v.size.trim() || '—';
                                  const acabadosActivos = ACABADOS_COLORES.filter((c) =>
                                    coloresActivosBorrador.includes(c.id)
                                  );
                                  return (
                                    <div
                                      key={v.uid}
                                      className={`flex flex-wrap items-center gap-1 p-1 border bg-white text-[#111313] ${totalTalla === 0 ? 'border-red-400' : 'border-[#D8D3C8]'
                                        }`}
                                    >
                                      <span
                                        className={`px-1.5 py-0.5 font-mono text-[10px] font-bold max-w-[90px] truncate ${totalTalla === 0
                                            ? 'bg-red-50 text-red-700'
                                            : 'bg-[#FAF8F5] text-[#111313]'
                                          }`}
                                        title={`${v.size} (${totalTalla} uds)`}
                                      >
                                        {etiquetaCorta}
                                      </span>
                                      {acabadosActivos.map((c) => {
                                        const stStr = v.stockByColor[c.id] ?? '0';
                                        const stNum = Math.max(0, Math.floor(Number(stStr) || 0));
                                        return (
                                          <div
                                            key={c.id}
                                            className={`inline-flex items-center border ${stNum === 0
                                                ? 'border-red-300 bg-red-50/50'
                                                : 'border-[#EAE5DC] bg-[#FAF8F5]'
                                              }`}
                                            title={`${etiquetaCorta} · ${c.name}`}
                                          >
                                            <span
                                              className="w-3 h-3 rounded-full mx-1 border border-black/20 shrink-0"
                                              style={{ backgroundColor: c.hex }}
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                actualizarStockColorVariante(
                                                  prod,
                                                  v.uid,
                                                  c.id,
                                                  String(Math.max(0, stNum - 1))
                                                )
                                              }
                                              className="px-1 py-0.5 text-[#111313] hover:bg-[#EAE5DC]"
                                              aria-label={`Restar stock ${etiquetaCorta} ${c.name} de ${prod.name}`}
                                            >
                                              <Minus className="w-2.5 h-2.5" />
                                            </button>
                                            <input
                                              type="number"
                                              min="0"
                                              step="1"
                                              value={stStr}
                                              onChange={(e) =>
                                                actualizarStockColorVariante(
                                                  prod,
                                                  v.uid,
                                                  c.id,
                                                  e.target.value
                                                )
                                              }
                                              className="w-8 bg-white text-[#111313] font-semibold text-center py-0.5 font-mono text-[11px] outline-none [color-scheme:light]"
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                actualizarStockColorVariante(
                                                  prod,
                                                  v.uid,
                                                  c.id,
                                                  String(stNum + 1)
                                                )
                                              }
                                              className="px-1 py-0.5 text-[#111313] hover:bg-[#EAE5DC]"
                                              aria-label={`Sumar stock ${etiquetaCorta} ${c.name} de ${prod.name}`}
                                            >
                                              <Plus className="w-2.5 h-2.5" />
                                            </button>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            <div>
                              <label className="block font-mono text-[9px] uppercase text-[#8C8C87] mb-1">
                                {b.variantes.length <= 1
                                  ? 'Precio (COP)'
                                  : `Precio Base ${(b.variantes.find((v) => v.size.trim().toUpperCase() === 'M') || b.variantes[0])?.size || 'M'} (COP)`}
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="1000"
                                value={b.precio}
                                onChange={(e) => actualizarPrecioBaseBorrador(prod, e.target.value)}
                                className="w-28 bg-white text-[#111313] border border-[#D8D3C8] focus:border-[#111313] px-2.5 py-1.5 font-mono text-xs outline-none [color-scheme:light]"
                              />
                            </div>

                            <div>
                              <label className="block font-mono text-[9px] uppercase text-[#8C8C87] mb-1">
                                ¿Descuento?
                              </label>
                              <button
                                type="button"
                                onClick={() => alternarPromoTodasVariantes(prod)}
                                className={`px-3 py-1.5 font-mono text-[10px] uppercase border transition-colors ${todasEnPromo
                                    ? 'bg-[#D95D24] border-[#D95D24] text-white font-bold'
                                    : promoParcial
                                      ? 'bg-[#D95D24]/20 border-[#D95D24] text-[#B54210] font-bold'
                                      : 'bg-white border-[#D8D3C8] text-[#5C5C57] hover:border-[#111313]'
                                  }`}
                              >
                                {todasEnPromo
                                  ? 'Sí · Todos'
                                  : promoParcial
                                    ? `Parcial (${cantidadEnPromo}/${b.variantes.length})`
                                    : 'No'}
                              </button>
                            </div>

                            {cantidadEnPromo > 0 && (
                              <div>
                                <label className="block font-mono text-[9px] uppercase text-[#8C8C87] mb-1">
                                  % Desc (1–90)
                                </label>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    min="1"
                                    max="90"
                                    step="1"
                                    value={b.porcentajeDescuento}
                                    onChange={(e) =>
                                      actualizarPorcentajeGlobalBorrador(prod, e.target.value)
                                    }
                                    className="w-14 bg-white border border-[#D95D24]/60 px-2 py-1.5 font-mono text-xs font-bold text-[#B54210] outline-none [color-scheme:light]"
                                  />
                                  <div className="hidden sm:flex items-center gap-0.5">
                                    {DESCUENTOS_RAPIDOS.map((q) => (
                                      <button
                                        key={q}
                                        type="button"
                                        onClick={() =>
                                          actualizarPorcentajeGlobalBorrador(prod, String(q))
                                        }
                                        className={`px-1.5 py-1 font-mono text-[9px] border ${pctNum === q
                                            ? 'bg-[#111313] text-white border-[#111313]'
                                            : 'bg-white text-[#5C5C57] border-[#EAE5DC] hover:border-[#111313]'
                                          }`}
                                      >
                                        {q}%
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}

                            <div>
                              <label className="block font-mono text-[9px] uppercase text-[#8C8C87] mb-1">
                                Promo por tamaño
                              </label>
                              <div className="flex flex-wrap items-center gap-1">
                                {b.variantes.map((v) => {
                                  const etiquetaCorta =
                                    (v.size || '').trim().toUpperCase() === 'UNICA'
                                      ? 'Única'
                                      : v.size.trim() || '—';
                                  const pctVar = normalizarPorcentajeDescuento(v.discountPercent);
                                  const promoVarActiva = v.discountActive && pctVar > 0;
                                  return (
                                    <button
                                      key={v.uid}
                                      type="button"
                                      onClick={() =>
                                        actualizarCampoVariante(prod, v.uid, {
                                          discountActive: !v.discountActive,
                                          discountPercent:
                                            !v.discountActive && pctVar <= 0
                                              ? pctNum > 0
                                                ? String(pctNum)
                                                : '15'
                                              : v.discountPercent,
                                        })
                                      }
                                      title={
                                        promoVarActiva
                                          ? `Quitar promoción de ${etiquetaCorta}`
                                          : `Activar promoción en ${etiquetaCorta}`
                                      }
                                      className={`px-2 py-1 font-mono text-[10px] uppercase border transition-colors ${promoVarActiva
                                          ? 'bg-[#D95D24] border-[#D95D24] text-white font-bold'
                                          : 'bg-white border-[#D8D3C8] text-[#5C5C57] hover:border-[#111313]'
                                        }`}
                                    >
                                      {etiquetaCorta}
                                      {promoVarActiva ? ` -${pctVar}%` : ''}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="ml-auto flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setTamanosAbiertos((prev) => ({
                                    ...prev,
                                    [prod.id]: !tamanosDesplegados,
                                  }))
                                }
                                className={`px-2.5 py-2 font-mono text-[10px] uppercase border inline-flex items-center gap-1 transition-colors ${tamanosDesplegados
                                    ? 'bg-[#111313] text-[#FDFCFA] border-[#111313]'
                                    : 'bg-white hover:border-[#111313] text-[#191B1B] border-[#D8D3C8]'
                                  }`}
                              >
                                <Ruler className="w-3 h-3" />
                                <span>Tamaños ({b.variantes.length})</span>
                                {tamanosDesplegados ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={guardando}
                                onClick={() => guardarCambiosMatera(prod)}
                                className={`px-3.5 py-2 font-mono text-[10px] uppercase font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-50 ${hayCambios
                                    ? 'bg-[#111313] hover:bg-[#D95D24] text-[#FDFCFA]'
                                    : 'bg-[#EAE5DC] hover:bg-[#111313] text-[#191B1B] hover:text-[#FDFCFA]'
                                  }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{guardando ? 'Guardando...' : 'Guardar'}</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Editor desplegable de tamaños personalizados */}
                        {tamanosDesplegados && (
                          <div className="mt-3 p-3 bg-white border border-[#D8D3C8] space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#111313]">
                                Editar, crear o eliminar tamaños ({b.variantes.length}/12)
                              </span>
                              <button
                                type="button"
                                onClick={() => agregarVarianteBorrador(prod)}
                                disabled={b.variantes.length >= 12}
                                className="px-2.5 py-1 bg-[#111313] hover:bg-[#D95D24] text-[#FDFCFA] font-mono text-[10px] uppercase font-bold inline-flex items-center gap-1 disabled:opacity-40 transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Agregar tamaño</span>
                              </button>
                            </div>

                            <div className="space-y-2">
                              {b.variantes.map((v, idx) => {
                                const pctVar = normalizarPorcentajeDescuento(v.discountPercent);
                                const promoVarOk = v.discountActive && pctVar > 0;
                                return (
                                  <div
                                    key={v.uid}
                                    className="p-2 bg-[#FAF8F5] border border-[#EAE5DC] space-y-2"
                                  >
                                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                                      <div>
                                        <label className="block font-mono text-[8px] uppercase text-[#5C5C57] mb-0.5">
                                          Nombre tamaño #{idx + 1}
                                        </label>
                                        <input
                                          type="text"
                                          maxLength={28}
                                          value={v.size}
                                          onChange={(e) =>
                                            actualizarCampoVariante(prod, v.uid, { size: e.target.value })
                                          }
                                          placeholder="Ej: Mini, 15cm, M, XL"
                                          className="w-full bg-white text-[#111313] border border-[#D8D3C8] focus:border-[#111313] px-2 py-1 font-mono text-[11px] font-bold outline-none"
                                        />
                                      </div>
                                      <div className="sm:col-span-2">
                                        <label className="block font-mono text-[8px] uppercase text-[#5C5C57] mb-0.5">
                                          Medidas
                                        </label>
                                        <input
                                          type="text"
                                          value={v.dimensions}
                                          onChange={(e) =>
                                            actualizarCampoVariante(prod, v.uid, { dimensions: e.target.value })
                                          }
                                          placeholder="Ø 26 × H 30 cm"
                                          className="w-full bg-white text-[#111313] border border-[#D8D3C8] focus:border-[#111313] px-2 py-1 font-mono text-[11px] outline-none"
                                        />
                                      </div>
                                      <div>
                                        <label className="block font-mono text-[8px] uppercase text-[#5C5C57] mb-0.5">
                                          Precio COP
                                        </label>
                                        <input
                                          type="number"
                                          min="0"
                                          step="1000"
                                          value={v.priceCop}
                                          onChange={(e) =>
                                            actualizarCampoVariante(prod, v.uid, { priceCop: e.target.value })
                                          }
                                          className="w-full bg-white text-[#111313] border border-[#D8D3C8] focus:border-[#111313] px-2 py-1 font-mono text-[11px] outline-none [color-scheme:light]"
                                        />
                                      </div>
                                      <div>
                                        <label className="block font-mono text-[8px] uppercase text-[#5C5C57] mb-0.5">
                                          Peso (kg)
                                        </label>
                                        <input
                                          type="number"
                                          min="0.1"
                                          step="0.1"
                                          value={v.weightKg}
                                          onChange={(e) =>
                                            actualizarCampoVariante(prod, v.uid, { weightKg: e.target.value })
                                          }
                                          className="w-full bg-white text-[#111313] border border-[#D8D3C8] focus:border-[#111313] px-2 py-1 font-mono text-[11px] outline-none [color-scheme:light]"
                                        />
                                      </div>
                                      <div className="flex items-end justify-between gap-1.5">
                                        <span className="font-mono text-[10px] font-bold text-[#111313]">
                                          Total: {calcularStockVarianteBorrador(v)} uds
                                        </span>
                                        {b.variantes.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() => eliminarVarianteBorrador(prod, v.uid)}
                                            title={`Eliminar tamaño ${v.size}`}
                                            aria-label={`Eliminar tamaño ${v.size}`}
                                            className="p-1.5 border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white transition-colors"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#EAE5DC]">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-mono text-[9px] uppercase text-[#5C5C57]">
                                          Stock por color:
                                        </span>
                                        {ACABADOS_COLORES.map((c) => {
                                          const valStr = v.stockByColor[c.id] ?? '0';
                                          const valNum = Math.max(0, Math.floor(Number(valStr) || 0));
                                          return (
                                            <div
                                              key={c.id}
                                              className={`inline-flex items-center gap-1 bg-white border px-1.5 py-0.5 ${valNum > 0 ? 'border-[#8C7A5E]' : 'border-[#EAE5DC] opacity-75'
                                                }`}
                                            >
                                              <span
                                                className="w-2.5 h-2.5 rounded-full border border-black/20"
                                                style={{ backgroundColor: c.hex }}
                                              />
                                              <span className="font-mono text-[9px] text-[#111313]">
                                                {c.name.split(' ')[0]}
                                              </span>
                                              <input
                                                type="number"
                                                min="0"
                                                step="1"
                                                value={valStr}
                                                onChange={(e) =>
                                                  actualizarStockColorVariante(
                                                    prod,
                                                    v.uid,
                                                    c.id,
                                                    e.target.value
                                                  )
                                                }
                                                className="w-10 bg-[#FAF8F5] text-[#111313] border border-[#EAE5DC] text-center py-0.5 font-mono text-[10px] font-bold outline-none [color-scheme:light]"
                                              />
                                            </div>
                                          );
                                        })}
                                      </div>

                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            actualizarCampoVariante(prod, v.uid, {
                                              discountActive: !v.discountActive,
                                              discountPercent:
                                                !v.discountActive && pctVar <= 0
                                                  ? pctNum > 0
                                                    ? String(pctNum)
                                                    : '15'
                                                  : v.discountPercent,
                                            })
                                          }
                                          className={`px-2 py-0.5 font-mono text-[9px] uppercase border transition-colors ${promoVarOk
                                              ? 'bg-[#D95D24] border-[#D95D24] text-white font-bold'
                                              : 'bg-white border-[#D8D3C8] text-[#5C5C57] hover:border-[#111313]'
                                            }`}
                                        >
                                          {promoVarOk ? 'En promo' : 'Sin promo'}
                                        </button>
                                        {v.discountActive && (
                                          <div className="inline-flex items-center gap-0.5">
                                            <input
                                              type="number"
                                              min="1"
                                              max="90"
                                              step="1"
                                              value={v.discountPercent}
                                              onChange={(e) =>
                                                actualizarCampoVariante(prod, v.uid, {
                                                  discountPercent: e.target.value,
                                                })
                                              }
                                              className="w-11 bg-white text-[#B54210] border border-[#D95D24]/60 text-center py-0.5 font-mono text-[10px] font-bold outline-none [color-scheme:light]"
                                            />
                                            <span className="font-mono text-[9px] text-[#5C5C57]">%</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Vista previa en vivo */}
                        <div className="mt-2.5 pt-2 border-t border-[#EAE5DC] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[#8C8C87]">Vista cliente:</span>
                            {promoPrincipalActiva ? (
                              <>
                                <span className="line-through decoration-[#D95D24] text-[#8C8C87]">
                                  ${formatearPrecioCop(precioNum)}
                                </span>
                                <span className="font-bold text-[#111313]">
                                  ${formatearPrecioCop(precioFinalPrincipal)} COP
                                </span>
                                <span className="px-1.5 py-0.5 bg-[#D95D24] text-white text-[9px] font-bold">
                                  -{descPrincipalB.porcentaje}% OFF
                                </span>
                              </>
                            ) : (
                              <span className="font-semibold text-[#111313]">
                                ${formatearPrecioCop(precioNum)} COP{cantidadEnPromo > 0 ? ' (promo en otros tamaños)' : ' (precio regular)'}
                              </span>
                            )}
                          </div>

                          <span className="text-[#8C8C87]">
                            {variantesBorradorConv
                              .map((v) => {
                                const etiqueta =
                                  v.size === 'UNICA'
                                    ? `Medida única (${v.dimensions})`
                                    : `${formatearEtiquetaTalla(v.size)} (${v.dimensions})`;
                                const descVar = obtenerDescuentoVariante(v);
                                const precioVar = calcularPrecioConDescuento(
                                  v.priceCop,
                                  descVar.activo,
                                  descVar.porcentaje
                                );
                                return `${etiqueta}: $${formatearPrecioCop(precioVar)}${descVar.activo ? ` (-${descVar.porcentaje}%)` : ''}`;
                              })
                              .join(' · ')}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-[#5C5C57]">
                  Pedidos registrados: <strong className="text-[#111313]">{pedidosAdmin.length}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => cargarPedidos(token)}
                  disabled={cargandoPedidos}
                  className="inline-flex items-center gap-1 text-[10px] uppercase text-[#111313] hover:text-[#8C7A5E]"
                >
                  <RefreshCw className={`w-3 h-3 ${cargandoPedidos ? 'animate-spin' : ''}`} />
                  <span>Actualizar</span>
                </button>
              </div>

              {estadoWompi && (
                <div className="px-3 py-2 border border-[#EAE5DC] bg-[#FAF8F5] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="flex items-center gap-1.5 text-[#191B1B]">
                    <span
                      className={`w-2 h-2 rounded-full ${!estadoWompi.configured
                          ? 'bg-red-500'
                          : estadoWompi.sandbox
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                    />
                    <span>
                      Wompi:{' '}
                      <strong>
                        {!estadoWompi.configured
                          ? 'No configurada'
                          : estadoWompi.sandbox
                            ? 'Sandbox (Pruebas)'
                            : 'Producción'}
                      </strong>
                    </span>
                  </span>
                  <span className={estadoWompi.eventsConfigured ? 'text-emerald-700' : 'text-[#8C8C87]'}>
                    Webhook: <strong>{estadoWompi.eventsConfigured ? 'Activo' : 'Sin configurar'}</strong>
                  </span>
                </div>
              )}

              <div className="space-y-3 max-h-80 overflow-y-auto">
                {pedidosAdmin.length === 0 ? (
                  <p className="font-mono text-xs text-[#8C8C87] text-center py-6">
                    {cargandoPedidos ? 'Cargando pedidos...' : 'No hay pedidos registrados aún.'}
                  </p>
                ) : (
                  pedidosAdmin.map((o) => {
                    const estadoActual = o.status as EstadoPedido;
                    const siguientes = TRANSICIONES_PEDIDO_VALIDAS[estadoActual] || [];
                    const tieneCoords =
                      typeof o.customer.lat === 'number' && typeof o.customer.lng === 'number';
                    const queryMapa = tieneCoords
                      ? `${o.customer.lat},${o.customer.lng}`
                      : `${o.customer.address}, ${o.customer.city}, Colombia`;
                    const urlGoogleMaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryMapa)}`;
                    const urlWaze = tieneCoords
                      ? `https://waze.com/ul?ll=${o.customer.lat},${o.customer.lng}&navigate=yes`
                      : null;
                    const telWa = normalizarTelefonoWhatsappColombia(o.customer.phone);
                    const urlWhatsappCliente = telWa
                      ? construirEnlaceWhatsapp(construirMensajeWhatsappPedido(o, estadoActual), telWa)
                      : null;

                    return (
                      <div key={o.id} className="p-3.5 border border-[#EAE5DC] bg-[#FAF8F5] text-xs space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-bold border-b border-[#EAE5DC] pb-2">
                          <div className="flex items-center gap-2">
                            <span>{o.orderNumber}</span>
                            <span className="font-normal text-[10px] text-[#8C8C87]">
                              {new Date(o.createdAt).toLocaleDateString('es-CO')}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 bg-[#EAE5DC]/70 text-[#8C7A5E] text-[10px] uppercase">
                            {ETIQUETAS_ESTADO_PEDIDO[estadoActual]?.etiqueta || o.status}
                          </span>
                        </div>

                        <div className="space-y-1 text-[#191B1B]">
                          <p className="text-xs">
                            <strong>{o.customer.fullName}</strong> ·{' '}
                            <a href={`tel:${o.customer.phone}`} className="font-mono underline hover:text-[#8C7A5E]">
                              {o.customer.phone}
                            </a>
                            {o.customer.email ? ` · ${o.customer.email}` : ''}
                          </p>
                          <p className="text-[11px] text-[#5C5C57] flex flex-wrap items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#D95D24] shrink-0" aria-hidden="true" />
                            <span>
                              <strong>{o.customer.address}</strong>
                              {o.customer.addressReference ? ` (${o.customer.addressReference})` : ''} · {o.customer.city}
                            </span>
                            {o.customer.locationConfirmed && (
                              <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 font-mono text-[9px] uppercase font-semibold">
                                Pin confirmado
                              </span>
                            )}
                          </p>
                          {o.customer.notes && (
                            <div className="p-2 bg-[#FDFCFA] border-l-2 border-[#B6A17E] text-[11px] text-[#191B1B]">
                              <span className="font-mono text-[9px] uppercase tracking-wider text-[#8C7A5E] block">
                                Observaciones del cliente
                              </span>
                              <span>{o.customer.notes}</span>
                            </div>
                          )}
                          <p className="font-mono text-[10px] text-[#8C8C87]">
                            Envío: {o.shippingMethod} ({o.shippingCost === 0 ? 'Gratis' : `$${formatearPrecioCop(o.shippingCost)} COP`})
                          </p>
                        </div>

                        <div className="p-2 bg-[#FDFCFA] border border-[#EAE5DC] space-y-1">
                          <span className="block font-mono text-[9px] uppercase tracking-wider text-[#8C7A5E]">
                            Piezas del pedido ({o.items.length})
                          </span>
                          {o.items.map((it, idx) => (
                            <div key={`${it.sku}-${idx}`} className="flex items-center justify-between gap-2 text-[11px]">
                              <span>
                                <strong>{it.quantity}×</strong> {it.name} ·{' '}
                                <span className="font-mono text-[10px] text-[#5C5C57]">
                                  {formatearEtiquetaTalla(it.size)} · {it.finish}
                                </span>
                              </span>
                              <span className="font-mono font-semibold shrink-0">
                                ${formatearPrecioCop(it.unitPrice * it.quantity)}
                              </span>
                            </div>
                          ))}
                          <div className="pt-1 border-t border-[#EAE5DC] flex justify-between font-mono font-bold text-xs">
                            <span>Total</span>
                            <span>${formatearPrecioCop(o.total)} COP</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <a
                            href={urlGoogleMaps}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 border border-[#111313] bg-[#FDFCFA] hover:bg-[#111313] text-[#111313] hover:text-[#FDFCFA] font-mono text-[10px] uppercase inline-flex items-center gap-1 transition-colors"
                          >
                            <Navigation className="w-3 h-3" aria-hidden="true" />
                            <span>Google Maps</span>
                          </a>
                          {urlWaze && (
                            <a
                              href={urlWaze}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 border border-[#EAE5DC] bg-[#FDFCFA] hover:border-[#111313] text-[#191B1B] font-mono text-[10px] uppercase inline-flex items-center gap-1 transition-colors"
                            >
                              <MapPin className="w-3 h-3 text-[#8C7A5E]" aria-hidden="true" />
                              <span>Waze</span>
                            </a>
                          )}
                          {urlWhatsappCliente && (
                            <a
                              href={urlWhatsappCliente}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 bg-[#25D366] hover:bg-[#20ba5a] text-[#111313] font-mono text-[10px] uppercase font-bold inline-flex items-center gap-1 transition-colors"
                            >
                              <MessageSquare className="w-3 h-3" aria-hidden="true" />
                              <span>Avisar por WhatsApp</span>
                            </a>
                          )}
                        </div>

                        {siguientes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#EAE5DC]">
                            {siguientes.map((sig) => (
                              <button
                                key={sig}
                                type="button"
                                disabled={actualizandoPedidoId === o.id}
                                onClick={() => manejarCambioEstadoPedido(o.id, sig)}
                                className="px-2.5 py-1 bg-[#111313] hover:bg-[#B6A17E] text-[#FDFCFA] hover:text-[#111313] font-mono text-[10px] uppercase transition-colors disabled:opacity-50"
                              >
                                → {ETIQUETAS_ESTADO_PEDIDO[sig].etiqueta}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
};

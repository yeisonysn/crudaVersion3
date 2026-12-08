import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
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
  distribuirStockEnColores,
  formatearEtiquetaTalla,
  generarSufijoSkuTalla,
  limpiarNombreTalla,
  normalizarPorcentajeDescuento,
  obtenerAcabadoInicial,
  obtenerAcabadoPorHex,
  obtenerAcabadosDisponibles,
  obtenerStockPorColor,
  obtenerStockVariante,
  obtenerVariantePrincipal,
  recalcularPreciosVariantesExistentes,
  tieneDescuentoActivo,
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
import { formatearPrecioCop } from '../utilidades/formato';

export type PestanaModalAdmin = 'inventario' | 'pedidos';

interface BorradorVarianteAdmin {
  uid: string;
  size: string;
  label: string;
  dimensions: string;
  weightKg: string;
  priceCop: string;
  stockByColor: Record<string, string>;
}

interface BorradorInventario {
  precio: string;
  variantes: BorradorVarianteAdmin[];
  coloresDisponibles: string[];
  descuentoActivo: boolean;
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
  colorInicialId: string
): BorradorVarianteAdmin[] {
  if (variantes.length > 0) {
    return variantes.map((v, idx) => ({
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
    }));
  }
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
    },
  ];
}

function crearBorradorDesdeProducto(p: ProductoCatalogo): BorradorInventario {
  const descOk = tieneDescuentoActivo(p.discountActive, p.discountPercent);
  const coloresDisponibles = obtenerAcabadosDisponibles(
    p.availableColorIds,
    p.defaultColorHex
  ).map((c) => c.id);
  const colorInicialId = obtenerAcabadoInicial(
    p.availableColorIds,
    p.defaultColorHex
  ).id;
  return {
    precio: String(p.basePriceCop),
    variantes: mapearVariantesABorrador(
      p.variants,
      p.basePriceCop,
      p.stockCount,
      coloresDisponibles,
      colorInicialId
    ),
    coloresDisponibles,
    descuentoActivo: descOk,
    porcentajeDescuento: String(descOk && p.discountPercent ? p.discountPercent : 15),
  };
}

function calcularStockVarianteBorrador(
  v: BorradorVarianteAdmin,
  coloresDisponibles: readonly string[]
): number {
  return coloresDisponibles.reduce(
    (acc, cid) => acc + Math.max(0, Math.floor(Number(v.stockByColor[cid]) || 0)),
    0
  );
}

function calcularStockBorrador(b: BorradorInventario): number {
  return b.variantes.reduce(
    (acc, v) => acc + calcularStockVarianteBorrador(v, b.coloresDisponibles),
    0
  );
}

function convertirBorradorAVariantes(borrador: BorradorInventario): OpcionVarianteProducto[] {
  return borrador.variantes.map((v) => {
    const sizeLimpio = limpiarNombreTalla(v.size) || 'Estándar';
    const stockByColorNum: Record<string, number> = {};
    let stockSum = 0;
    for (const cid of borrador.coloresDisponibles) {
      const val = Math.max(0, Math.floor(Number(v.stockByColor[cid]) || 0));
      stockByColorNum[cid] = val;
      stockSum += val;
    }
    return {
      size: sizeLimpio,
      label: sizeLimpio === 'UNICA' ? 'Medida única' : v.label.trim() || sizeLimpio,
      dimensions: v.dimensions.trim() || MULTIPLICADORES_ESCALA.M.dimensions,
      weightKg: Math.max(0.1, Math.round((parseFloat(v.weightKg) || 8.2) * 10) / 10),
      priceCop: Math.max(0, Math.round(Number(v.priceCop) || 0)),
      stock: stockSum,
      stockByColor: stockByColorNum,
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
      if (tieneDescuentoActivo(p.discountActive, p.discountPercent)) enOferta += 1;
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
        return b ? b.descuentoActivo : tieneDescuentoActivo(p.discountActive, p.discountPercent);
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

  const actualizarBorrador = (id: string, prod: ProductoCatalogo, cambios: Partial<BorradorInventario>) => {
    setBorradores((prev) => {
      const base = prev[id] ?? crearBorradorDesdeProducto(prod);
      return {
        ...prev,
        [id]: { ...base, ...cambios },
      };
    });
  };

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
      const colorInicialId = obtenerAcabadoInicial(
        base.coloresDisponibles,
        prod.defaultColorHex
      ).id;
      const nueva: BorradorVarianteAdmin = {
        uid: crearUidVarianteAdmin(),
        size: `Medida ${num}`,
        label: `Medida ${num}`,
        dimensions: ultima?.dimensions || MULTIPLICADORES_ESCALA.M.dimensions,
        weightKg: ultima?.weightKg || '8.2',
        priceCop: ultima?.priceCop || base.precio || '45000',
        stockByColor: crearMapaStockVarianteAdmin(2, base.coloresDisponibles, colorInicialId),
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

  const alternarColorDisponible = (prod: ProductoCatalogo, colorId: string) => {
    setBorradores((prev) => {
      const base = prev[prod.id] ?? crearBorradorDesdeProducto(prod);
      const actuales = base.coloresDisponibles;
      if (actuales.includes(colorId)) {
        if (actuales.length <= 1) {
          notificar(`"${prod.name}" debe tener al menos 1 color disponible.`);
          return prev;
        }
        return {
          ...prev,
          [prod.id]: {
            ...base,
            coloresDisponibles: actuales.filter((id) => id !== colorId),
          },
        };
      }
      const ordenados = ACABADOS_COLORES.filter(
        (c) => actuales.includes(c.id) || c.id === colorId
      ).map((c) => c.id);
      return {
        ...prev,
        [prod.id]: {
          ...base,
          coloresDisponibles: ordenados,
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
      for (const cid of borrador.coloresDisponibles) {
        const stockColor = Number(v.stockByColor[cid] ?? '0');
        if (!Number.isFinite(stockColor) || stockColor < 0) {
          notificar(`Ingresa un stock válido (0 o mayor) para "${sizeLimpio}" en "${prod.name}".`);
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

    const pctNum = normalizarPorcentajeDescuento(borrador.porcentajeDescuento);
    if (borrador.descuentoActivo && (pctNum < 1 || pctNum > 90)) {
      notificar(`Para activar descuento en "${prod.name}" indica entre 1% y 90%.`);
      return;
    }

    setGuardandoMateraId(prod.id);
    try {
      const actualizada = await actualizarMatera(token, prod.id, {
        precio: precioNum,
        stock: stockTotal,
        variantes: variantesActualizadas,
        ...(varPrincipal ? { dimensiones: varPrincipal.dimensions, pesoKg: varPrincipal.weightKg } : {}),
        coloresDisponibles: borrador.coloresDisponibles,
        color: obtenerAcabadoInicial(borrador.coloresDisponibles, prod.defaultColorHex).hex,
        descuentoActivo: borrador.descuentoActivo,
        porcentajeDescuento: borrador.descuentoActivo ? pctNum : 0,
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
        colorInicialId
      );
      setBorradores((prev) => ({
        ...prev,
        [prod.id]: {
          precio: String(actualizada.precio),
          variantes: nuevasVariantesBorrador,
          coloresDisponibles: nuevosColores,
          descuentoActivo: tieneDescuentoActivo(
            actualizada.descuentoActivo,
            actualizada.porcentajeDescuento
          ),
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
        `Pedido ${actualizado.orderNumber} actualizado a ${ETIQUETAS_ESTADO_PEDIDO[nuevoEstado].etiqueta}${
          nuevoEstado === 'CANCELLED' || nuevoEstado === 'REFUNDED' ? ' (stock revisado)' : ''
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
      className={`w-full ${
        token ? 'max-w-4xl' : 'max-w-2xl'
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
                className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider border inline-flex items-center gap-1.5 transition-colors ${
                  pestanaActiva === 'inventario'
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
                className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider border inline-flex items-center gap-1.5 transition-colors ${
                  pestanaActiva === 'pedidos'
                    ? 'bg-[#111313] text-[#FDFCFA] border-[#111313] font-bold'
                    : 'bg-[#FAF8F5] text-[#5C5C57] border-[#EAE5DC] hover:border-[#111313]'
                }`}
              >
                <Package className="w-3.5 h-3.5 text-[#B6A17E]" />
                <span>Pedidos ({pedidosAdmin.length})</span>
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
                      className={`px-2.5 py-1 border transition-colors ${
                        filtroInventario === f.id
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
                    const pctNum = normalizarPorcentajeDescuento(b.porcentajeDescuento);
                    const promoActiva = b.descuentoActivo && pctNum > 0;
                    const precioFinal = calcularPrecioConDescuento(precioNum, promoActiva, pctNum);

                    const descActual = tieneDescuentoActivo(prod.discountActive, prod.discountPercent);
                    const pctActual = descActual ? prod.discountPercent || 0 : 0;
                    const cambioEnVariantes =
                      b.variantes.length !== prod.variants.length ||
                      b.variantes.some((vb, idx) => {
                        const vp = prod.variants[idx];
                        if (!vp) return true;
                        const sizeLim = limpiarNombreTalla(vb.size);
                        const pesoNum = Math.max(0.1, Math.round((parseFloat(vb.weightKg) || 8.2) * 10) / 10);
                        const precioVar = Math.max(0, Math.round(Number(vb.priceCop) || 0));
                        const cambioEnColorDeTalla = b.coloresDisponibles.some(
                          (cid) =>
                            Math.max(0, Math.floor(Number(vb.stockByColor[cid]) || 0)) !==
                            obtenerStockPorColor(vp, cid, prod.stockCount)
                        );
                        return (
                          sizeLim !== vp.size ||
                          vb.dimensions.trim() !== vp.dimensions.trim() ||
                          pesoNum !== vp.weightKg ||
                          precioVar !== vp.priceCop ||
                          cambioEnColorDeTalla
                        );
                      });
                    const coloresActuales = obtenerAcabadosDisponibles(
                      prod.availableColorIds,
                      prod.defaultColorHex
                    ).map((c) => c.id);
                    const cambioEnColores =
                      b.coloresDisponibles.length !== coloresActuales.length ||
                      b.coloresDisponibles.some((c, idx) => coloresActuales[idx] !== c);
                    const hayCambios =
                      precioNum !== prod.basePriceCop ||
                      stockNum !== Math.max(0, prod.stockCount) ||
                      cambioEnVariantes ||
                      cambioEnColores ||
                      b.descuentoActivo !== descActual ||
                      (b.descuentoActivo && pctNum !== pctActual);

                    const tamanosDesplegados = Boolean(tamanosAbiertos[prod.id]);
                    const guardando = guardandoMateraId === prod.id;

                    return (
                      <div
                        key={prod.id}
                        className={`p-3.5 border transition-colors ${
                          hayCambios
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
                                  className={`px-1.5 py-0.5 font-mono text-[9px] uppercase border ${
                                    stockNum === 0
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
                                  const totalTalla = calcularStockVarianteBorrador(v, b.coloresDisponibles);
                                  const etiquetaCorta =
                                    (v.size || '').trim().toUpperCase() === 'UNICA'
                                      ? 'Única'
                                      : v.size.trim() || '—';
                                  const acabadosActivos = ACABADOS_COLORES.filter((c) =>
                                    b.coloresDisponibles.includes(c.id)
                                  );
                                  return (
                                    <div
                                      key={v.uid}
                                      className={`flex flex-wrap items-center gap-1 p-1 border bg-white text-[#111313] ${
                                        totalTalla === 0 ? 'border-red-400' : 'border-[#D8D3C8]'
                                      }`}
                                    >
                                      <span
                                        className={`px-1.5 py-0.5 font-mono text-[10px] font-bold max-w-[90px] truncate ${
                                          totalTalla === 0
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
                                            className={`inline-flex items-center border ${
                                              stNum === 0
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
                                onClick={() =>
                                  actualizarBorrador(prod.id, prod, {
                                    descuentoActivo: !b.descuentoActivo,
                                  })
                                }
                                className={`px-3 py-1.5 font-mono text-[10px] uppercase border transition-colors ${
                                  b.descuentoActivo
                                    ? 'bg-[#D95D24] border-[#D95D24] text-white font-bold'
                                    : 'bg-white border-[#D8D3C8] text-[#5C5C57] hover:border-[#111313]'
                                }`}
                              >
                                {b.descuentoActivo ? 'Sí · Promo' : 'No'}
                              </button>
                            </div>

                            {b.descuentoActivo && (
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
                                      actualizarBorrador(prod.id, prod, {
                                        porcentajeDescuento: e.target.value,
                                      })
                                    }
                                    className="w-14 bg-white border border-[#D95D24]/60 px-2 py-1.5 font-mono text-xs font-bold text-[#B54210] outline-none"
                                  />
                                  <div className="hidden sm:flex items-center gap-0.5">
                                    {DESCUENTOS_RAPIDOS.map((q) => (
                                      <button
                                        key={q}
                                        type="button"
                                        onClick={() =>
                                          actualizarBorrador(prod.id, prod, {
                                            porcentajeDescuento: String(q),
                                          })
                                        }
                                        className={`px-1.5 py-1 font-mono text-[9px] border ${
                                          pctNum === q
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
                                Colores disp. ({b.coloresDisponibles.length}/6)
                              </label>
                              <div className="flex items-center gap-1">
                                {ACABADOS_COLORES.map((c) => {
                                  const activo = b.coloresDisponibles.includes(c.id);
                                  return (
                                    <button
                                      key={c.id}
                                      type="button"
                                      onClick={() => alternarColorDisponible(prod, c.id)}
                                      title={`${c.name} (${activo ? 'Disponible — clic para quitar' : 'No disponible — clic para activar'})`}
                                      aria-label={`${c.name}: ${activo ? 'disponible' : 'no disponible'}`}
                                      className={`w-6 h-6 border flex items-center justify-center transition-all ${
                                        activo
                                          ? 'border-[#111313] ring-1 ring-[#111313] opacity-100 scale-100'
                                          : 'border-dashed border-[#C7C2B8] opacity-30 hover:opacity-70 scale-90'
                                      }`}
                                      style={{ backgroundColor: c.hex }}
                                    >
                                      {activo && (
                                        <Check className="w-3 h-3 text-[#FDFCFA] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
                                      )}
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
                                className={`px-2.5 py-2 font-mono text-[10px] uppercase border inline-flex items-center gap-1 transition-colors ${
                                  tamanosDesplegados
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
                                className={`px-3.5 py-2 font-mono text-[10px] uppercase font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-50 ${
                                  hayCambios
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
                                const acabadosActivos = ACABADOS_COLORES.filter((c) =>
                                  b.coloresDisponibles.includes(c.id)
                                );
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
                                          Total: {calcularStockVarianteBorrador(v, b.coloresDisponibles)} uds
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

                                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#EAE5DC]">
                                      <span className="font-mono text-[9px] uppercase text-[#5C5C57]">
                                        Stock por color:
                                      </span>
                                      {acabadosActivos.map((c) => {
                                        const valStr = v.stockByColor[c.id] ?? '0';
                                        return (
                                          <div
                                            key={c.id}
                                            className="inline-flex items-center gap-1.5 bg-white border border-[#D8D3C8] px-2 py-0.5"
                                          >
                                            <span
                                              className="w-2.5 h-2.5 rounded-full border border-black/20"
                                              style={{ backgroundColor: c.hex }}
                                            />
                                            <span className="font-mono text-[10px] text-[#111313]">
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
                                              className="w-11 bg-[#FAF8F5] text-[#111313] border border-[#EAE5DC] text-center py-0.5 font-mono text-[10px] font-bold outline-none [color-scheme:light]"
                                            />
                                          </div>
                                        );
                                      })}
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
                            {promoActiva ? (
                              <>
                                <span className="line-through decoration-[#D95D24] text-[#8C8C87]">
                                  ${formatearPrecioCop(precioNum)}
                                </span>
                                <span className="font-bold text-[#111313]">
                                  ${formatearPrecioCop(precioFinal)} COP
                                </span>
                                <span className="px-1.5 py-0.5 bg-[#D95D24] text-white text-[9px] font-bold">
                                  -{pctNum}% OFF
                                </span>
                              </>
                            ) : (
                              <span className="font-semibold text-[#111313]">
                                ${formatearPrecioCop(precioNum)} COP (precio regular)
                              </span>
                            )}
                          </div>

                          <span className="text-[#8C8C87]">
                            {convertirBorradorAVariantes(b)
                              .map((v) => {
                                const etiqueta =
                                  v.size === 'UNICA'
                                    ? `Medida única (${v.dimensions})`
                                    : `${formatearEtiquetaTalla(v.size)} (${v.dimensions})`;
                                const precioVar = calcularPrecioConDescuento(v.priceCop, promoActiva, pctNum);
                                return `${etiqueta}: $${formatearPrecioCop(precioVar)}`;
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
                      className={`w-2 h-2 rounded-full ${
                        !estadoWompi.configured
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
                    return (
                      <div key={o.id} className="p-3 border border-[#EAE5DC] bg-[#FAF8F5] text-xs space-y-2">
                        <div className="flex justify-between font-mono font-bold">
                          <span>{o.orderNumber}</span>
                          <span className="text-[#8C7A5E]">
                            {ETIQUETAS_ESTADO_PEDIDO[estadoActual]?.etiqueta || o.status}
                          </span>
                        </div>
                        <p className="text-[#5C5C57]">
                          Cliente: {o.customer.fullName} · {o.customer.phone} · {o.customer.city}
                        </p>
                        <p className="font-mono font-semibold">Total: ${formatearPrecioCop(o.total)} COP</p>

                        {siguientes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#EAE5DC]">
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

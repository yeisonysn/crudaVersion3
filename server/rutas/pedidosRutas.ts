import crypto from 'crypto';
import { Router } from 'express';
import {
  ACABADOS_COLORES,
  COLECCION_PERMANENTE,
  calcularCostoEnvio,
  calcularIvaIncluido,
  calcularPrecioConDescuento,
  calcularPrecioStlPorEscala,
  calcularStockTotalVariantes,
  esAcabadoDisponible,
  formatearEtiquetaTalla,
  generarSlugProducto,
  limpiarNombreTalla,
  normalizarPorcentajeDescuento,
  obtenerDescuentoVariante,
  obtenerRecargoAcabado,
  obtenerStockPorColor,
  obtenerStockVariante,
  resolverIdAcabado,
  tieneDescuentoActivo,
  type TallaProducto,
} from '../../compartido/catalogo.js';
import {
  ID_TIENDA_PRINCIPAL,
  TRANSICIONES_PEDIDO_VALIDAS,
  type EstadoPedido,
} from '../../compartido/constantes.js';
import { guardarMateras, guardarPedidos, leerMateras, leerPedidos } from '../datos/almacenJson.js';
import { URL_PUBLICA_SITIO, WOMPI_CONFIGURADO } from '../configuracion/entorno.js';
import { verificarToken } from '../middlewares/autenticacion.js';
import { crearLimitadorPeticiones } from '../middlewares/limitePeticiones.js';
import { enviarCorreoEstadoPedido, enviarCorreosPedidoCreado } from '../servicios/correoServicio.js';
import { crearConfiguracionCheckoutWompi } from '../servicios/wompiServicio.js';
import type { HistorialEstadoPedido, ItemPedidoRegistro, PedidoRegistro } from '../tipos/modelos.js';

export const pedidosRutas = Router();

const limitadorPedidos = crearLimitadorPeticiones({
  ventanaMs: 10 * 60 * 1000,
  maximo: 25,
  mensaje: 'Has realizado demasiadas solicitudes de pedido. Intenta nuevamente en unos minutos.',
});

function generarNumeroOrdenUnico(pedidosExistentes: PedidoRegistro[]): string {
  const existentes = new Set(pedidosExistentes.map((p) => p.orderNumber));
  const anio = new Date().getFullYear();
  for (let intento = 0; intento < 20; intento += 1) {
    const sufijo = crypto.randomInt(100000, 999999);
    const candidato = `CRU-${anio}-${sufijo}`;
    if (!existentes.has(candidato)) return candidato;
  }
  return `CRU-${anio}-${Date.now().toString().slice(-6)}`;
}

function enmascararNombre(nombreCompleto: string): string {
  const partes = nombreCompleto.trim().split(/\s+/);
  if (partes.length <= 1) return partes[0] || 'Cliente';
  return `${partes[0]} ${partes[1][0]?.toUpperCase() || ''}.`;
}

function proyectarPedidoPublico(pedido: PedidoRegistro) {
  return {
    id: pedido.id,
    orderNumber: pedido.orderNumber,
    status: pedido.status,
    subtotal: pedido.subtotal,
    shippingCost: pedido.shippingCost,
    taxIncluded: pedido.taxIncluded,
    total: pedido.total,
    shippingMethod: pedido.shippingMethod,
    paymentMethod: pedido.paymentMethod,
    paymentReference: pedido.paymentReference,
    wompiTransactionId: pedido.wompiTransactionId,
    wompiStatus: pedido.wompiStatus,
    createdAt: pedido.createdAt,
    customer: {
      fullName: enmascararNombre(pedido.customer.fullName),
      email: '',
      phone: pedido.customer.phone ? `***${pedido.customer.phone.slice(-4)}` : '',
      city: pedido.customer.city,
      address: 'Dirección protegida por privacidad',
    },
    items: pedido.items,
    history: pedido.history,
  };
}

pedidosRutas.post('/orders', limitadorPedidos, async (req, res) => {
  const idempotencyKey = req.headers['idempotency-key'] as string | undefined;
  const pedidos = leerPedidos();
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  const originCliente = /^https?:\/\//i.test(originHeader) ? originHeader : URL_PUBLICA_SITIO;

  if (idempotencyKey) {
    const existente = pedidos.find((o) => o.idempotencyKey === idempotencyKey);
    if (existente) {
      res.status(200).json({
        order: existente,
        wompiCheckout:
          existente.status === 'PENDING_PAYMENT'
            ? crearConfiguracionCheckoutWompi(existente, originCliente)
            : null,
        idempotentReplay: true,
      });
      return;
    }
  }

  const { customer, items, shippingZone, shippingMethod, paymentMethod } = (req.body || {}) as {
    customer?: PedidoRegistro['customer'];
    items?: ItemPedidoRegistro[];
    shippingZone?: string;
    shippingMethod?: string;
    paymentMethod?: string;
  };

  if (!customer?.fullName || !customer?.email || !customer?.phone || !customer?.city || !customer?.address) {
    res.status(400).json({
      error: 'Datos de contacto (nombre, correo, celular, ciudad) y dirección de entrega son obligatorios.',
    });
    return;
  }

  const digitosTelefono = String(customer.phone).replace(/\D/g, '');
  if (digitosTelefono.length < 10) {
    res.status(400).json({
      error: 'Ingresa un número de celular colombiano válido de al menos 10 dígitos (ej. 300 123 4567).',
    });
    return;
  }

  if (!customer.acceptedPrivacyPolicy || !customer.acceptedTerms) {
    res.status(400).json({
      error: 'Debes aceptar la Política de Tratamiento de Datos (Ley 1581/2012) y los Términos Comerciales.',
    });
    return;
  }

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'El carrito no puede estar vacío.' });
    return;
  }

  const todasLasMateras = leerMateras();
  const catalogoActivo = todasLasMateras.filter((m) => !m.deletedAt && m.isActive !== false);

  let subtotal = 0;
  const itemsValidados: ItemPedidoRegistro[] = [];
  const cantidadesPorProducto = new Map<string, number>();

  for (const item of items) {
    const cantidad = Math.max(1, Math.min(50, Math.round(Number(item.quantity) || 1)));
    const talla = limpiarNombreTalla(item.size) || 'M';
    const sku = String(item.sku || '').trim();
    const skuUpper = sku.toUpperCase();
    const acabado = String(item.finish || 'Gris Cemento Puro');
    const recargoAcabado = obtenerRecargoAcabado(acabado);

    const productoServidor = catalogoActivo.find((m) => {
      if (item.productId && m.id === item.productId) return true;
      const ref = (m.referencia || m.sku || '').toUpperCase();
      if (!ref) return false;
      return skuUpper === ref || skuUpper.startsWith(`${ref}-`);
    });

    if (!productoServidor || !Number.isFinite(productoServidor.precio) || productoServidor.precio <= 0) {
      res.status(400).json({
        error: `El producto "${item.name || sku || 'seleccionado'}" ya no está disponible en el catálogo. Actualiza tu carrito antes de pagar.`,
      });
      return;
    }

    const colorId = resolverIdAcabado(acabado);
    if (!colorId) {
      res.status(400).json({
        error: `El color "${acabado}" no es un acabado válido.`,
      });
      return;
    }

    if (!esAcabadoDisponible(acabado, productoServidor.coloresDisponibles)) {
      res.status(400).json({
        error: `El color "${acabado}" no está disponible actualmente para "${productoServidor.nombre}". Elige un color en stock.`,
      });
      return;
    }

    const variantesDisponibles = productoServidor.variantes || [];
    let variante = variantesDisponibles.find((v) => v.size.toLowerCase() === talla.toLowerCase());
    let tallaFinal: TallaProducto = variante ? variante.size : talla;

    if (variantesDisponibles.length > 0 && !variante) {
      if (variantesDisponibles.length === 1) {
        variante = variantesDisponibles[0];
        tallaFinal = variante.size;
      } else {
        res.status(400).json({
          error: `El tamaño "${talla}" ya no está disponible para "${productoServidor.nombre}". Actualiza tu carrito.`,
        });
        return;
      }
    }

    cantidadesPorProducto.set(
      `${productoServidor.id}::${tallaFinal}::${colorId}`,
      (cantidadesPorProducto.get(`${productoServidor.id}::${tallaFinal}::${colorId}`) || 0) + cantidad
    );

    const precioBaseTalla = variante
      ? variante.priceCop
      : calcularPrecioStlPorEscala(productoServidor.precio, tallaFinal);
    const precioOriginalUnitario = precioBaseTalla + recargoAcabado;
    const { activo: descuentoOk, porcentaje: porcentajeAplicado } = obtenerDescuentoVariante(
      variante,
      productoServidor.descuentoActivo,
      productoServidor.porcentajeDescuento
    );
    const precioUnitarioVerificado = calcularPrecioConDescuento(
      precioOriginalUnitario,
      descuentoOk,
      porcentajeAplicado
    );

    const referenciaProducto = (productoServidor.referencia || productoServidor.sku || '').toUpperCase();
    const productoBase = COLECCION_PERMANENTE.find(
      (p) => p.id === productoServidor.id || p.reference.toUpperCase() === referenciaProducto
    );
    const imagenProducto =
      productoServidor.imagenUrl ||
      productoServidor.imagenesUrls?.[0] ||
      productoBase?.imageUrl ||
      productoBase?.imageUrls?.[0] ||
      undefined;
    const slugProducto =
      productoServidor.slug ||
      productoBase?.slug ||
      generarSlugProducto(productoServidor.nombre, productoServidor.id.slice(-4));

    subtotal += precioUnitarioVerificado * cantidad;
    itemsValidados.push({
      productId: productoServidor.id,
      sku: sku || productoServidor.referencia || productoServidor.sku || productoServidor.id,
      name: productoServidor.nombre,
      size: tallaFinal,
      finish: acabado,
      colorHex: String(item.colorHex || productoServidor.color || '#A7A7A2'),
      unitPrice: precioUnitarioVerificado,
      ...(descuentoOk
        ? { originalUnitPrice: precioOriginalUnitario, discountPercent: porcentajeAplicado }
        : {}),
      quantity: cantidad,
      ...(imagenProducto ? { imageUrl: imagenProducto } : {}),
      slug: slugProducto,
      isCustomStl: Boolean(productoServidor.archivoUrl || productoServidor.geometryType === 'stl'),
      leadTimeDays: productoServidor.tiempoFabricacionDias || Number(item.leadTimeDays) || 3,
    });
  }

  // Validación estricta de inventario real por producto, tamaño y color antes de crear el pedido
  for (const [clave, cantidadSolicitada] of cantidadesPorProducto.entries()) {
    const [productId, tallaClave, colorClave] = clave.split('::') as [string, TallaProducto, string];
    const matera = catalogoActivo.find((m) => m.id === productId);
    const variante = matera?.variantes?.find((v) => v.size.toLowerCase() === tallaClave.toLowerCase());
    const stockDisponible = matera ? obtenerStockPorColor(variante, colorClave, matera.stock ?? 0) : 0;
    const etiquetaTalla = formatearEtiquetaTalla(tallaClave);
    const nombreColor = ACABADOS_COLORES.find((c) => c.id === colorClave)?.name || colorClave;

    if (!matera || stockDisponible <= 0) {
      res.status(409).json({
        error: `Stock agotado en "${etiquetaTalla}" color "${nombreColor}" de "${matera?.nombre || productId}". Elige otro color o tamaño disponible.`,
      });
      return;
    }
    if (cantidadSolicitada > stockDisponible) {
      res.status(409).json({
        error: `Solo quedan ${stockDisponible} unidad(es) en "${etiquetaTalla}" color "${nombreColor}" de "${matera.nombre}". Ajusta tu carrito.`,
      });
      return;
    }
  }

  // Descontar inventario real en la combinación exacta (tamaño × color) y recalcular totales
  for (const matera of todasLasMateras) {
    let modificado = false;
    if (matera.variantes && matera.variantes.length > 0) {
      for (const v of matera.variantes) {
        if (v.stockByColor && Object.keys(v.stockByColor).length > 0) {
          let totalDescontarVar = 0;
          for (const [clave, descontar] of cantidadesPorProducto.entries()) {
            const [pid, tallaClave, colorClave] = clave.split('::');
            if (pid === matera.id && tallaClave === v.size && descontar > 0) {
              const actualColor = Math.max(0, Math.floor(v.stockByColor[colorClave] ?? 0));
              v.stockByColor[colorClave] = Math.max(0, actualColor - descontar);
              totalDescontarVar += descontar;
            }
          }
          if (totalDescontarVar > 0) {
            v.stock = obtenerStockVariante(v, 0);
            modificado = true;
          }
        } else {
          let totalDescontarVar = 0;
          for (const [clave, descontar] of cantidadesPorProducto.entries()) {
            const [pid, tallaClave] = clave.split('::');
            if (pid === matera.id && tallaClave === v.size && descontar > 0) {
              totalDescontarVar += descontar;
            }
          }
          if (totalDescontarVar > 0) {
            const actualVar = obtenerStockVariante(v, matera.stock ?? 0);
            v.stock = Math.max(0, actualVar - totalDescontarVar);
            modificado = true;
          }
        }
      }
      if (modificado) {
        matera.stock = calcularStockTotalVariantes(matera.variantes, 0);
        matera.bajoPedido = false;
      }
    } else {
      let totalDescontar = 0;
      for (const [clave, cant] of cantidadesPorProducto.entries()) {
        if (clave.startsWith(`${matera.id}::`)) totalDescontar += cant;
      }
      if (totalDescontar > 0) {
        const actual = Math.max(0, Math.floor(Number(matera.stock ?? 0)));
        matera.stock = Math.max(0, actual - totalDescontar);
        matera.bajoPedido = false;
      }
    }
  }

  const { tarifa, costo: costoEnvio } = calcularCostoEnvio(subtotal, shippingZone || shippingMethod);
  const total = subtotal + costoEnvio;
  const ivaIncluido = calcularIvaIncluido(total);

  const ahoraIso = new Date().toISOString();
  const numeroOrden = generarNumeroOrdenUnico(pedidos);
  const estadoInicial: EstadoPedido = 'PENDING_PAYMENT';

  const historial: HistorialEstadoPedido[] = [
    {
      fromStatus: null,
      toStatus: 'PENDING_PAYMENT',
      changedBy: 'SYSTEM',
      note: WOMPI_CONFIGURADO
        ? 'Orden creada y pendiente de pago en Wompi.'
        : 'Orden creada y pendiente de confirmación de pago.',
      timestamp: ahoraIso,
    },
  ];

  const nuevoPedido: PedidoRegistro = {
    id: `ord_${Date.now()}`,
    orderNumber: numeroOrden,
    storeId: ID_TIENDA_PRINCIPAL,
    idempotencyKey,
    customer,
    shippingMethod: tarifa.label,
    shippingZone: tarifa.id,
    shippingCost: costoEnvio,
    subtotal,
    taxIncluded: ivaIncluido,
    total,
    paymentMethod: paymentMethod || 'WOMPI',
    paymentReference: numeroOrden,
    status: estadoInicial,
    items: itemsValidados,
    history: historial,
    stockDescontado: true,
    stockRestaurado: false,
    createdAt: ahoraIso,
    updatedAt: ahoraIso,
  };

  pedidos.unshift(nuevoPedido);
  guardarMateras(todasLasMateras);
  guardarPedidos(pedidos);

  const wompiCheckout = crearConfiguracionCheckoutWompi(nuevoPedido, originCliente);
  const resultadoCorreo = await Promise.race([
    enviarCorreosPedidoCreado(nuevoPedido).catch(() => ({ sent: false })),
    new Promise<{ sent: boolean }>((resolve) => {
      setTimeout(() => resolve({ sent: false }), 3000);
    }),
  ]);
  res.status(201).json({ order: nuevoPedido, wompiCheckout, emailNotified: resultadoCorreo.sent });
});

pedidosRutas.get('/orders/:orderNumber', (req, res) => {
  const { orderNumber } = req.params;
  const pedidos = leerPedidos();
  const encontrado = pedidos.find(
    (o) => o.orderNumber.toUpperCase() === orderNumber.trim().toUpperCase() || o.id === orderNumber
  );

  if (!encontrado) {
    res.status(404).json({ error: 'No encontramos un pedido con ese código de referencia.' });
    return;
  }

  res.json({ order: proyectarPedidoPublico(encontrado) });
});

pedidosRutas.get('/admin/orders', verificarToken, (_req, res) => {
  res.json({ orders: leerPedidos() });
});

pedidosRutas.patch('/admin/orders/:id/status', verificarToken, async (req, res) => {
  const { id } = req.params;
  const { toStatus, note } = (req.body || {}) as { toStatus?: EstadoPedido; note?: string };
  const pedidos = leerPedidos();
  const indice = pedidos.findIndex((o) => o.id === id || o.orderNumber === id);

  if (indice === -1) {
    res.status(404).json({ error: 'Pedido no encontrado.' });
    return;
  }

  const pedidoActual = pedidos[indice];
  const permitidas = TRANSICIONES_PEDIDO_VALIDAS[pedidoActual.status] || [];
  if (!toStatus || !permitidas.includes(toStatus)) {
    res.status(400).json({
      error: `Transición inválida desde ${pedidoActual.status} hacia ${toStatus}. Permitidas: ${permitidas.join(', ') || 'ninguna'}.`,
    });
    return;
  }

  const ahoraIso = new Date().toISOString();
  let stockReintegrado = false;

  if (
    (toStatus === 'CANCELLED' || toStatus === 'REFUNDED') &&
    pedidoActual.stockDescontado &&
    !pedidoActual.stockRestaurado
  ) {
    const todasLasMateras = leerMateras();
    const mapaReintegro = new Map<string, number>();
    for (const item of pedidoActual.items) {
      const colorItem = resolverIdAcabado(item.finish) || resolverIdAcabado(item.colorHex) || '';
      const clave = `${item.productId}::${item.size}::${colorItem}`;
      mapaReintegro.set(clave, (mapaReintegro.get(clave) || 0) + item.quantity);
    }
    for (const matera of todasLasMateras) {
      if (matera.variantes && matera.variantes.length > 0) {
        let modificado = false;
        for (const [clave, sumar] of mapaReintegro.entries()) {
          const [pid, tallaItem, colorItem] = clave.split('::');
          if (pid !== matera.id || sumar <= 0) continue;
          const varObjetivo =
            matera.variantes.find((v) => v.size.toLowerCase() === tallaItem.toLowerCase()) || matera.variantes[0];
          if (varObjetivo) {
            if (
              varObjetivo.stockByColor &&
              Object.keys(varObjetivo.stockByColor).length > 0 &&
              colorItem
            ) {
              const actualColor = Math.max(0, Math.floor(varObjetivo.stockByColor[colorItem] ?? 0));
              varObjetivo.stockByColor[colorItem] = actualColor + sumar;
              varObjetivo.stock = obtenerStockVariante(varObjetivo, 0);
            } else {
              const actualVar = obtenerStockVariante(varObjetivo, 0);
              varObjetivo.stock = actualVar + sumar;
            }
            modificado = true;
          }
        }
        if (modificado) {
          matera.stock = calcularStockTotalVariantes(matera.variantes, 0);
        }
      } else {
        let sumarTotal = 0;
        for (const [clave, sumar] of mapaReintegro.entries()) {
          if (clave.startsWith(`${matera.id}::`)) sumarTotal += sumar;
        }
        if (sumarTotal > 0) {
          const actual = Math.max(0, Math.floor(Number(matera.stock ?? 0)));
          matera.stock = actual + sumarTotal;
        }
      }
    }
    guardarMateras(todasLasMateras);
    pedidoActual.stockRestaurado = true;
    stockReintegrado = true;
  }

  const notaBase = note?.trim() || `Estado actualizado a ${toStatus}`;
  pedidoActual.history.push({
    fromStatus: pedidoActual.status,
    toStatus,
    changedBy: 'ADMIN',
    note: stockReintegrado ? `${notaBase} (Stock reintegrado al inventario).` : notaBase,
    timestamp: ahoraIso,
  });
  pedidoActual.status = toStatus;
  pedidoActual.updatedAt = ahoraIso;

  guardarPedidos(pedidos);
  const resultadoCorreo = await enviarCorreoEstadoPedido(pedidoActual, note?.trim());
  res.json({ order: pedidoActual, emailNotified: resultadoCorreo.sent, stockRestored: stockReintegrado });
});

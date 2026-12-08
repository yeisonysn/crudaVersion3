import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  calcularCostoEnvio,
  calcularPrecioConDescuento,
  calcularPrecioStlPorEscala,
  esAcabadoDisponible,
  formatearEtiquetaTalla,
  obtenerDescuentoVariante,
  obtenerRecargoAcabado,
  obtenerStockPorColor,
  type ProductoCatalogo,
  type ZonaEnvioId,
} from '../../compartido/catalogo';
import type { ItemCarrito } from '../tipos/tienda';

const CLAVE_ALMACEN_CARRITO = 'cruda_cart_v1';

export function usarCarrito(notificar?: (mensaje: string) => void) {
  const [carrito, setCarrito] = useState<ItemCarrito[]>(() => {
    try {
      const guardado = localStorage.getItem(CLAVE_ALMACEN_CARRITO);
      return guardado ? (JSON.parse(guardado) as ItemCarrito[]) : [];
    } catch {
      return [];
    }
  });

  const [zonaEnvio, setZonaEnvio] = useState<ZonaEnvioId>('BOGOTA');

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_ALMACEN_CARRITO, JSON.stringify(carrito));
    } catch {
      // Ignorar cuotas llenas en navegación privada
    }
  }, [carrito]);

  const agregarAlCarrito = useCallback(
    (item: Omit<ItemCarrito, 'cartItemId'>) => {
      if (item.maxStock !== undefined && item.maxStock <= 0) {
        notificar?.(`"${item.name}" (${formatearEtiquetaTalla(item.size)}) está agotado en este momento.`);
        return;
      }

      const colorNormalizado = item.colorHex.toLowerCase();
      let mensajeResultado = `"${item.name}" añadido al carrito.`;
      let modificado = false;

      setCarrito((prev) => {
        const totalVarianteEnCarrito = prev
          .filter(
            (existente) =>
              existente.productId === item.productId &&
              existente.size.toLowerCase() === item.size.toLowerCase() &&
              existente.finish.toLowerCase() === item.finish.toLowerCase()
          )
          .reduce((acc, existente) => acc + existente.quantity, 0);

        const limiteStock = item.maxStock !== undefined ? Math.max(0, item.maxStock) : 50;
        const disponibleRestante = Math.max(
          0,
          Math.min(50 - totalVarianteEnCarrito, limiteStock - totalVarianteEnCarrito)
        );

        if (item.maxStock !== undefined && disponibleRestante <= 0) {
          mensajeResultado = `Ya tienes el máximo disponible en stock (${item.maxStock} uds) para ${formatearEtiquetaTalla(item.size)} · ${item.finish} de "${item.name}".`;
          return prev;
        }

        const cantidadAAgregar = Math.max(
          1,
          Math.min(item.quantity, item.maxStock !== undefined ? disponibleRestante : 50)
        );

        if (item.maxStock !== undefined && cantidadAAgregar < item.quantity) {
          mensajeResultado = `Se agregaron ${cantidadAAgregar} ud(s) de "${item.name}" (${formatearEtiquetaTalla(item.size)} · ${item.finish}, máx. ${item.maxStock} en stock).`;
        }

        const indiceExistente = prev.findIndex(
          (existente) =>
            existente.productId === item.productId &&
            existente.size.toLowerCase() === item.size.toLowerCase() &&
            existente.finish.toLowerCase() === item.finish.toLowerCase() &&
            existente.colorHex.toLowerCase() === colorNormalizado
        );

        modificado = true;
        if (indiceExistente !== -1) {
          if (cantidadAAgregar === item.quantity) {
            mensajeResultado = `Cantidad actualizada de "${item.name}" en el carrito.`;
          }
          return prev.map((existente, idx) =>
            idx === indiceExistente
              ? {
                  ...existente,
                  unitPrice: item.unitPrice,
                  originalUnitPrice: item.originalUnitPrice,
                  discountPercent: item.discountPercent,
                  maxStock: item.maxStock ?? existente.maxStock,
                  quantity: Math.min(50, existente.quantity + cantidadAAgregar),
                }
              : existente
          );
        }

        const cartItemId = `${item.productId}-${item.size}-${item.finish}-${Date.now()}`;
        return [...prev, { ...item, quantity: cantidadAAgregar, cartItemId }];
      });

      if (modificado || mensajeResultado) {
        notificar?.(mensajeResultado);
      }
    },
    [notificar]
  );

  const actualizarCantidad = useCallback(
    (cartItemId: string, delta: number) => {
      let avisoLimite: string | null = null;
      setCarrito((prev) => {
        const objetivo = prev.find((i) => i.cartItemId === cartItemId);
        if (!objetivo) return prev;

        if (delta > 0 && objetivo.maxStock !== undefined) {
          const totalEnCarrito = prev
            .filter(
              (i) =>
                i.productId === objetivo.productId &&
                i.size.toLowerCase() === objetivo.size.toLowerCase() &&
                i.finish.toLowerCase() === objetivo.finish.toLowerCase()
            )
            .reduce((acc, i) => acc + i.quantity, 0);
          if (totalEnCarrito + delta > objetivo.maxStock) {
            avisoLimite = `Stock máximo alcanzado en ${formatearEtiquetaTalla(objetivo.size)} · ${objetivo.finish} de "${objetivo.name}" (${objetivo.maxStock} uds).`;
            return prev;
          }
        }

        return prev
          .map((item) => {
            if (item.cartItemId !== cartItemId) return item;
            const nuevaCantidad = Math.min(50, item.quantity + delta);
            return nuevaCantidad > 0 ? { ...item, quantity: nuevaCantidad } : null;
          })
          .filter((item): item is ItemCarrito => item !== null);
      });

      if (avisoLimite) {
        notificar?.(avisoLimite);
      }
    },
    [notificar]
  );

  const eliminarDelCarrito = useCallback((cartItemId: string) => {
    setCarrito((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  }, []);

  const vaciarCarrito = useCallback(() => {
    setCarrito([]);
  }, []);

  const sincronizarConCatalogo = useCallback(
    (productos: ProductoCatalogo[]) => {
      if (productos.length === 0) return;

      setCarrito((prev) => {
        if (prev.length === 0) return prev;
        let huboCambios = false;
        let eliminados = 0;
        let ajustadosPorStock = 0;
        const usadoPorProducto = new Map<string, number>();

        const siguiente = prev
          .map((item) => {
            const prod = productos.find(
              (p) => p.id === item.productId || item.sku.toUpperCase().startsWith(`${p.reference.toUpperCase()}-`)
            );
            if (!prod || prod.stockCount <= 0 || !esAcabadoDisponible(item.finish, prod.availableColorIds)) {
              huboCambios = true;
              eliminados += 1;
              return null;
            }

            const varianteExistente = prod.variants.find(
              (v) => v.size.toLowerCase() === item.size.toLowerCase()
            );
            if (prod.variants.length > 0 && !varianteExistente && prod.variants.length > 1) {
              huboCambios = true;
              eliminados += 1;
              return null;
            }
            const variante = varianteExistente || prod.variants[0];
            const sizeFinal = variante ? variante.size : item.size;
            const stockVariante = obtenerStockPorColor(variante, item.finish, prod.stockCount);
            if (stockVariante <= 0) {
              huboCambios = true;
              eliminados += 1;
              return null;
            }

            const claveUso = `${prod.id}::${sizeFinal.toLowerCase()}::${item.finish.toLowerCase()}`;
            const yaUsado = usadoPorProducto.get(claveUso) || 0;
            const disponibleParaLinea = Math.max(0, stockVariante - yaUsado);
            if (disponibleParaLinea <= 0) {
              huboCambios = true;
              eliminados += 1;
              return null;
            }

            const cantidadFinal = Math.min(item.quantity, disponibleParaLinea);
            if (cantidadFinal !== item.quantity) {
              huboCambios = true;
              ajustadosPorStock += 1;
            }
            usadoPorProducto.set(claveUso, yaUsado + cantidadFinal);

            const precioBase = variante
              ? variante.priceCop
              : calcularPrecioStlPorEscala(prod.basePriceCop, sizeFinal);
            const precioOriginal = precioBase + obtenerRecargoAcabado(item.finish);
            const { activo: descActivo, porcentaje: pct } = obtenerDescuentoVariante(
              variante,
              prod.discountActive,
              prod.discountPercent
            );
            const precioActualizado = calcularPrecioConDescuento(precioOriginal, descActivo, pct);
            const originalActualizado = descActivo ? precioOriginal : undefined;
            const discountPercentActualizado = descActivo ? pct : undefined;

            if (
              sizeFinal !== item.size ||
              precioActualizado !== item.unitPrice ||
              originalActualizado !== item.originalUnitPrice ||
              discountPercentActualizado !== item.discountPercent ||
              item.maxStock !== stockVariante ||
              cantidadFinal !== item.quantity ||
              prod.name !== item.name
            ) {
              huboCambios = true;
              return {
                ...item,
                size: sizeFinal,
                name: prod.name,
                unitPrice: precioActualizado,
                originalUnitPrice: originalActualizado,
                discountPercent: discountPercentActualizado,
                maxStock: stockVariante,
                quantity: cantidadFinal,
              };
            }
            return item;
          })
          .filter((it): it is ItemCarrito => it !== null);

        if (eliminados > 0 || ajustadosPorStock > 0) {
          notificar?.('Tu carrito se ajustó automáticamente al inventario real disponible.');
        }

        return huboCambios ? siguiente : prev;
      });
    },
    [notificar]
  );

  const subtotal = useMemo(() => carrito.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0), [carrito]);
  const { tarifa: tarifaEnvio, costo: costoEnvio } = useMemo(
    () => calcularCostoEnvio(subtotal, zonaEnvio),
    [subtotal, zonaEnvio]
  );
  const total = subtotal + costoEnvio;
  const cantidadTotal = useMemo(() => carrito.reduce((acc, it) => acc + it.quantity, 0), [carrito]);

  return {
    carrito,
    zonaEnvio,
    setZonaEnvio,
    tarifaEnvio,
    subtotal,
    costoEnvio,
    total,
    cantidadTotal,
    agregarAlCarrito,
    actualizarCantidad,
    eliminarDelCarrito,
    vaciarCarrito,
    sincronizarConCatalogo,
  };
}

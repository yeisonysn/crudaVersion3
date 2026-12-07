import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  calcularCostoEnvio,
  calcularPrecioStlPorEscala,
  obtenerRecargoAcabado,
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
      const colorNormalizado = item.colorHex.toLowerCase();
      let fueActualizado = false;

      setCarrito((prev) => {
        const indiceExistente = prev.findIndex(
          (existente) =>
            existente.productId === item.productId &&
            existente.size === item.size &&
            existente.finish === item.finish &&
            existente.colorHex.toLowerCase() === colorNormalizado
        );

        if (indiceExistente !== -1) {
          fueActualizado = true;
          return prev.map((existente, idx) =>
            idx === indiceExistente
              ? { ...existente, quantity: Math.min(50, existente.quantity + item.quantity) }
              : existente
          );
        }

        const cartItemId = `${item.productId}-${item.size}-${item.finish}-${Date.now()}`;
        return [...prev, { ...item, quantity: Math.min(50, Math.max(1, item.quantity)), cartItemId }];
      });

      notificar?.(
        fueActualizado
          ? `Cantidad actualizada de "${item.name}" en el carrito.`
          : `"${item.name}" añadido al carrito.`
      );
    },
    [notificar]
  );

  const actualizarCantidad = useCallback((cartItemId: string, delta: number) => {
    setCarrito((prev) =>
      prev
        .map((item) => {
          if (item.cartItemId !== cartItemId) return item;
          const nuevaCantidad = Math.min(50, item.quantity + delta);
          return nuevaCantidad > 0 ? { ...item, quantity: nuevaCantidad } : null;
        })
        .filter((item): item is ItemCarrito => item !== null)
    );
  }, []);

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

        const siguiente = prev
          .map((item) => {
            const prod = productos.find(
              (p) => p.id === item.productId || item.sku.toUpperCase().startsWith(`${p.reference.toUpperCase()}-`)
            );
            if (!prod) {
              huboCambios = true;
              eliminados += 1;
              return null;
            }
            const variante = prod.variants.find((v) => v.size === item.size);
            const precioBase = variante
              ? variante.priceCop
              : calcularPrecioStlPorEscala(prod.basePriceCop, item.size);
            const precioActualizado = precioBase + obtenerRecargoAcabado(item.finish);
            if (precioActualizado !== item.unitPrice || prod.name !== item.name) {
              huboCambios = true;
              return {
                ...item,
                name: prod.name,
                unitPrice: precioActualizado,
              };
            }
            return item;
          })
          .filter((it): it is ItemCarrito => it !== null);

        if (eliminados > 0) {
          notificar?.('Se actualizó tu carrito según disponibilidad del catálogo.');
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

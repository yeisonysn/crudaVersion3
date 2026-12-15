import fs from 'fs';
import {
  COLECCION_PERMANENTE,
  TODOS_LOS_IDS_COLORES,
  asegurarStockEnVariantes,
  asegurarStockPorColorEnVariantes,
  calcularStockTotalVariantes,
  construirVariantesDesdePrecioBase,
  normalizarColoresDisponibles,
  normalizarPorcentajeDescuento,
  obtenerAcabadoInicial,
  obtenerAcabadoPorHex,
  obtenerStockVariante,
  resolverIdAcabado,
  tieneDescuentoActivo,
} from '../../compartido/catalogo.js';
import { ID_TIENDA_PRINCIPAL } from '../../compartido/constantes.js';
import { ARCHIVO_CONTACTOS, ARCHIVO_MATERAS, ARCHIVO_PEDIDOS } from '../configuracion/entorno.js';
import type { Matera, PedidoRegistro, RegistroContacto } from '../tipos/modelos.js';

let catalogoBaseVerificado = false;
let colaBloqueoAlmacen: Promise<void> = Promise.resolve();

export function conBloqueoAlmacen<T>(fn: () => Promise<T> | T): Promise<T> {
  const siguiente = colaBloqueoAlmacen.then(() => fn());
  colaBloqueoAlmacen = siguiente.then(
    () => undefined,
    () => undefined
  );
  return siguiente;
}

function leerArchivoJson<T>(rutaArchivo: string, respaldo: T): T {
  if (!fs.existsSync(rutaArchivo)) {
    return respaldo;
  }
  const contenido = fs.readFileSync(rutaArchivo, 'utf-8');
  if (!contenido.trim()) {
    return respaldo;
  }
  return JSON.parse(contenido) as T;
}

function escribirArchivoJsonAtomico<T>(rutaArchivo: string, datos: T): void {
  const contenido = JSON.stringify(datos, null, 2);
  const rutaTemporal = `${rutaArchivo}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(rutaTemporal, contenido, 'utf-8');
    fs.renameSync(rutaTemporal, rutaArchivo);
  } catch {
    if (fs.existsSync(rutaTemporal)) {
      try {
        fs.unlinkSync(rutaTemporal);
      } catch {
        // Ignorar
      }
    }
    fs.writeFileSync(rutaArchivo, contenido, 'utf-8');
  }
}

export function asegurarCatalogoBaseEnMateras(): Matera[] {
  const actuales = leerArchivoJson<Matera[]>(ARCHIVO_MATERAS, []);
  if (catalogoBaseVerificado) {
    return actuales;
  }

  let huboNormalizacion = false;
  for (const m of actuales) {
    if (m.bajoPedido !== false) {
      m.bajoPedido = false;
      huboNormalizacion = true;
    }
    const stockFallback =
      typeof m.stock === 'number' && Number.isFinite(m.stock)
        ? Math.max(0, Math.floor(m.stock))
        : 5;

    const coloresBaseCatalogo = COLECCION_PERMANENTE.find((p) => p.id === m.id)?.availableColorIds;
    const coloresNormalizados =
      normalizarColoresDisponibles(m.coloresDisponibles) ??
      (coloresBaseCatalogo ? [...coloresBaseCatalogo] : [...TODOS_LOS_IDS_COLORES]);
    const colorInicial = obtenerAcabadoInicial(coloresNormalizados, m.color).hex;
    const colorInicialId = obtenerAcabadoPorHex(colorInicial).id;
    const coloresCambiaron =
      !Array.isArray(m.coloresDisponibles) ||
      m.coloresDisponibles.length !== coloresNormalizados.length ||
      coloresNormalizados.some((c, idx) => m.coloresDisponibles?.[idx] !== c);
    if (coloresCambiaron || m.color !== colorInicial) {
      m.coloresDisponibles = coloresNormalizados;
      m.color = colorInicial;
      huboNormalizacion = true;
    }

    const variantesBase =
      Array.isArray(m.variantes) && m.variantes.length > 0
        ? m.variantes
        : construirVariantesDesdePrecioBase(m.precio, undefined, stockFallback);
    const variantesConStock = asegurarStockEnVariantes(variantesBase, stockFallback);
    const variantesConColor = asegurarStockPorColorEnVariantes(
      variantesConStock,
      coloresNormalizados,
      colorInicialId
    );
    const stockTotal = calcularStockTotalVariantes(variantesConColor, stockFallback);

    const variantesCambiaron =
      !Array.isArray(m.variantes) ||
      m.variantes.length !== variantesConColor.length ||
      variantesConColor.some((v, idx) => {
        const previa = m.variantes?.[idx];
        if (!previa) return true;
        if (previa.stock !== v.stock) return true;
        const prevMap = previa.stockByColor || {};
        const nextMap = v.stockByColor || {};
        const prevKeys = Object.keys(prevMap);
        const nextKeys = Object.keys(nextMap);
        return (
          prevKeys.length !== nextKeys.length ||
          nextKeys.some((k) => prevMap[k] !== nextMap[k])
        );
      });

    if (variantesCambiaron) {
      m.variantes = variantesConColor;
      huboNormalizacion = true;
    }
    if (m.stock !== stockTotal) {
      m.stock = stockTotal;
      huboNormalizacion = true;
    }
    const pctNormalizado = normalizarPorcentajeDescuento(m.porcentajeDescuento);
    const descActivo = tieneDescuentoActivo(m.descuentoActivo, pctNormalizado);
    const pctFinal = descActivo ? pctNormalizado : 0;
    if (m.descuentoActivo !== descActivo || m.porcentajeDescuento !== pctFinal) {
      m.descuentoActivo = descActivo;
      m.porcentajeDescuento = pctFinal;
      huboNormalizacion = true;
    }
  }

  const existentesPorId = new Set(actuales.map((m) => m.id));
  const faltantes: Matera[] = [];

  for (const p of COLECCION_PERMANENTE) {
    if (!existentesPorId.has(p.id)) {
      const varPrincipal = p.variants[1] || p.variants[0];
      const urlsIniciales =
        p.imageUrls && p.imageUrls.length > 0 ? [...p.imageUrls] : p.imageUrl ? [p.imageUrl] : [];
      faltantes.push({
        id: p.id,
        storeId: ID_TIENDA_PRINCIPAL,
        sku: p.reference,
        referencia: p.reference,
        slug: p.slug,
        nombre: p.name,
        subtitulo: p.subtitle,
        descripcion: p.description,
        notasArquitectonicas: p.architecturalNotes,
        precio: p.basePriceCop,
        descuentoActivo: false,
        porcentajeDescuento: 0,
        color: p.defaultColorHex,
        coloresDisponibles: p.availableColorIds ? [...p.availableColorIds] : [...TODOS_LOS_IDS_COLORES],
        categoria: p.collection,
        dimensiones: varPrincipal?.dimensions,
        pesoKg: varPrincipal?.weightKg,
        bajoPedido: false,
        tiempoFabricacionDias: p.leadTimeDays,
        stock: calcularStockTotalVariantes(p.variants, p.stockCount),
        isActive: true,
        deletedAt: null,
        geometryType: p.geometryType,
        esBaseCatalogo: true,
        variantes: asegurarStockEnVariantes(
          p.variants.map((v) => ({ ...v })),
          p.stockCount
        ),
        imagen: urlsIniciales[0]?.replace(/^\//, ''),
        imagenUrl: urlsIniciales[0],
        imagenes: urlsIniciales.map((u) => u.replace(/^\//, '')),
        imagenesUrls: urlsIniciales,
        creadoEn: '2026-10-01T00:00:00.000Z',
      });
    }
  }

  catalogoBaseVerificado = true;
  if (faltantes.length === 0 && !huboNormalizacion) {
    return actuales;
  }

  const unificado = [...faltantes, ...actuales];
  escribirArchivoJsonAtomico(ARCHIVO_MATERAS, unificado);
  return unificado;
}

export const leerMateras = (): Matera[] => asegurarCatalogoBaseEnMateras();
export const guardarMateras = (datos: Matera[]): void => {
  catalogoBaseVerificado = true;
  escribirArchivoJsonAtomico(ARCHIVO_MATERAS, datos);
};

export const leerPedidos = (): PedidoRegistro[] => leerArchivoJson<PedidoRegistro[]>(ARCHIVO_PEDIDOS, []);
export const guardarPedidos = (datos: PedidoRegistro[]): void => escribirArchivoJsonAtomico(ARCHIVO_PEDIDOS, datos);

export const leerContactos = (): RegistroContacto[] => leerArchivoJson<RegistroContacto[]>(ARCHIVO_CONTACTOS, []);
export const guardarContactos = (datos: RegistroContacto[]): void =>
  escribirArchivoJsonAtomico(ARCHIVO_CONTACTOS, datos);

export function descontarStockDePedido(pedido: PedidoRegistro): boolean {
  if (pedido.stockDescontado) return false;

  const todasLasMateras = leerMateras();
  const cantidadesPorProducto = new Map<string, number>();

  for (const item of pedido.items) {
    const colorItem = resolverIdAcabado(item.finish) || resolverIdAcabado(item.colorHex) || '';
    const clave = `${item.productId}::${item.size}::${colorItem}`;
    cantidadesPorProducto.set(clave, (cantidadesPorProducto.get(clave) || 0) + item.quantity);
  }

  for (const matera of todasLasMateras) {
    if (matera.variantes && matera.variantes.length > 0) {
      let modificado = false;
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

  guardarMateras(todasLasMateras);
  pedido.stockDescontado = true;
  return true;
}

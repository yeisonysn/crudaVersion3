import fs from 'fs';
import { COLECCION_PERMANENTE } from '../../compartido/catalogo.js';
import { ID_TIENDA_PRINCIPAL } from '../../compartido/constantes.js';
import { ARCHIVO_CONTACTOS, ARCHIVO_MATERAS, ARCHIVO_PEDIDOS } from '../configuracion/entorno.js';
import type { Matera, PedidoRegistro, RegistroContacto } from '../tipos/modelos.js';

let catalogoBaseVerificado = false;

function leerArchivoJson<T>(rutaArchivo: string, respaldo: T): T {
  try {
    return JSON.parse(fs.readFileSync(rutaArchivo, 'utf-8')) as T;
  } catch {
    return respaldo;
  }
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
        color: p.defaultColorHex,
        categoria: p.collection,
        dimensiones: varPrincipal?.dimensions,
        pesoKg: varPrincipal?.weightKg,
        bajoPedido: p.madeToOrder,
        tiempoFabricacionDias: p.leadTimeDays,
        stock: p.stockCount,
        isActive: true,
        deletedAt: null,
        geometryType: p.geometryType,
        esBaseCatalogo: true,
        variantes: p.variants.map((v) => ({ ...v })),
        imagen: urlsIniciales[0]?.replace(/^\//, ''),
        imagenUrl: urlsIniciales[0],
        imagenes: urlsIniciales.map((u) => u.replace(/^\//, '')),
        imagenesUrls: urlsIniciales,
        creadoEn: '2026-10-01T00:00:00.000Z',
      });
    }
  }

  catalogoBaseVerificado = true;
  if (faltantes.length === 0) {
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

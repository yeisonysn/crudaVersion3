import path from 'path';
import type express from 'express';
import { Router } from 'express';
import multer from 'multer';
import {
  TODOS_LOS_IDS_COLORES,
  asegurarStockPorColorEnVariantes,
  calcularStockTotalVariantes,
  construirVariantesDesdePrecioBase,
  derivarColoresDesdeVariantes,
  distribuirStockEnColores,
  distribuirStockEnVariantes,
  generarSlugProducto,
  generarSufijoSkuTalla,
  normalizarColoresDisponibles,
  normalizarPorcentajeDescuento,
  normalizarVariantesPersonalizadas,
  obtenerAcabadoInicial,
  obtenerAcabadoPorHex,
  obtenerStockVariante,
  obtenerVariantePrincipal,
  recalcularPreciosVariantesExistentes,
  resumirDescuentoProducto,
  tieneDescuentoActivo,
  type OpcionVarianteProducto,
  type TipoGeometria,
} from '../../compartido/catalogo.js';
import { ID_TIENDA_PRINCIPAL } from '../../compartido/constantes.js';
import {
  eliminarArchivoPorRuta,
  eliminarArchivoSubido,
  eliminarArchivoSubidoSiEsUpload,
  subirArchivosMatera,
  validarMagicBytesArchivo,
} from '../configuracion/archivos.js';
import { guardarMateras, leerMateras } from '../datos/almacenJson.js';
import { verificarToken } from '../middlewares/autenticacion.js';
import type { Matera, VarianteEliminadaRegistro } from '../tipos/modelos.js';

export const materasRutas = Router();

const GEOMETRIAS_VALIDAS = new Set<TipoGeometria>([
  'cylinder',
  'octagon',
  'cone',
  'organic',
  'monolith',
  'vessel',
  'stl',
]);

type ArchivosSubidosMatera = {
  stl?: Express.Multer.File[];
  fotos?: Express.Multer.File[];
  foto?: Express.Multer.File[];
};

const middlewareArchivosMatera = subirArchivosMatera.fields([
  { name: 'stl', maxCount: 1 },
  { name: 'fotos', maxCount: 10 },
  { name: 'foto', maxCount: 1 },
]);

const EXTENSIONES_IMAGEN_PERMITIDAS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif']);

function esUrlImagenPermitida(url: string): boolean {
  const limpia = url.trim();
  if (!limpia || limpia.includes('..') || limpia.includes('\\') || limpia.includes('\0')) {
    return false;
  }
  if (/^https?:\/\//i.test(limpia)) {
    try {
      const parsed = new URL(limpia);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  if (limpia.startsWith('/') && !limpia.startsWith('//')) {
    const sinQuery = limpia.split('?')[0].split('#')[0];
    return EXTENSIONES_IMAGEN_PERMITIDAS.has(path.extname(sinQuery).toLowerCase());
  }
  return false;
}

function ejecutarSubidaArchivos(req: express.Request, res: express.Response): Promise<ArchivosSubidosMatera> {
  return new Promise((resolve, reject) => {
    middlewareArchivosMatera(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          reject(new Error('El archivo supera el límite de 20 MB.'));
          return;
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          reject(new Error('Campo de archivo no permitido o más de 1 archivo .STL.'));
          return;
        }
        reject(new Error(`Error al subir archivo: ${err.message}`));
        return;
      }
      if (err) {
        reject(err instanceof Error ? err : new Error('Error al procesar archivos.'));
        return;
      }
      const archivos = (req.files || {}) as ArchivosSubidosMatera;
      const { archivoStl, archivosFotos } = obtenerArchivosPlanos(archivos);
      if (archivoStl && !validarMagicBytesArchivo(archivoStl.path, 'stl')) {
        limpiarArchivosSubidos(archivoStl, archivosFotos);
        reject(new Error('El archivo .stl no tiene una estructura STL válida o excede el límite de triángulos.'));
        return;
      }
      for (const foto of archivosFotos) {
        if (!validarMagicBytesArchivo(foto.path, 'imagen')) {
          limpiarArchivosSubidos(archivoStl, archivosFotos);
          reject(new Error('Una de las imágenes no coincide con un formato binario válido (JPG, PNG, WEBP, AVIF).'));
          return;
        }
      }
      resolve(archivos);
    });
  });
}

function obtenerArchivosPlanos(archivos: ArchivosSubidosMatera): {
  archivoStl?: Express.Multer.File;
  archivosFotos: Express.Multer.File[];
} {
  const archivoStl = archivos.stl?.[0];
  const archivosFotos = [...(archivos.fotos || []), ...(archivos.foto || [])];
  return { archivoStl, archivosFotos };
}

function limpiarArchivosSubidos(archivoStl?: Express.Multer.File, archivosFotos: Express.Multer.File[] = []): void {
  eliminarArchivoPorRuta(archivoStl?.path);
  for (const foto of archivosFotos) {
    eliminarArchivoPorRuta(foto.path);
  }
}

function normalizarListaFotos(matera: Matera): { archivos: string[]; urls: string[] } {
  const urls = Array.isArray(matera.imagenesUrls) && matera.imagenesUrls.length > 0
    ? [...matera.imagenesUrls]
    : matera.imagenUrl
      ? [matera.imagenUrl]
      : [];

  const archivos = Array.isArray(matera.imagenes) && matera.imagenes.length > 0
    ? [...matera.imagenes]
    : matera.imagen
      ? [matera.imagen]
      : urls.map((u) => u.replace(/^\/uploads\//, ''));

  return { archivos, urls };
}

function parsearArregloStrings(valor: unknown): string[] | null {
  if (Array.isArray(valor)) {
    return valor.map((v) => String(v));
  }
  if (typeof valor === 'string') {
    const limpio = valor.trim();
    if (!limpio) return [];
    try {
      const parsed = JSON.parse(limpio);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v));
      }
    } catch {
      return null;
    }
  }
  return null;
}

type ElementoOrdenImagen =
  | { tipo: 'existente'; url: string }
  | { tipo: 'nueva'; indice: number };

function parsearOrdenImagenes(valor: unknown): ElementoOrdenImagen[] | null {
  let candidato: unknown = valor;
  if (typeof valor === 'string') {
    const limpio = valor.trim();
    if (!limpio) return null;
    try {
      candidato = JSON.parse(limpio);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(candidato)) return null;

  const resultado: ElementoOrdenImagen[] = [];
  for (const item of candidato) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (obj.tipo === 'existente' && typeof obj.url === 'string' && obj.url.trim()) {
      resultado.push({ tipo: 'existente', url: obj.url });
    } else if (obj.tipo === 'nueva' && typeof obj.indice === 'number' && Number.isInteger(obj.indice) && obj.indice >= 0) {
      resultado.push({ tipo: 'nueva', indice: obj.indice });
    }
  }
  return resultado;
}

function parsearVariantes(valor: unknown): OpcionVarianteProducto[] | null {
  if (Array.isArray(valor)) return valor as OpcionVarianteProducto[];
  if (typeof valor === 'string' && valor.trim()) {
    try {
      const parsed = JSON.parse(valor);
      if (Array.isArray(parsed)) return parsed as OpcionVarianteProducto[];
    } catch {
      return null;
    }
  }
  return null;
}

function parsearBooleano(valor: unknown): boolean {
  return valor === true || valor === 'true' || valor === '1' || valor === 1;
}

function sanitizarMateraPublica(matera: Matera): Omit<Matera, 'variantesEliminadas'> {
  const { variantesEliminadas: _omit, ...publica } = matera;
  return publica;
}

function registrarTamanosEliminados(
  matera: Matera,
  variantesPrevias: readonly OpcionVarianteProducto[],
  variantesNuevas: readonly OpcionVarianteProducto[]
): void {
  if (variantesPrevias.length === 0) return;
  const sizesNuevos = new Set(variantesNuevas.map((v) => v.size.toLowerCase()));
  const sizesPrevios = new Set(variantesPrevias.map((v) => v.size.toLowerCase()));
  const ahoraIso = new Date().toISOString();
  const nuevosRegistros: VarianteEliminadaRegistro[] = [];

  variantesPrevias.forEach((vp, idx) => {
    if (sizesNuevos.has(vp.size.toLowerCase())) return;
    // Evitar duplicar historial cuando solo se renombró una fila en su mismo lugar
    const reemplazoMismaPos = variantesNuevas[idx];
    const esRenombreEnSitio =
      variantesPrevias.length === variantesNuevas.length &&
      reemplazoMismaPos &&
      !sizesPrevios.has(reemplazoMismaPos.size.toLowerCase()) &&
      reemplazoMismaPos.priceCop === vp.priceCop &&
      reemplazoMismaPos.dimensions === vp.dimensions;
    if (esRenombreEnSitio) return;

    nuevosRegistros.push({
      id: `var-del-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      deletedAt: ahoraIso,
      variante: {
        ...vp,
        ...(vp.stockByColor ? { stockByColor: { ...vp.stockByColor } } : {}),
      },
    });
  });

  if (nuevosRegistros.length > 0) {
    const existentes = Array.isArray(matera.variantesEliminadas)
      ? matera.variantesEliminadas
      : [];
    matera.variantesEliminadas = [...nuevosRegistros, ...existentes].slice(0, 20);
  }
}

materasRutas.get('/materas', (_req, res) => {
  const activas = leerMateras()
    .filter((m) => !m.deletedAt && !m.purgedAt && m.isActive !== false)
    .map(sanitizarMateraPublica);
  res.json(activas);
});

materasRutas.post('/materas', verificarToken, async (req, res) => {
  let archivos: ArchivosSubidosMatera;
  try {
    archivos = await ejecutarSubidaArchivos(req, res);
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error al procesar archivos.' });
    return;
  }

  const { archivoStl, archivosFotos } = obtenerArchivosPlanos(archivos);

  const {
    nombre,
    descripcion,
    precio,
    stock,
    descuentoActivo,
    porcentajeDescuento,
    color,
    coloresDisponibles,
    categoria,
    acabado,
    dimensiones,
    pesoKg,
    variantes,
    tiempoFabricacionDias,
    geometryType,
    imagenesConservar,
    ordenImagenes,
  } = (req.body || {}) as Record<string, string | undefined>;

  if (!nombre?.trim() || precio === undefined) {
    limpiarArchivosSubidos(archivoStl, archivosFotos);
    res.status(400).json({ error: 'El nombre y el precio son obligatorios.' });
    return;
  }

  const precioNumero = Math.round(Number(precio));
  if (!Number.isFinite(precioNumero) || precioNumero < 0) {
    limpiarArchivosSubidos(archivoStl, archivosFotos);
    res.status(400).json({ error: 'El precio debe ser un número entero válido en COP.' });
    return;
  }

  let stockNumero = 1;
  if (stock !== undefined && stock !== '') {
    const candidatoStock = Number(stock);
    if (!Number.isFinite(candidatoStock) || candidatoStock < 0) {
      limpiarArchivosSubidos(archivoStl, archivosFotos);
      res.status(400).json({ error: 'El stock debe ser un número entero mayor o igual a 0.' });
      return;
    }
    stockNumero = Math.floor(candidatoStock);
  }

  const porcentajeRaw = porcentajeDescuento !== undefined ? Number(porcentajeDescuento) : 0;
  if (porcentajeDescuento !== undefined && porcentajeDescuento !== '' && (!Number.isFinite(porcentajeRaw) || porcentajeRaw < 0 || porcentajeRaw > 90)) {
    limpiarArchivosSubidos(archivoStl, archivosFotos);
    res.status(400).json({ error: 'El porcentaje de descuento debe estar entre 0% y 90%.' });
    return;
  }
  const porcentajeNormalizado = normalizarPorcentajeDescuento(porcentajeRaw);
  const descuentoFinalActivo = tieneDescuentoActivo(parsearBooleano(descuentoActivo), porcentajeNormalizado);
  const porcentajeFinal = descuentoFinalActivo ? porcentajeNormalizado : 0;

  const ahora = Date.now();
  const tipoGeometriaSolicitado =
    geometryType && GEOMETRIAS_VALIDAS.has(geometryType as TipoGeometria)
      ? (geometryType as TipoGeometria)
      : 'cylinder';
  const tipoGeometriaFinal: TipoGeometria = archivoStl
    ? 'stl'
    : tipoGeometriaSolicitado === 'stl'
      ? 'cylinder'
      : tipoGeometriaSolicitado;

  const urlsExternas = (
    imagenesConservar ? parsearArregloStrings(imagenesConservar) || [] : []
  ).filter((u) => esUrlImagenPermitida(u));
  const ordenCrear = ordenImagenes ? parsearOrdenImagenes(ordenImagenes) : null;

  let imagenes: string[] = [];
  let imagenesUrls: string[] = [];

  if (ordenCrear && ordenCrear.length > 0) {
    for (const paso of ordenCrear) {
      if (paso.tipo === 'existente' && urlsExternas.includes(paso.url)) {
        imagenesUrls.push(paso.url);
        imagenes.push(path.basename(paso.url.split('?')[0]));
      } else if (paso.tipo === 'nueva') {
        const archivo = archivosFotos[paso.indice];
        if (archivo) {
          imagenes.push(archivo.filename);
          imagenesUrls.push(`/uploads/${archivo.filename}`);
        }
      }
    }
  } else {
    imagenes = [
      ...urlsExternas.map((u) => path.basename(u.split('?')[0])),
      ...archivosFotos.map((f) => f.filename),
    ];
    imagenesUrls = [...urlsExternas, ...archivosFotos.map((f) => `/uploads/${f.filename}`)];
  }
  const referencia = archivoStl
    ? `STL-${ahora.toString().slice(-4)}`
    : `CR-${ahora.toString().slice(-3)}`;

  const coloresSolicitadosRaw =
    coloresDisponibles !== undefined ? parsearArregloStrings(coloresDisponibles) : null;
  const coloresFinales =
    coloresSolicitadosRaw !== null
      ? normalizarColoresDisponibles(coloresSolicitadosRaw)
      : null;
  if (coloresSolicitadosRaw !== null && !coloresFinales) {
    limpiarArchivosSubidos(archivoStl, archivosFotos);
    res.status(400).json({ error: 'Selecciona al menos un color disponible para la matera.' });
    return;
  }

  const pesoNumero = pesoKg ? parseFloat(pesoKg) : 8.2;
  const variantesCustom = normalizarVariantesPersonalizadas(
    parsearVariantes(variantes),
    precioNumero,
    dimensiones?.trim(),
    Number.isFinite(pesoNumero) ? pesoNumero : 8.2,
    stockNumero,
    coloresFinales ?? undefined
  );
  if (variantes !== undefined && variantes !== '' && !variantesCustom) {
    limpiarArchivosSubidos(archivoStl, archivosFotos);
    res.status(400).json({ error: 'Debes definir al menos una medida o talla válida.' });
    return;
  }

  const listaColoresFinal =
    coloresFinales ??
    (variantesCustom && variantesCustom.some((v) => v.stockByColor && Object.keys(v.stockByColor).length > 0)
      ? derivarColoresDesdeVariantes(variantesCustom, color)
      : [...TODOS_LOS_IDS_COLORES]);
  const colorPrincipalFinal = obtenerAcabadoInicial(listaColoresFinal, color).hex;
  const colorPrincipalId = obtenerAcabadoPorHex(colorPrincipalFinal).id;

  const variantesFinales = asegurarStockPorColorEnVariantes(
    variantesCustom ?? construirVariantesDesdePrecioBase(precioNumero, undefined, stockNumero),
    listaColoresFinal,
    colorPrincipalId
  );
  const variantePrincipal = obtenerVariantePrincipal(variantesFinales);
  const stockTotalFinal = calcularStockTotalVariantes(variantesFinales, stockNumero);
  const resumenDescuento = resumirDescuentoProducto(
    variantesFinales,
    descuentoFinalActivo,
    porcentajeFinal
  );

  const nuevaMatera: Matera = {
    id: `mat-${ahora}`,
    storeId: ID_TIENDA_PRINCIPAL,
    sku: referencia,
    referencia,
    slug: generarSlugProducto(nombre.trim(), String(ahora).slice(-4)),
    nombre: nombre.trim(),
    descripcion: descripcion?.trim() || 'Matera en concreto UHPC disponible para despacho.',
    precio: variantePrincipal ? variantePrincipal.priceCop : precioNumero,
    descuentoActivo: resumenDescuento.discountActive,
    porcentajeDescuento: resumenDescuento.discountPercent,
    color: colorPrincipalFinal,
    coloresDisponibles: listaColoresFinal,
    categoria: categoria?.trim() || (archivoStl ? 'Personalizados STL' : 'Serie Monolítica'),
    acabado: acabado || 'Sellado Mate Suizo',
    dimensiones: variantePrincipal?.dimensions || dimensiones?.trim() || 'Ø 26 × H 30 cm',
    pesoKg: variantePrincipal?.weightKg ?? (Number.isFinite(pesoNumero) ? pesoNumero : 8.2),
    bajoPedido: false,
    tiempoFabricacionDias: tiempoFabricacionDias ? parseInt(tiempoFabricacionDias, 10) : 3,
    stock: stockTotalFinal,
    isActive: true,
    deletedAt: null,
    geometryType: tipoGeometriaFinal,
    esBaseCatalogo: false,
    variantes: variantesFinales,
    archivo: archivoStl?.filename,
    archivoUrl: archivoStl ? `/uploads/${archivoStl.filename}` : undefined,
    imagen: imagenes[0],
    imagenUrl: imagenesUrls[0],
    imagenes,
    imagenesUrls,
    creadoEn: new Date(ahora).toISOString(),
  };

  const materas = leerMateras();
  materas.push(nuevaMatera);
  guardarMateras(materas);

  res.status(201).json({
    mensaje: 'Matera registrada correctamente.',
    matera: sanitizarMateraPublica(nuevaMatera),
  });
});

materasRutas.patch('/materas/:id', verificarToken, async (req, res) => {
  let archivos: ArchivosSubidosMatera = {};
  if (req.is('multipart/form-data')) {
    try {
      archivos = await ejecutarSubidaArchivos(req, res);
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Error al procesar archivos.' });
      return;
    }
  }

  const { archivoStl, archivosFotos } = obtenerArchivosPlanos(archivos);
  const { id } = req.params;
  const materas = leerMateras();
  const indice = materas.findIndex((m) => m.id === id && !m.deletedAt && !m.purgedAt);

  if (indice === -1) {
    limpiarArchivosSubidos(archivoStl, archivosFotos);
    res.status(404).json({ error: 'Matera no encontrada.' });
    return;
  }

  const cuerpo = (req.body || {}) as Record<string, unknown>;
  const matera = materas[indice];

  if (typeof cuerpo.nombre === 'string' && cuerpo.nombre.trim()) {
    matera.nombre = cuerpo.nombre.trim();
  }
  if (typeof cuerpo.descripcion === 'string') {
    matera.descripcion = cuerpo.descripcion.trim();
  }
  if (typeof cuerpo.color === 'string' && cuerpo.color.trim()) {
    matera.color = cuerpo.color.trim();
  }
  if (cuerpo.coloresDisponibles !== undefined) {
    const listaColores = parsearArregloStrings(cuerpo.coloresDisponibles);
    const coloresValidados = normalizarColoresDisponibles(listaColores);
    if (!coloresValidados) {
      limpiarArchivosSubidos(archivoStl, archivosFotos);
      res.status(400).json({ error: 'Selecciona al menos un color disponible para la matera.' });
      return;
    }
    matera.coloresDisponibles = coloresValidados;
    matera.color = obtenerAcabadoInicial(coloresValidados, matera.color).hex;
  } else if (matera.coloresDisponibles && matera.coloresDisponibles.length > 0) {
    matera.color = obtenerAcabadoInicial(matera.coloresDisponibles, matera.color).hex;
  }
  if (typeof cuerpo.categoria === 'string' && cuerpo.categoria.trim()) {
    matera.categoria = cuerpo.categoria.trim();
  }
  if (typeof cuerpo.dimensiones === 'string' && cuerpo.dimensiones.trim()) {
    matera.dimensiones = cuerpo.dimensiones.trim();
  }
  if (cuerpo.pesoKg !== undefined && cuerpo.pesoKg !== '') {
    const pesoNum = parseFloat(String(cuerpo.pesoKg));
    if (Number.isFinite(pesoNum) && pesoNum > 0) {
      matera.pesoKg = Math.round(pesoNum * 10) / 10;
    }
  }
  if (cuerpo.isActive !== undefined) {
    matera.isActive = cuerpo.isActive !== false && cuerpo.isActive !== 'false';
  }
  matera.bajoPedido = false;

  let stockSolicitado: number | undefined;
  if (cuerpo.stock !== undefined && cuerpo.stock !== '') {
    const nuevoStock = Number(cuerpo.stock);
    if (!Number.isFinite(nuevoStock) || nuevoStock < 0) {
      limpiarArchivosSubidos(archivoStl, archivosFotos);
      res.status(400).json({ error: 'El stock debe ser un número entero mayor o igual a 0.' });
      return;
    }
    stockSolicitado = Math.floor(nuevoStock);
  }

  if (cuerpo.descuentoActivo !== undefined || cuerpo.porcentajeDescuento !== undefined) {
    const activoSolicitado =
      cuerpo.descuentoActivo !== undefined
        ? parsearBooleano(cuerpo.descuentoActivo)
        : Boolean(matera.descuentoActivo);

    let porcentajeSolicitado = normalizarPorcentajeDescuento(matera.porcentajeDescuento);
    if (cuerpo.porcentajeDescuento !== undefined && cuerpo.porcentajeDescuento !== '') {
      const candidatoPct = Number(cuerpo.porcentajeDescuento);
      if (!Number.isFinite(candidatoPct) || candidatoPct < 0 || candidatoPct > 90) {
        limpiarArchivosSubidos(archivoStl, archivosFotos);
        res.status(400).json({ error: 'El porcentaje de descuento debe estar entre 0% y 90%.' });
        return;
      }
      porcentajeSolicitado = normalizarPorcentajeDescuento(candidatoPct);
    }

    if (!activoSolicitado) {
      matera.descuentoActivo = false;
      matera.porcentajeDescuento = 0;
    } else {
      if (porcentajeSolicitado < 1 || porcentajeSolicitado > 90) {
        limpiarArchivosSubidos(archivoStl, archivosFotos);
        res.status(400).json({ error: 'Para activar una promoción indica un porcentaje entre 1% y 90%.' });
        return;
      }
      matera.descuentoActivo = true;
      matera.porcentajeDescuento = porcentajeSolicitado;
    }
  }

  const tieneColoresExplicitos = cuerpo.coloresDisponibles !== undefined;
  let coloresActualizados =
    matera.coloresDisponibles && matera.coloresDisponibles.length > 0
      ? matera.coloresDisponibles
      : [...TODOS_LOS_IDS_COLORES];
  let colorInicialId = obtenerAcabadoPorHex(matera.color).id;

  const tieneVariantesEnCuerpo = cuerpo.variantes !== undefined && cuerpo.variantes !== '';
  const variantesPreviasParaHistorial: OpcionVarianteProducto[] =
    tieneVariantesEnCuerpo && Array.isArray(matera.variantes)
      ? matera.variantes.map((v) => ({
          ...v,
          ...(v.stockByColor ? { stockByColor: { ...v.stockByColor } } : {}),
        }))
      : [];
  const variantesExplicitasRaw = tieneVariantesEnCuerpo ? parsearVariantes(cuerpo.variantes) : null;
  const variantesNormalizadas = tieneVariantesEnCuerpo
    ? normalizarVariantesPersonalizadas(
        variantesExplicitasRaw,
        cuerpo.precio !== undefined ? Math.round(Number(cuerpo.precio)) : matera.precio,
        matera.dimensiones,
        matera.pesoKg,
        stockSolicitado ?? matera.stock ?? 0,
        tieneColoresExplicitos ? coloresActualizados : undefined
      )
    : null;

  if (tieneVariantesEnCuerpo && !variantesNormalizadas) {
    limpiarArchivosSubidos(archivoStl, archivosFotos);
    res.status(400).json({ error: 'Debes definir al menos una medida o talla válida.' });
    return;
  }

  if (
    variantesNormalizadas &&
    !tieneColoresExplicitos &&
    variantesNormalizadas.some((v) => v.stockByColor && Object.keys(v.stockByColor).length > 0)
  ) {
    coloresActualizados = derivarColoresDesdeVariantes(variantesNormalizadas, matera.color);
    matera.coloresDisponibles = coloresActualizados;
    matera.color = obtenerAcabadoInicial(coloresActualizados, matera.color).hex;
    colorInicialId = obtenerAcabadoPorHex(matera.color).id;
  }

  if (cuerpo.precio !== undefined) {
    const nuevoPrecio = Math.round(Number(cuerpo.precio));
    if (!Number.isFinite(nuevoPrecio) || nuevoPrecio < 0) {
      limpiarArchivosSubidos(archivoStl, archivosFotos);
      res.status(400).json({ error: 'El precio debe ser un número entero válido en COP.' });
      return;
    }
    const precioAnterior = matera.precio;
    if (variantesNormalizadas) {
      matera.variantes = asegurarStockPorColorEnVariantes(
        variantesNormalizadas,
        coloresActualizados,
        colorInicialId,
        false
      );
      const varPrincipal = obtenerVariantePrincipal(matera.variantes);
      matera.precio = varPrincipal ? varPrincipal.priceCop : nuevoPrecio;
      if (varPrincipal) {
        matera.dimensiones = varPrincipal.dimensions;
        matera.pesoKg = varPrincipal.weightKg;
      }
    } else {
      matera.precio = nuevoPrecio;
      const baseVariantes =
        matera.variantes && matera.variantes.length > 0
          ? recalcularPreciosVariantesExistentes(matera.variantes, nuevoPrecio, precioAnterior)
          : construirVariantesDesdePrecioBase(nuevoPrecio, undefined, stockSolicitado ?? matera.stock ?? 0);
      matera.variantes = asegurarStockPorColorEnVariantes(
        baseVariantes,
        coloresActualizados,
        colorInicialId,
        true
      );
    }
  } else if (variantesNormalizadas) {
    matera.variantes = asegurarStockPorColorEnVariantes(
      variantesNormalizadas,
      coloresActualizados,
      colorInicialId,
      false
    );
    const varPrincipal = obtenerVariantePrincipal(matera.variantes);
    if (varPrincipal) {
      matera.precio = varPrincipal.priceCop;
      matera.dimensiones = varPrincipal.dimensions;
      matera.pesoKg = varPrincipal.weightKg;
    }
  }

  if (matera.variantes && matera.variantes.length > 0) {
    if (
      variantesNormalizadas &&
      matera.variantes.some((v) => typeof v.discountActive === 'boolean')
    ) {
      const resumenDesc = resumirDescuentoProducto(
        matera.variantes,
        matera.descuentoActivo,
        matera.porcentajeDescuento
      );
      matera.descuentoActivo = resumenDesc.discountActive;
      matera.porcentajeDescuento = resumenDesc.discountPercent;
    } else if (
      !tieneVariantesEnCuerpo &&
      (cuerpo.descuentoActivo !== undefined || cuerpo.porcentajeDescuento !== undefined)
    ) {
      matera.variantes = matera.variantes.map((v) =>
        typeof v.discountActive === 'boolean'
          ? {
              ...v,
              discountActive: Boolean(matera.descuentoActivo),
              discountPercent: matera.descuentoActivo ? matera.porcentajeDescuento || 0 : 0,
            }
          : v
      );
    }
  }

  if (variantesNormalizadas) {
    matera.stock = calcularStockTotalVariantes(matera.variantes, stockSolicitado ?? 0);
  } else if (stockSolicitado !== undefined) {
    matera.stock = stockSolicitado;
    if (matera.variantes && matera.variantes.length > 0) {
      const redistribuidas = distribuirStockEnVariantes(matera.variantes, stockSolicitado);
      matera.variantes = redistribuidas.map((v) => ({
        ...v,
        stockByColor: distribuirStockEnColores(v.stock ?? 0, coloresActualizados, colorInicialId),
      }));
    }
  } else if (matera.variantes && matera.variantes.length > 0) {
    if (cuerpo.coloresDisponibles !== undefined) {
      matera.variantes = asegurarStockPorColorEnVariantes(
        matera.variantes,
        coloresActualizados,
        colorInicialId,
        true
      );
    }
    matera.stock = calcularStockTotalVariantes(matera.variantes, matera.stock ?? 0);
  }

  if (variantesNormalizadas && matera.variantes) {
    registrarTamanosEliminados(matera, variantesPreviasParaHistorial, matera.variantes);
  }

  // Gestión de fotos existentes + nuevas fotos múltiples (sin límite y respetando orden)
  const { archivos: fotosPrevias, urls: urlsPrevias } = normalizarListaFotos(matera);
  const mapaPrevias = new Map<string, string>();
  const setUrlsPreviasValidas = new Set<string>(urlsPrevias);
  urlsPrevias.forEach((url, idx) => {
    const nombreArchivo = fotosPrevias[idx];
    if (nombreArchivo) {
      mapaPrevias.set(url, nombreArchivo);
    }
  });

  const ordenSolicitado =
    cuerpo.ordenImagenes !== undefined ? parsearOrdenImagenes(cuerpo.ordenImagenes) : null;
  const conservarSolicitadas =
    cuerpo.imagenesConservar !== undefined ? parsearArregloStrings(cuerpo.imagenesConservar) : null;

  const imagenesFinales: string[] = [];
  const urlsFinales: string[] = [];

  if (ordenSolicitado !== null) {
    const urlsConservadasSet = new Set<string>();
    const indicesNuevosUsados = new Set<number>();

    for (const item of ordenSolicitado) {
      if (item.tipo === 'existente') {
        if (setUrlsPreviasValidas.has(item.url) && !urlsConservadasSet.has(item.url)) {
          urlsConservadasSet.add(item.url);
          urlsFinales.push(item.url);
          const nombreArchivo = mapaPrevias.get(item.url);
          if (nombreArchivo) imagenesFinales.push(nombreArchivo);
        }
      } else if (item.indice < archivosFotos.length && !indicesNuevosUsados.has(item.indice)) {
        indicesNuevosUsados.add(item.indice);
        const archivo = archivosFotos[item.indice];
        imagenesFinales.push(archivo.filename);
        urlsFinales.push(`/uploads/${archivo.filename}`);
      }
    }

    archivosFotos.forEach((archivo, idx) => {
      if (!indicesNuevosUsados.has(idx)) {
        imagenesFinales.push(archivo.filename);
        urlsFinales.push(`/uploads/${archivo.filename}`);
      }
    });

    urlsPrevias.forEach((url, idx) => {
      if (!urlsConservadasSet.has(url)) {
        const nombreArchivo = fotosPrevias[idx];
        if (nombreArchivo) eliminarArchivoSubidoSiEsUpload(nombreArchivo, url);
      }
    });
  } else if (conservarSolicitadas !== null) {
    const urlsConservadasSet = new Set<string>();

    for (const url of conservarSolicitadas) {
      if (setUrlsPreviasValidas.has(url) && !urlsConservadasSet.has(url)) {
        urlsConservadasSet.add(url);
        urlsFinales.push(url);
        const nombreArchivo = mapaPrevias.get(url);
        if (nombreArchivo) imagenesFinales.push(nombreArchivo);
      }
    }

    urlsPrevias.forEach((url, idx) => {
      if (!urlsConservadasSet.has(url)) {
        const nombreArchivo = fotosPrevias[idx];
        if (nombreArchivo) eliminarArchivoSubidoSiEsUpload(nombreArchivo, url);
      }
    });

    for (const archivo of archivosFotos) {
      imagenesFinales.push(archivo.filename);
      urlsFinales.push(`/uploads/${archivo.filename}`);
    }
  } else {
    imagenesFinales.push(...fotosPrevias, ...archivosFotos.map((f) => f.filename));
    urlsFinales.push(...urlsPrevias, ...archivosFotos.map((f) => `/uploads/${f.filename}`));
  }

  matera.imagenes = imagenesFinales;
  matera.imagenesUrls = urlsFinales;
  matera.imagen = imagenesFinales[0];
  matera.imagenUrl = urlsFinales[0];

  // Gestión de archivo .STL
  if (archivoStl) {
    eliminarArchivoSubidoSiEsUpload(matera.archivo, matera.archivoUrl);
    matera.archivo = archivoStl.filename;
    matera.archivoUrl = `/uploads/${archivoStl.filename}`;
    matera.geometryType = 'stl';
  } else if (cuerpo.eliminarStl === true || cuerpo.eliminarStl === 'true') {
    eliminarArchivoSubidoSiEsUpload(matera.archivo, matera.archivoUrl);
    matera.archivo = undefined;
    matera.archivoUrl = undefined;
    if (matera.geometryType === 'stl') {
      matera.geometryType = 'cylinder';
    }
  }

  guardarMateras(materas);
  res.json({ mensaje: 'Matera actualizada.', matera: sanitizarMateraPublica(matera) });
});

materasRutas.delete('/materas', verificarToken, (_req, res) => {
  const materas = leerMateras();
  const ahoraIso = new Date().toISOString();
  let totalEliminadas = 0;

  for (const matera of materas) {
    if (matera.esBaseCatalogo || matera.deletedAt || matera.purgedAt) {
      continue;
    }
    totalEliminadas += 1;
    matera.deletedAt = ahoraIso;
    matera.isActive = false;
  }

  guardarMateras(materas);
  res.json({
    mensaje: `Se movieron ${totalEliminadas} modelos personalizados al historial de eliminados.`,
    deletedCount: totalEliminadas,
  });
});

materasRutas.delete('/materas/:id', verificarToken, (req, res) => {
  const { id } = req.params;
  const materas = leerMateras();
  const indice = materas.findIndex((m) => m.id === id && !m.deletedAt && !m.purgedAt);

  if (indice === -1) {
    res.status(404).json({ error: 'Matera no encontrada.' });
    return;
  }

  const matera = materas[indice];
  matera.deletedAt = new Date().toISOString();
  matera.isActive = false;

  guardarMateras(materas);
  res.json({
    mensaje: `Matera "${matera.nombre}" movida al historial de eliminados.`,
    matera: sanitizarMateraPublica(matera),
  });
});

materasRutas.get('/admin/historial-eliminados', verificarToken, (_req, res) => {
  const materas = leerMateras();

  const materasEliminadas = materas
    .filter((m) => Boolean(m.deletedAt) && !m.purgedAt)
    .sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || ''))
    .map(sanitizarMateraPublica);

  const tamanosEliminados = materas
    .filter((m) => !m.deletedAt && !m.purgedAt && Array.isArray(m.variantesEliminadas) && m.variantesEliminadas.length > 0)
    .flatMap((m) =>
      (m.variantesEliminadas || []).map((reg) => ({
        id: reg.id,
        materaId: m.id,
        materaNombre: m.nombre,
        materaReferencia: m.referencia || m.sku || m.id.toUpperCase(),
        deletedAt: reg.deletedAt,
        variante: reg.variante,
      }))
    )
    .sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || ''));

  res.json({ materasEliminadas, tamanosEliminados });
});

materasRutas.post('/admin/materas/:id/restaurar', verificarToken, (req, res) => {
  const { id } = req.params;
  const materas = leerMateras();
  const matera = materas.find((m) => m.id === id && Boolean(m.deletedAt) && !m.purgedAt);

  if (!matera) {
    res.status(404).json({ error: 'No se encontró la matera eliminada en el historial.' });
    return;
  }

  matera.deletedAt = null;
  matera.isActive = true;
  if (matera.variantes && matera.variantes.length > 0) {
    matera.stock = calcularStockTotalVariantes(matera.variantes, matera.stock ?? 0);
  }

  guardarMateras(materas);
  res.json({
    mensaje: `Matera "${matera.nombre}" restaurada en el catálogo.`,
    matera: sanitizarMateraPublica(matera),
  });
});

materasRutas.delete('/admin/materas/:id/permanente', verificarToken, (req, res) => {
  const { id } = req.params;
  const materas = leerMateras();
  const indice = materas.findIndex((m) => m.id === id && Boolean(m.deletedAt) && !m.purgedAt);

  if (indice === -1) {
    res.status(404).json({ error: 'No se encontró la matera en el historial de eliminados.' });
    return;
  }

  const matera = materas[indice];
  eliminarArchivoSubidoSiEsUpload(matera.archivo, matera.archivoUrl);
  const { archivos, urls } = normalizarListaFotos(matera);
  archivos.forEach((img, idx) => eliminarArchivoSubidoSiEsUpload(img, urls[idx]));
  if (matera.imagen) eliminarArchivoSubido(matera.imagen);

  if (matera.esBaseCatalogo) {
    const ahoraIso = new Date().toISOString();
    matera.deletedAt = ahoraIso;
    matera.purgedAt = ahoraIso;
    matera.isActive = false;
    matera.archivo = undefined;
    matera.archivoUrl = undefined;
    matera.imagen = undefined;
    matera.imagenUrl = undefined;
    matera.imagenes = [];
    matera.imagenesUrls = [];
    matera.variantesEliminadas = [];
  } else {
    materas.splice(indice, 1);
  }

  guardarMateras(materas);
  res.json({ mensaje: `Matera "${matera.nombre}" eliminada definitivamente.` });
});

materasRutas.post('/admin/materas/:materaId/tamanos/:registroId/restaurar', verificarToken, (req, res) => {
  const { materaId, registroId } = req.params;
  const materas = leerMateras();
  const matera = materas.find((m) => m.id === materaId && !m.deletedAt && !m.purgedAt);

  if (!matera) {
    res.status(404).json({ error: 'La matera asociada ya no está activa en el catálogo.' });
    return;
  }

  const historial = matera.variantesEliminadas || [];
  const idxReg = historial.findIndex((r) => r.id === registroId);
  if (idxReg === -1) {
    res.status(404).json({ error: 'No se encontró ese tamaño eliminado en el historial.' });
    return;
  }

  const actuales = Array.isArray(matera.variantes) ? [...matera.variantes] : [];
  if (actuales.length >= 12) {
    res.status(400).json({
      error: `"${matera.nombre}" ya alcanzó el máximo de 12 tamaños activos. Elimina alguno antes de restaurar.`,
    });
    return;
  }

  const registro = historial[idxReg];
  const existenteSet = new Set(actuales.map((v) => v.size.toLowerCase()));
  let nombreRestaurado = registro.variante.size;
  if (existenteSet.has(nombreRestaurado.toLowerCase())) {
    let sufijo = 2;
    let candidato = `${nombreRestaurado} (rest.)`;
    while (existenteSet.has(candidato.toLowerCase())) {
      candidato = `${nombreRestaurado} (${sufijo})`;
      sufijo += 1;
    }
    nombreRestaurado = candidato.slice(0, 28);
  }

  const varianteRestaurada: OpcionVarianteProducto = {
    ...registro.variante,
    size: nombreRestaurado,
    label: nombreRestaurado === 'UNICA' ? 'Medida única' : registro.variante.label || nombreRestaurado,
    skuSuffix: generarSufijoSkuTalla(nombreRestaurado),
    ...(registro.variante.stockByColor
      ? { stockByColor: { ...registro.variante.stockByColor } }
      : {}),
  };
  varianteRestaurada.stock = obtenerStockVariante(varianteRestaurada, 0);

  actuales.push(varianteRestaurada);
  matera.variantes = actuales;
  matera.variantesEliminadas = historial.filter((r) => r.id !== registroId);
  matera.stock = calcularStockTotalVariantes(matera.variantes, 0);

  if (matera.variantes.some((v) => v.stockByColor && Object.keys(v.stockByColor).length > 0)) {
    matera.coloresDisponibles = derivarColoresDesdeVariantes(matera.variantes, matera.color);
    matera.color = obtenerAcabadoInicial(matera.coloresDisponibles, matera.color).hex;
  }
  const resumenDesc = resumirDescuentoProducto(
    matera.variantes,
    matera.descuentoActivo,
    matera.porcentajeDescuento
  );
  matera.descuentoActivo = resumenDesc.discountActive;
  matera.porcentajeDescuento = resumenDesc.discountPercent;

  guardarMateras(materas);
  res.json({
    mensaje: `Tamaño "${nombreRestaurado}" restaurado en "${matera.nombre}".`,
    matera: sanitizarMateraPublica(matera),
  });
});

materasRutas.delete('/admin/materas/:materaId/tamanos/:registroId', verificarToken, (req, res) => {
  const { materaId, registroId } = req.params;
  const materas = leerMateras();
  const matera = materas.find((m) => m.id === materaId && !m.purgedAt);

  if (!matera || !Array.isArray(matera.variantesEliminadas)) {
    res.status(404).json({ error: 'Registro no encontrado en el historial.' });
    return;
  }

  const antes = matera.variantesEliminadas.length;
  matera.variantesEliminadas = matera.variantesEliminadas.filter((r) => r.id !== registroId);
  if (matera.variantesEliminadas.length === antes) {
    res.status(404).json({ error: 'Registro no encontrado en el historial.' });
    return;
  }

  guardarMateras(materas);
  res.json({ mensaje: 'Tamaño descartado del historial.' });
});

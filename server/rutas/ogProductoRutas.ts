import { Router } from 'express';
import {
  calcularPrecioConDescuento,
  coincideSlugProducto,
  construirVariantesDesdePrecioBase,
  formatearEtiquetaTalla,
  generarSlugProducto,
  obtenerAcabadosDisponibles,
  obtenerDescuentoVariante,
  obtenerPrimerAcabadoDisponibleEnVariante,
  obtenerPrimeraVarianteDisponible,
  obtenerStockPorColor,
  obtenerVariantePrincipal,
  resolverIdAcabado,
} from '../../compartido/catalogo.js';
import { URL_PUBLICA_SITIO } from '../configuracion/entorno.js';
import { leerMateras } from '../datos/almacenJson.js';

export const ogProductoRutas = Router();

function escaparHtml(valor: unknown): string {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolverImagenAbsoluta(rutaCruda: string | undefined, baseSitio: string): string {
  const limpia = (rutaCruda || '').trim();
  if (/^https?:\/\//i.test(limpia)) return limpia;
  if (limpia.startsWith('/')) return `${baseSitio}${limpia}`;
  return `${baseSitio}/hero-materas.jpg`;
}

function construirHtmlOgGeneral(baseSitio: string, urlActual: string): string {
  const titulo = 'CRUDA — Concreto como Expresión de Diseño | Materas de Concreto';
  const descripcion =
    'Materas geométricas en concreto UHPC de ultra alto desempeño diseñadas y fabricadas en Colombia.';
  const imagen = `${baseSitio}/hero-materas.jpg`;

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>${escaparHtml(titulo)}</title>
    <meta name="description" content="${escaparHtml(descripcion)}" />
    <link rel="canonical" href="${escaparHtml(urlActual)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="CRUDA" />
    <meta property="og:locale" content="es_CO" />
    <meta property="og:title" content="${escaparHtml(titulo)}" />
    <meta property="og:description" content="${escaparHtml(descripcion)}" />
    <meta property="og:url" content="${escaparHtml(urlActual)}" />
    <meta property="og:image" content="${escaparHtml(imagen)}" />
    <meta property="og:image:alt" content="Colección de materas en concreto CRUDA" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escaparHtml(titulo)}" />
    <meta name="twitter:description" content="${escaparHtml(descripcion)}" />
    <meta name="twitter:image" content="${escaparHtml(imagen)}" />
  </head>
  <body>
    <main>
      <h1>${escaparHtml(titulo)}</h1>
      <p>${escaparHtml(descripcion)}</p>
    </main>
  </body>
</html>`;
}

ogProductoRutas.get(['/producto/:slug', '/api/og/producto/:slug'], (req, res) => {
  const slugParam = String(req.params.slug || '').trim();
  const tallaQuery = typeof req.query.talla === 'string' ? req.query.talla.trim() : '';
  const colorQuery = typeof req.query.color === 'string' ? req.query.color.trim() : '';

  const baseSitio = URL_PUBLICA_SITIO || 'https://cruda-kappa.vercel.app';
  const materasActivas = leerMateras().filter(
    (m) => m.isActive !== false && !m.deletedAt && !m.purgedAt
  );
  const matera = materasActivas.find((m) => coincideSlugProducto(m, slugParam));

  if (!matera) {
    res
      .status(404)
      .setHeader('Content-Type', 'text/html; charset=utf-8')
      .send(construirHtmlOgGeneral(baseSitio, `${baseSitio}/`));
    return;
  }

  const stockFallback = Math.max(0, Math.floor(Number(matera.stock ?? 0)));
  const variantes =
    Array.isArray(matera.variantes) && matera.variantes.length > 0
      ? matera.variantes
      : construirVariantesDesdePrecioBase(matera.precio || 45000, undefined, stockFallback);

  const tallaBuscada = tallaQuery.toLowerCase();
  const variante =
    (tallaBuscada
      ? variantes.find(
          (v) =>
            v.size.toLowerCase() === tallaBuscada ||
            v.skuSuffix.toLowerCase() === tallaBuscada
        )
      : undefined) ||
    obtenerPrimeraVarianteDisponible(variantes) ||
    obtenerVariantePrincipal(variantes) ||
    variantes[0];

  const acabadosDisponibles = obtenerAcabadosDisponibles(
    matera.coloresDisponibles,
    matera.color
  );
  const idColorResuelto = colorQuery ? resolverIdAcabado(colorQuery) : null;
  const acabado =
    (colorQuery
      ? acabadosDisponibles.find(
          (c) =>
            c.id.toLowerCase() === (idColorResuelto || colorQuery).toLowerCase() ||
            c.name.toLowerCase() === colorQuery.toLowerCase()
        )
      : undefined) ||
    obtenerPrimerAcabadoDisponibleEnVariante(
      variante,
      acabadosDisponibles,
      matera.color
    );

  const stockDisponible = obtenerStockPorColor(variante, acabado.id, stockFallback);
  const { activo: descActivo, porcentaje: descPct } = obtenerDescuentoVariante(
    variante,
    matera.descuentoActivo,
    matera.porcentajeDescuento
  );
  const tienePromo = stockDisponible > 0 && descActivo;
  const precioOriginal = (variante?.priceCop ?? matera.precio ?? 45000) + acabado.surchargeCop;
  const precioFinal = calcularPrecioConDescuento(
    precioOriginal,
    tienePromo,
    tienePromo ? descPct : 0
  );

  const slugCanonico = matera.slug || generarSlugProducto(matera.nombre, matera.id.slice(-4));
  const urlCanonica = `${baseSitio}/producto/${encodeURIComponent(slugCanonico)}`;
  const paramsOg = new URLSearchParams();
  if (tallaQuery) paramsOg.set('talla', variante.size);
  if (colorQuery) paramsOg.set('color', acabado.id);
  const qsOg = paramsOg.toString();
  const urlOg = qsOg ? `${urlCanonica}?${qsOg}` : urlCanonica;

  const rutaImagen =
    (Array.isArray(matera.imagenesUrls) && matera.imagenesUrls[0]) || matera.imagenUrl;
  const imagenAbsoluta = resolverImagenAbsoluta(rutaImagen, baseSitio);

  const precioFormateado = precioFinal.toLocaleString('es-CO');
  const titulo = `${matera.nombre} — $${precioFormateado} COP | CRUDA`;
  const etiquetaTalla = variante ? formatearEtiquetaTalla(variante.size) : '';
  const detalleVariante = [etiquetaTalla, acabado.name, variante?.dimensions]
    .filter(Boolean)
    .join(' · ');
  const descripcionBase = (matera.descripcion || '').trim();
  const descripcion = [detalleVariante, descripcionBase]
    .filter(Boolean)
    .join(' — ')
    .slice(0, 220);

  const disponibilidadOg = stockDisponible > 0 ? 'in stock' : 'out of stock';
  const disponibilidadSchema =
    stockDisponible > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: matera.nombre,
    description: descripcionBase || descripcion,
    image: [imagenAbsoluta],
    sku: matera.referencia || matera.sku || matera.id,
    brand: {
      '@type': 'Brand',
      name: 'CRUDA',
    },
    offers: {
      '@type': 'Offer',
      url: urlCanonica,
      priceCurrency: 'COP',
      price: String(precioFinal),
      availability: disponibilidadSchema,
      itemCondition: 'https://schema.org/NewCondition',
    },
  }).replace(/</g, '\\u003c');

  res
    .status(200)
    .setHeader('Content-Type', 'text/html; charset=utf-8')
    .setHeader('Cache-Control', 'public, max-age=300, s-maxage=600')
    .send(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>${escaparHtml(titulo)}</title>
    <meta name="description" content="${escaparHtml(descripcion)}" />
    <link rel="canonical" href="${escaparHtml(urlCanonica)}" />
    <meta property="og:type" content="product" />
    <meta property="og:site_name" content="CRUDA" />
    <meta property="og:locale" content="es_CO" />
    <meta property="og:title" content="${escaparHtml(titulo)}" />
    <meta property="og:description" content="${escaparHtml(descripcion)}" />
    <meta property="og:url" content="${escaparHtml(urlOg)}" />
    <meta property="og:image" content="${escaparHtml(imagenAbsoluta)}" />
    <meta property="og:image:alt" content="${escaparHtml(matera.nombre)}" />
    <meta property="product:price:amount" content="${escaparHtml(String(precioFinal))}" />
    <meta property="product:price:currency" content="COP" />
    <meta property="product:availability" content="${disponibilidadOg}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escaparHtml(titulo)}" />
    <meta name="twitter:description" content="${escaparHtml(descripcion)}" />
    <meta name="twitter:image" content="${escaparHtml(imagenAbsoluta)}" />
    <script type="application/ld+json">${jsonLd}</script>
  </head>
  <body>
    <main>
      <h1>${escaparHtml(matera.nombre)}</h1>
      <p>${escaparHtml(descripcion)}</p>
      <p>Precio: $${escaparHtml(precioFormateado)} COP</p>
      <a href="${escaparHtml(urlCanonica)}">Ver en CRUDA</a>
    </main>
  </body>
</html>`);
});

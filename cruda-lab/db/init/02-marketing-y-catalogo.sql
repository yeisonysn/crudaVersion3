-- =============================================================================
-- CRUDA — Migración 02: Catálogo Único Sincronizado + Marketing Interactivo
-- Ejecutable tanto en initdb como manualmente en una BD existente:
--   docker exec -i cruda-postgres psql -U cruda_admin -d cruda < cruda-lab/db/init/02-marketing-y-catalogo.sql
-- =============================================================================

\connect cruda

-- 1. Enriquecer tabla productos para alinear 100% con compartido/catalogo.ts y semáforo de taller
ALTER TABLE productos ADD COLUMN IF NOT EXISTS coleccion TEXT DEFAULT 'Serie Monolítica';
ALTER TABLE productos ADD COLUMN IF NOT EXISTS talla TEXT DEFAULT 'M';
ALTER TABLE productos ADD COLUMN IF NOT EXISTS peso_kg NUMERIC(6,2) DEFAULT 8.0;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS bajo_pedido BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS dias_fabricacion INTEGER NOT NULL DEFAULT 5;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS semaforo_taller TEXT NOT NULL DEFAULT 'disponible'
  CHECK (semaforo_taller IN ('disponible', 'bajo_pedido', 'pausado'));

-- 2. Catálogo oficial de acabados minerales (sincronizado con compartido/catalogo.ts)
CREATE TABLE IF NOT EXISTS acabados_minerales (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  hex TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  recargo_cop NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (recargo_cop >= 0),
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO acabados_minerales (id, nombre, hex, descripcion, recargo_cop) VALUES
  ('cemento-natural',   'Gris Cemento Puro',     '#A7A7A2', 'Poro arquitectónico controlado, sellado nanométrico mate', 0),
  ('blanco-mineral',    'Blanco Mineral Calizo', '#E6E4DD', 'Cemento estructural blanco con áridos de mármol pulverizado', 15000),
  ('grafito-profundo',  'Grafito Brutalista',    '#292B2B', 'Óxido de hierro sintético Bayferrox negro profundo', 20000),
  ('arena-caliza',      'Arena Tierra Cálida',   '#D5C8B5', 'Pigmentación ocre mineral inspirada en tapia pisada andina', 15000),
  ('verde-oliva',       'Oliva Botánico',        '#596153', 'Óxido de cromo mineral de baja saturación', 25000),
  ('champagne-mineral', 'Travertino Champagne',  '#B6A17E', 'Micro-agregado de cuarzo dorado y sílice desbastado', 30000)
ON CONFLICT (id) DO UPDATE SET
  nombre = EXCLUDED.nombre,
  hex = EXCLUDED.hex,
  descripcion = EXCLUDED.descripcion,
  recargo_cop = EXCLUDED.recargo_cop,
  activo = TRUE;

-- 3. Sincronizar las 18 variantes oficiales (CR-001..CR-006 en S/M/L) con compartido/catalogo.ts
INSERT INTO productos (sku, nombre, dimensiones, material, precio_unitario, stock_disponible, coleccion, talla, peso_kg, bajo_pedido, dias_fabricacion, semaforo_taller, activo) VALUES
  ('CR-001-S', 'Cilindro Puro Bisel 45° (S)',       'Ø 18 × H 20 cm',     'Concreto UHPC',   8000, 12, 'Serie Monolítica', 'S',  3.4, FALSE,  3, 'disponible',  TRUE),
  ('CR-001-M', 'Cilindro Puro Bisel 45° (M)',       'Ø 28 × H 32 cm',     'Concreto UHPC',  35000, 12, 'Serie Monolítica', 'M',  7.8, FALSE,  3, 'disponible',  TRUE),
  ('CR-001-L', 'Cilindro Puro Bisel 45° (L)',       'Ø 42 × H 48 cm',     'Concreto UHPC',  60000, 12, 'Serie Monolítica', 'L', 18.5, FALSE,  3, 'disponible',  TRUE),
  ('CR-002-S', 'Prisma Facetado Octogonal (S)',     'Ø 20 × H 22 cm',     'Concreto UHPC',   9000,  7, 'Serie Facetada',   'S',  4.1, FALSE,  4, 'disponible',  TRUE),
  ('CR-002-M', 'Prisma Facetado Octogonal (M)',     'Ø 32 × H 36 cm',     'Concreto UHPC',  40000,  7, 'Serie Facetada',   'M',  9.6, FALSE,  4, 'disponible',  TRUE),
  ('CR-002-L', 'Prisma Facetado Octogonal (L)',     'Ø 46 × H 54 cm',     'Concreto UHPC',  65000,  7, 'Serie Facetada',   'L', 22.0, FALSE,  4, 'disponible',  TRUE),
  ('CR-003-S', 'Cono Invertido Terrazo Andino (S)', 'Ø 22 × H 24 cm',     'Terrazo Andino', 11000,  0, 'Terrazo Andino',   'S',  5.2, TRUE,  14, 'bajo_pedido', TRUE),
  ('CR-003-M', 'Cono Invertido Terrazo Andino (M)', 'Ø 35 × H 40 cm',     'Terrazo Andino', 48000,  0, 'Terrazo Andino',   'M', 11.4, TRUE,  14, 'bajo_pedido', TRUE),
  ('CR-003-L', 'Cono Invertido Terrazo Andino (L)', 'Ø 50 × H 58 cm',     'Terrazo Andino', 72000,  0, 'Terrazo Andino',   'L', 26.5, TRUE,  14, 'bajo_pedido', TRUE),
  ('CR-004-S', 'Vasija Biomórfica Nervada (S)',     'Ø 20 × H 25 cm',     'Concreto UHPC',  10000,  5, 'Serie Biomórfica', 'S',  4.5, FALSE,  5, 'disponible',  TRUE),
  ('CR-004-M', 'Vasija Biomórfica Nervada (M)',     'Ø 34 × H 38 cm',     'Concreto UHPC',  42000,  5, 'Serie Biomórfica', 'M', 10.2, FALSE,  5, 'disponible',  TRUE),
  ('CR-004-L', 'Vasija Biomórfica Nervada (L)',     'Ø 48 × H 52 cm',     'Concreto UHPC',  68000,  5, 'Serie Biomórfica', 'L', 21.0, FALSE,  5, 'disponible',  TRUE),
  ('CR-005-S', 'Monolito Horizontal Jardinera (S)', '60 × 22 × H 24 cm',  'Concreto UHPC',  12000,  0, 'Serie Monolítica', 'S', 14.0, TRUE,  10, 'bajo_pedido', TRUE),
  ('CR-005-M', 'Monolito Horizontal Jardinera (M)', '80 × 28 × H 32 cm',  'Concreto UHPC',  55000,  0, 'Serie Monolítica', 'M', 24.5, TRUE,  10, 'bajo_pedido', TRUE),
  ('CR-005-L', 'Monolito Horizontal Jardinera (L)', '110 × 35 × H 40 cm', 'Concreto UHPC',  80000,  0, 'Serie Monolítica', 'L', 42.0, TRUE,  10, 'bajo_pedido', TRUE),
  ('CR-006-S', 'Copa Brutalista sobre Plinto (S)',  'Ø 24 × H 28 cm',     'Concreto UHPC',  11000,  4, 'Serie Facetada',   'S',  6.8, FALSE,  6, 'disponible',  TRUE),
  ('CR-006-M', 'Copa Brutalista sobre Plinto (M)',  'Ø 36 × H 44 cm',     'Concreto UHPC',  50000,  4, 'Serie Facetada',   'M', 14.2, FALSE,  6, 'disponible',  TRUE),
  ('CR-006-L', 'Copa Brutalista sobre Plinto (L)',  'Ø 52 × H 62 cm',     'Concreto UHPC',  76000,  4, 'Serie Facetada',   'L', 31.0, FALSE,  6, 'disponible',  TRUE)
ON CONFLICT (sku) DO UPDATE SET
  nombre = EXCLUDED.nombre,
  dimensiones = EXCLUDED.dimensiones,
  material = EXCLUDED.material,
  precio_unitario = EXCLUDED.precio_unitario,
  stock_disponible = EXCLUDED.stock_disponible,
  coleccion = EXCLUDED.coleccion,
  talla = EXCLUDED.talla,
  peso_kg = EXCLUDED.peso_kg,
  bajo_pedido = EXCLUDED.bajo_pedido,
  dias_fabricacion = EXCLUDED.dias_fabricacion,
  semaforo_taller = EXCLUDED.semaforo_taller,
  activo = TRUE;

-- 3b. Desactivar SKUs ficticios de laboratorio para no mezclarlos con el catálogo comercial
UPDATE productos SET activo = FALSE, semaforo_taller = 'pausado' WHERE sku LIKE 'LAB-%';

-- 4. Columnas de atribución y objeción en cotizaciones
ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS canal_origen TEXT DEFAULT 'web_directo';
ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS origen_content_id TEXT;
ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS codigo_ref TEXT;
ALTER TABLE cotizaciones ADD COLUMN IF NOT EXISTS objecion_principal TEXT;

-- 5. Tabla de prospectos sociales (Instagram / Facebook sin requerir WhatsApp al inicio)
CREATE TABLE IF NOT EXISTS leads_sociales (
  id BIGSERIAL PRIMARY KEY,
  plataforma TEXT NOT NULL CHECK (plataforma IN ('instagram', 'facebook')),
  id_usuario_plataforma TEXT NOT NULL,
  handle TEXT,
  nombre_visible TEXT,
  origen_content_id TEXT,
  palabra_clave TEXT,
  segmento TEXT NOT NULL DEFAULT 'desconocido' CHECK (segmento IN ('B2C', 'B2B', 'desconocido')),
  estado TEXT NOT NULL DEFAULT 'capturado' CHECK (estado IN ('capturado', 'handoff_enviado', 'convertido_cliente', 'descartado')),
  cliente_id BIGINT REFERENCES clientes(id),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (plataforma, id_usuario_plataforma)
);

-- 6. Tabla de handoffs sociales con código ref (IG-XXXX) para unir Redes -> Web Estudio 3D / WhatsApp
CREATE TABLE IF NOT EXISTS handoffs_sociales (
  id BIGSERIAL PRIMARY KEY,
  codigo_ref TEXT NOT NULL UNIQUE,
  lead_social_id BIGINT REFERENCES leads_sociales(id),
  plataforma TEXT NOT NULL CHECK (plataforma IN ('instagram', 'facebook')),
  origen_content_id TEXT,
  sku_interes TEXT,
  talla_interes TEXT,
  segmento TEXT NOT NULL DEFAULT 'B2C' CHECK (segmento IN ('B2C', 'B2B', 'desconocido')),
  resumen_contexto TEXT NOT NULL,
  destino TEXT NOT NULL CHECK (destino IN ('web_3d', 'whatsapp')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  consumido_en TIMESTAMPTZ,
  cotizacion_id BIGINT REFERENCES cotizaciones(id)
);

-- 7. Tabla de señales de mercado (retroalimentación estructurada Ventas -> Marketing)
CREATE TABLE IF NOT EXISTS senales_mercado (
  id BIGSERIAL PRIMARY KEY,
  canal TEXT NOT NULL DEFAULT 'web_chat',
  origen_content_id TEXT,
  sku_relacionado TEXT,
  tipo_senal TEXT NOT NULL CHECK (tipo_senal IN ('objecion', 'pregunta_frecuente', 'solicitud_stl', 'b2b', 'reclamo')),
  categoria_objecion TEXT CHECK (
    categoria_objecion IS NULL OR categoria_objecion IN (
      'precio', 'costo_flete_huacal', 'tiempo_curado_bajo_pedido',
      'peso_instalacion', 'busca_medida_custom_stl', 'solo_inspiracion', 'otro'
    )
  ),
  detalle TEXT NOT NULL,
  cliente_id BIGINT REFERENCES clientes(id),
  cotizacion_id BIGINT REFERENCES cotizaciones(id),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Vistas SQL para el Digest Semanal de Marketing (Retroalimentación Determinística)
CREATE OR REPLACE VIEW v_resumen_atribucion_semanal AS
SELECT
  COALESCE(h.plataforma, 'web_directo') AS plataforma,
  COALESCE(h.origen_content_id, 'sin_post') AS origen_content_id,
  COUNT(DISTINCT h.id) AS handoffs_emitidos,
  COUNT(DISTINCT h.id) FILTER (WHERE h.consumido_en IS NOT NULL) AS handoffs_consumidos,
  COUNT(DISTINCT c.id) AS cotizaciones_generadas,
  COUNT(DISTINCT c.id) FILTER (WHERE c.estado IN ('aprobada', 'convertida_pedido')) AS cotizaciones_aprobadas,
  COALESCE(SUM(c.total) FILTER (WHERE c.estado IN ('aprobada', 'convertida_pedido')), 0) AS valor_aprobado_cop
FROM handoffs_sociales h
LEFT JOIN cotizaciones c ON c.codigo_ref = h.codigo_ref OR c.id = h.cotizacion_id
WHERE h.creado_en >= now() - INTERVAL '7 days'
GROUP BY 1, 2
ORDER BY valor_aprobado_cop DESC, handoffs_emitidos DESC;

CREATE OR REPLACE VIEW v_objeciones_semanales AS
SELECT
  tipo_senal,
  COALESCE(categoria_objecion, 'sin_categoria') AS categoria_objecion,
  COALESCE(sku_relacionado, 'general') AS sku_relacionado,
  COUNT(*) AS frecuencia,
  ARRAY_AGG(LEFT(detalle, 140) ORDER BY creado_en DESC) AS ejemplos
FROM senales_mercado
WHERE creado_en >= now() - INTERVAL '7 days'
GROUP BY 1, 2, 3
ORDER BY frecuencia DESC;

CREATE OR REPLACE VIEW v_semaforo_promocion_productos AS
SELECT
  sku,
  nombre,
  coleccion,
  talla,
  precio_unitario,
  stock_disponible,
  dias_fabricacion,
  semaforo_taller
FROM productos
WHERE activo = TRUE
  AND semaforo_taller <> 'pausado'
ORDER BY (semaforo_taller = 'disponible') DESC, stock_disponible DESC, sku;

-- 9. Permisos mínimos para cruda_agente (puede registrar leads/handoffs/señales, nunca alterar precios)
GRANT SELECT ON acabados_minerales TO cruda_agente;
GRANT SELECT, INSERT, UPDATE ON leads_sociales TO cruda_agente;
GRANT SELECT, INSERT, UPDATE ON handoffs_sociales TO cruda_agente;
GRANT SELECT, INSERT ON senales_mercado TO cruda_agente;
GRANT SELECT ON v_resumen_atribucion_semanal, v_objeciones_semanales, v_semaforo_promocion_productos TO cruda_agente;
GRANT USAGE ON SEQUENCE leads_sociales_id_seq, handoffs_sociales_id_seq, senales_mercado_id_seq TO cruda_agente;

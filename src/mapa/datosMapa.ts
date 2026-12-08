import {
  TODOS_LOS_IDS_NODOS,
  type EstadoNodoVivo,
  type EstadoTestigo,
  type IdCapaArquitectura,
  type IdNodoSistema,
  type RespuestaEstadoSistema,
} from '../../compartido/sistemaArquitectura';

export type TipoDatoCuerda =
  | 'comercial'
  | 'datos'
  | 'conversacion'
  | 'estrategia'
  | 'archivos';

export type ClaveIconoNodo =
  | 'store'
  | 'box'
  | 'bot'
  | 'server'
  | 'database'
  | 'hardDrive'
  | 'creditCard'
  | 'mail'
  | 'workflow'
  | 'container'
  | 'folder'
  | 'share'
  | 'messageCircle'
  | 'trendingUp'
  | 'briefcase'
  | 'sparkles'
  | 'hammer'
  | 'globe';

export interface ConfiguracionCapa {
  id: IdCapaArquitectura;
  nombre: string;
  nombreCorto: string;
  color: string;
  haloX: number;
  haloY: number;
  haloRx: number;
  haloRy: number;
  etiquetaX: number;
  etiquetaY: number;
}

export interface DefinicionNodo {
  id: IdNodoSistema;
  nombre: string;
  subtitulo: string;
  capa: IdCapaArquitectura;
  icono: ClaveIconoNodo;
  x: number;
  y: number;
  tecnologia: string;
  resumenNegocio: string;
  impactoSocio: string;
}

export interface DefinicionConexion {
  id: string;
  desde: IdNodoSistema;
  hacia: IdNodoSistema;
  etiqueta: string;
  tipoDato: TipoDatoCuerda;
  descripcion: string;
  curvatura: number;
}

export type ModoResaltado = 'apagado' | 'directas' | 'ruta_completa';

export interface PasoFlujograma {
  numero: number;
  titulo: string;
  subtitulo: string;
  nodoId: IdNodoSistema;
  conexionSalidaId?: string;
  explicacionSocio: string;
}

export interface DefinicionFlujo {
  id: string;
  nombre: string;
  nombreCorto: string;
  descripcion: string;
  resumenSocio: string;
  colorAcento: string;
  conexionesActivas: string[];
  pasos: PasoFlujograma[];
}

export interface MapaProceso {
  id: string;
  nombre: string;
  nombreCorto: string;
  descripcion: string;
  resumenSocio: string;
  colorAcento: string;
  nodosActivos: IdNodoSistema[];
  conexionesActivas: string[];
  pasos: PasoFlujograma[];
}

export interface ResultadoResaltado {
  activo: boolean;
  nodoOrigen: IdNodoSistema | null;
  esFijado: boolean;
  nodosResaltados: Set<IdNodoSistema>;
  conexionesResaltadas: Set<string>;
  colorPorConexion: Map<string, string>;
  flujosActivos: DefinicionFlujo[];
  resumenEstado: string;
}

export const ANCHO_LIENZO_VIRTUAL = 1640;
export const ALTO_LIENZO_VIRTUAL = 980;

export const CONFIG_TESTIGOS: Record<
  EstadoTestigo,
  {
    etiqueta: string;
    color: string;
    clasePulso: string;
    bgSuave: string;
    borde: string;
    texto: string;
  }
> = {
  operativo: {
    etiqueta: 'En vivo',
    color: '#22C55E',
    clasePulso: 'testigo-pulso-verde',
    bgSuave: 'bg-emerald-500/12',
    borde: 'border-emerald-500/45',
    texto: 'text-emerald-300',
  },
  parcial: {
    etiqueta: 'Parcial / Sandbox',
    color: '#F59E0B',
    clasePulso: 'testigo-pulso-ambar',
    bgSuave: 'bg-amber-500/12',
    borde: 'border-amber-500/45',
    texto: 'text-amber-300',
  },
  inactivo: {
    etiqueta: 'Detenido',
    color: '#EF4444',
    clasePulso: 'testigo-pulso-rojo',
    bgSuave: 'bg-red-500/12',
    borde: 'border-red-500/45',
    texto: 'text-red-300',
  },
  activo_estudio: {
    etiqueta: 'Activo en Estudio / Taller',
    color: '#38BDF8',
    clasePulso: 'testigo-pulso-cian',
    bgSuave: 'bg-sky-500/12',
    borde: 'border-sky-500/45',
    texto: 'text-sky-300',
  },
};

export const CONFIG_TIPOS_CUERDA: Record<
  TipoDatoCuerda,
  { etiqueta: string; color: string; descripcion: string }
> = {
  comercial: {
    etiqueta: 'Ventas y Pagos',
    color: '#B6A17E',
    descripcion: 'Pedidos, cobros Wompi y confirmaciones de compra',
  },
  datos: {
    etiqueta: 'Datos y Telemetría',
    color: '#38BDF8',
    descripcion: 'Registros en Postgres, API y salud del sistema',
  },
  conversacion: {
    etiqueta: 'Chats y Leads',
    color: '#22C55E',
    descripcion: 'Mensajes de clientes desde Web, IG/FB y WhatsApp',
  },
  estrategia: {
    etiqueta: 'Inteligencia IA',
    color: '#F472B6',
    descripcion: 'Auditorías, métricas, guiones e informes a socios',
  },
  archivos: {
    etiqueta: 'Moldes, STL y PDFs',
    color: '#FB923C',
    descripcion: 'Modelos 3D, fotos de catálogo, cotizaciones y planos',
  },
};

export const CAPAS_ARQUITECTURA: ConfiguracionCapa[] = [
  {
    id: 'canales',
    nombre: '4. Adquisición y Canales Comerciales',
    nombreCorto: 'Canales',
    color: '#22C55E',
    haloX: 185,
    haloY: 390,
    haloRx: 150,
    haloRy: 265,
    etiquetaX: 70,
    etiquetaY: 112,
  },
  {
    id: 'producto_digital',
    nombre: '1. Producto Digital (E-commerce y Experiencia)',
    nombreCorto: 'Producto Digital',
    color: '#B6A17E',
    haloX: 475,
    haloY: 395,
    haloRx: 175,
    haloRy: 270,
    etiquetaX: 335,
    etiquetaY: 112,
  },
  {
    id: 'core_backend',
    nombre: '2. Core Backend y Datos',
    nombreCorto: 'Core & Datos',
    color: '#38BDF8',
    haloX: 865,
    haloY: 465,
    haloRx: 300,
    haloRy: 270,
    etiquetaX: 670,
    etiquetaY: 222,
  },
  {
    id: 'automatizacion',
    nombre: '3. Automatización y Agentes (cruda-lab)',
    nombreCorto: 'cruda-lab',
    color: '#A78BFA',
    haloX: 1020,
    haloY: 775,
    haloRx: 345,
    haloRy: 145,
    etiquetaX: 700,
    etiquetaY: 895,
  },
  {
    id: 'gobierno_ia',
    nombre: '5. Gobierno Estratégico IA (SALA_DE_GERENCIAS)',
    nombreCorto: 'Sala de Gerencias IA',
    color: '#F472B6',
    haloX: 1395,
    haloY: 335,
    haloRx: 205,
    haloRy: 255,
    etiquetaX: 1225,
    etiquetaY: 70,
  },
  {
    id: 'fisico_infra',
    nombre: '6. Producto Físico e Infraestructura',
    nombreCorto: 'Taller & Cloud',
    color: '#FB923C',
    haloX: 1425,
    haloY: 800,
    haloRx: 185,
    haloRy: 125,
    etiquetaX: 1270,
    etiquetaY: 910,
  },
];

export const NODOS_ARQUITECTURA: DefinicionNodo[] = [
  // 4. Canales
  {
    id: 'meta-social',
    nombre: 'Instagram y Facebook',
    subtitulo: 'Meta API · @crudacol y Cruda Col',
    capa: 'canales',
    icono: 'share',
    x: 175,
    y: 215,
    tecnologia: 'Meta Graph API + Webhooks',
    resumenNegocio:
      'Atrae clientes de forma orgánica con reels y publicaciones, y captura automáticamente comentarios y mensajes directos.',
    impactoSocio:
      'Convierte seguidores en conversaciones trazables sin depender de responder manualmente uno por uno.',
  },
  {
    id: 'whatsapp',
    nombre: 'WhatsApp Comercial',
    subtitulo: 'Cierre directo B2C y B2B',
    capa: 'canales',
    icono: 'messageCircle',
    x: 175,
    y: 555,
    tecnologia: 'WhatsApp Business + Enlaces dinámicos',
    resumenNegocio:
      'Canal de atención inmediata donde llegan clientes desde la tienda, el visor 3D o el chat IA para cerrar pedidos y proyectos grandes.',
    impactoSocio:
      'Asegura que ningún cliente caliente se pierda si prefiere hablar con una persona o pedir cotización mayorista.',
  },

  // 1. Producto Digital
  {
    id: 'web-frontend',
    nombre: 'Web Frontend',
    subtitulo: 'Vitrina, carrito, checkout y admin',
    capa: 'producto_digital',
    icono: 'store',
    x: 475,
    y: 210,
    tecnologia: 'React 18 + Vite + Tailwind',
    resumenNegocio:
      'La tienda online oficial de CRUDA donde el cliente explora colecciones, arma su carrito, paga y rastrea su orden.',
    impactoSocio:
      'Vende 24/7 con estética de lujo arquitectónico y nos permite actualizar catálogo y pedidos desde el panel admin.',
  },
  {
    id: 'visor-3d',
    nombre: 'Visor 3D (visor3d)',
    subtitulo: 'Materas y modelos STL interactivos',
    capa: 'producto_digital',
    icono: 'box',
    x: 425,
    y: 400,
    tecnologia: 'Three.js + STLLoader + WebXR',
    resumenNegocio:
      'Permite girar la matera en 360°, probar acabados y colores reales de concreto o cargar diseños personalizados STL.',
    impactoSocio:
      'Diferencia a CRUDA de cualquier competidor: el cliente ve la pieza exacta antes de fabricarla y compra con confianza.',
  },
  {
    id: 'chat-ia-web',
    nombre: 'Chat IA Web',
    subtitulo: 'Asistente embebido en tienda',
    capa: 'producto_digital',
    icono: 'bot',
    x: 520,
    y: 585,
    tecnologia: 'DrawerChatIa + /api/ai-chat',
    resumenNegocio:
      'Resuelve dudas técnicas sobre tamaños, drenaje, envíos y tiempos de producción dentro de la tienda y detecta intención de compra.',
    impactoSocio:
      'Atiende dudas al instante sin intervención humana y captura el lead con su origen de campaña.',
  },

  // 2. Core Backend y Datos
  {
    id: 'api-backend',
    nombre: 'API Backend (server/)',
    subtitulo: 'Catálogo, pedidos, auth y webhooks',
    capa: 'core_backend',
    icono: 'server',
    x: 815,
    y: 330,
    tecnologia: 'Node.js + Express 5 + JWT',
    resumenNegocio:
      'El cerebro central del software: valida precios reales, crea órdenes, protege el panel admin y conecta la web con pagos, correos y n8n.',
    impactoSocio:
      'Evita fraudes o alteraciones de precios en el navegador y mantiene cada pedido ordenado de punta a punta.',
  },
  {
    id: 'gmail-smtp',
    nombre: 'Gmail SMTP',
    subtitulo: 'Correos de pedidos e informes IA',
    capa: 'core_backend',
    icono: 'mail',
    x: 1090,
    y: 210,
    tecnologia: 'Nodemailer + Gmail SSL (465)',
    resumenNegocio:
      'Envía confirmaciones automáticas de compra al cliente, alertas de contacto y reportes ejecutivos semanales a los socios.',
    impactoSocio:
      'Genera confianza inmediata al comprador y nos mantiene informados en el correo sin tener que abrir paneles.',
  },
  {
    id: 'storage',
    nombre: 'Almacenamiento (Local / S3)',
    subtitulo: 'Imágenes, archivos STL y soportes',
    capa: 'core_backend',
    icono: 'hardDrive',
    x: 1090,
    y: 410,
    tecnologia: 'Multer + Disco / S3 Compatible',
    resumenNegocio:
      'Guarda las fotografías de alta calidad de las materas y los modelos 3D (.stl) que alimentan tanto el catálogo como el visor.',
    impactoSocio:
      'Mantiene los activos visuales y de impresión 3D organizados y listos para escalar a la nube S3.',
  },
  {
    id: 'postgresql',
    nombre: 'PostgreSQL',
    subtitulo: 'Leads, chats, cotizaciones y memoria',
    capa: 'core_backend',
    icono: 'database',
    x: 865,
    y: 575,
    tecnologia: 'PostgreSQL 16 (cruda_db)',
    resumenNegocio:
      'Fuente única de verdad donde queda guardado cada cliente potencial, conversación, cotización, métrica y memoria de los agentes.',
    impactoSocio:
      'Convierte cada interacción en un activo medible de la empresa para saber qué campaña y producto realmente vende.',
  },
  {
    id: 'wompi',
    nombre: 'Wompi',
    subtitulo: 'Cobros, firma SHA-256 y webhooks',
    capa: 'core_backend',
    icono: 'creditCard',
    x: 560,
    y: 785,
    tecnologia: 'Wompi Checkout + Firma Integridad',
    resumenNegocio:
      'Procesa pagos con tarjeta, PSE, Nequi o Bancolombia y confirma automáticamente por webhook cuando el dinero quedó aprobado.',
    impactoSocio:
      'Garantiza cobros seguros con firma criptográfica y libera el pedido a producción sin conciliación manual.',
  },

  // 3. Automatización (cruda-lab)
  {
    id: 'n8n',
    nombre: 'n8n Orquestador',
    subtitulo: 'Agente ventas IA, Meta y digests',
    capa: 'automatizacion',
    icono: 'workflow',
    x: 805,
    y: 765,
    tecnologia: 'n8n Workflows (cruda-lab)',
    resumenNegocio:
      'Automatiza flujos entre WhatsApp, chat web, Instagram, PostgreSQL y Drive para cotizar, aprobar y reportar sin trabajo manual.',
    impactoSocio:
      'Multiplica la capacidad operativa del equipo: un solo sistema coordina ventas, marketing y aprobaciones.',
  },
  {
    id: 'docker-compose',
    nombre: 'Docker Compose',
    subtitulo: 'Contenedores n8n + PostgreSQL',
    capa: 'automatizacion',
    icono: 'container',
    x: 1065,
    y: 830,
    tecnologia: 'Docker Compose (cruda-lab)',
    resumenNegocio:
      'Empaqueta y conecta de forma aislada y segura el motor n8n con la base de datos PostgreSQL en un solo comando.',
    impactoSocio:
      'Evita fallos de "en mi computador sí funcionaba" y permite migrar la operación a un servidor en la nube fácilmente.',
  },
  {
    id: 'google-drive',
    nombre: 'Google Drive',
    subtitulo: 'Cotizaciones PDF, STL y entregables',
    capa: 'automatizacion',
    icono: 'folder',
    x: 1295,
    y: 650,
    tecnologia: 'n8n + Google Drive + /local-files',
    resumenNegocio:
      'Archiva de manera ordenada las cotizaciones en PDF, modelos STL aprobados y entregables listos para fabricación.',
    impactoSocio:
      'Da respaldo en la nube y acceso compartido para socios y taller sin buscar archivos en chats.',
  },

  // 5. Gobierno Estratégico IA (SALA_DE_GERENCIAS)
  {
    id: 'agente-marca',
    nombre: 'Asistente de Marca',
    subtitulo: 'Editorial, guiones IG/FB y datos',
    capa: 'gobierno_ia',
    icono: 'sparkles',
    x: 1365,
    y: 165,
    tecnologia: 'asistente-marca-contenido',
    resumenNegocio:
      'Define la voz brutalista de CRUDA, escribe guiones para reels/posts y ajusta la pauta leyendo objeciones reales desde PostgreSQL.',
    impactoSocio:
      'El contenido deja de hacerse a ojo: cada guion responde a lo que la gente pregunta y compra.',
  },
  {
    id: 'agente-comercial',
    nombre: 'Asistente Comercial',
    subtitulo: 'Embudos B2C/B2B y conversión',
    capa: 'gobierno_ia',
    icono: 'trendingUp',
    x: 1475,
    y: 345,
    tecnologia: 'asistente-comercial',
    resumenNegocio:
      'Diseña y audita el embudo de ventas, reglas de calificación para proyectos arquitectónicos B2B, cotizaciones y seguimiento.',
    impactoSocio:
      'Mejora la tasa de cierre y estandariza cuánto cobrar y cómo responder a clientes corporativos.',
  },
  {
    id: 'agente-empresarial',
    nombre: 'Asistente Empresarial',
    subtitulo: 'Márgenes, finanzas y taller',
    capa: 'gobierno_ia',
    icono: 'briefcase',
    x: 1375,
    y: 505,
    tecnologia: 'asistente-empresarial',
    resumenNegocio:
      'Vigila los costos del concreto, la rentabilidad por tamaño S/M/L y la capacidad real de producción del taller.',
    impactoSocio:
      'Protege el margen de utilidad para que vender más volumen nunca signifique perder dinero o saturar el taller.',
  },

  // 6. Producto Físico e Infraestructura
  {
    id: 'vercel-deploy',
    nombre: 'Vercel / Deploy',
    subtitulo: 'Web y endpoints API en producción',
    capa: 'fisico_infra',
    icono: 'globe',
    x: 815,
    y: 105,
    tecnologia: 'Vercel Edge + Serverless (/api)',
    resumenNegocio:
      'Publica la tienda online y sus endpoints API en internet con certificados SSL, alta velocidad y despliegues automáticos.',
    impactoSocio:
      'Permite mostrar CRUDA al mundo con enlace público estable y cero mantenimiento de servidores físicos para la web.',
  },
  {
    id: 'taller-moldes',
    nombre: 'I+D de Moldes y Taller',
    subtitulo: 'Moldes, prototipos y concreto',
    capa: 'fisico_infra',
    icono: 'hammer',
    x: 1445,
    y: 800,
    tecnologia: 'INVESTIGACION_MOLDES + Manufactura',
    resumenNegocio:
      'Corazón físico del negocio: investigación de moldes, pruebas de mezcla de concreto, vaciado, curado y acabado artesanal.',
    impactoSocio:
      'Materializa las órdenes digitales en piezas físicas de alto valor y alimenta el catálogo con nuevos diseños.',
  },
];

export const CONEXIONES_ARQUITECTURA: DefinicionConexion[] = [
  // Adquisición -> Producto Digital & Automatización
  {
    id: 'meta-to-web',
    desde: 'meta-social',
    hacia: 'web-frontend',
    etiqueta: 'Tráfico con UTM',
    tipoDato: 'comercial',
    descripcion: 'Links de Instagram y Facebook llevan clientes a la tienda con etiqueta de atribución.',
    curvatura: -34,
  },
  {
    id: 'meta-to-n8n',
    desde: 'meta-social',
    hacia: 'n8n',
    etiqueta: 'Comentarios y DMs',
    tipoDato: 'conversacion',
    descripcion: 'Webhooks de Meta envían comentarios y mensajes directos al orquestador n8n.',
    curvatura: 120,
  },
  {
    id: 'meta-to-wa',
    desde: 'meta-social',
    hacia: 'whatsapp',
    etiqueta: 'Clic a WhatsApp',
    tipoDato: 'conversacion',
    descripcion: 'Botones sociales derivan clientes interesados directo al WhatsApp comercial.',
    curvatura: -38,
  },

  // Producto Digital interno y hacia Core
  {
    id: 'web-to-visor',
    desde: 'web-frontend',
    hacia: 'visor-3d',
    etiqueta: 'Selección de matera',
    tipoDato: 'archivos',
    descripcion: 'Al elegir una referencia del catálogo se carga su modelo STL y acabados en 3D.',
    curvatura: -35,
  },
  {
    id: 'visor-to-web',
    desde: 'visor-3d',
    hacia: 'web-frontend',
    etiqueta: 'Pieza personalizada al carrito',
    tipoDato: 'comercial',
    descripcion: 'El cliente envía su configuración de tamaño, color y STL directo al carrito de compras.',
    curvatura: 35,
  },
  {
    id: 'web-to-chat',
    desde: 'web-frontend',
    hacia: 'chat-ia-web',
    etiqueta: 'Contexto y origen',
    tipoDato: 'conversacion',
    descripcion: 'La tienda abre el asistente IA pasándole la referencia y el UTM de campaña.',
    curvatura: 36,
  },
  {
    id: 'visor-to-wa',
    desde: 'visor-3d',
    hacia: 'whatsapp',
    etiqueta: 'Cotizar STL a medida',
    tipoDato: 'conversacion',
    descripcion: 'Desde el laboratorio 3D se puede pedir cotización directa de un diseño por WhatsApp.',
    curvatura: 32,
  },
  {
    id: 'chat-to-wa',
    desde: 'chat-ia-web',
    hacia: 'whatsapp',
    etiqueta: 'Escalamiento humano',
    tipoDato: 'conversacion',
    descripcion: 'Si el cliente desea atención personal o cierre B2B, pasa con contexto a WhatsApp.',
    curvatura: 40,
  },
  {
    id: 'web-to-api',
    desde: 'web-frontend',
    hacia: 'api-backend',
    etiqueta: 'Catálogo y órdenes',
    tipoDato: 'datos',
    descripcion: 'Consultas de productos, login admin, creación de pedidos y formularios de contacto.',
    curvatura: -26,
  },
  {
    id: 'chat-to-api',
    desde: 'chat-ia-web',
    hacia: 'api-backend',
    etiqueta: 'Mensajes /api/ai-chat',
    tipoDato: 'conversacion',
    descripcion: 'El chat envía preguntas del visitante al puente seguro en server/.',
    curvatura: -22,
  },
  {
    id: 'web-to-wompi',
    desde: 'web-frontend',
    hacia: 'wompi',
    etiqueta: 'Checkout con firma',
    tipoDato: 'comercial',
    descripcion: 'El carrito redirige al checkout oficial de Wompi con referencia y firma de integridad.',
    curvatura: -65,
  },

  // Core Backend y Datos
  {
    id: 'vercel-to-web',
    desde: 'vercel-deploy',
    hacia: 'web-frontend',
    etiqueta: 'Hosting estático CDN',
    tipoDato: 'datos',
    descripcion: 'Sirve la aplicación React compilada a alta velocidad global.',
    curvatura: -28,
  },
  {
    id: 'vercel-to-api',
    desde: 'vercel-deploy',
    hacia: 'api-backend',
    etiqueta: 'Funciones /api/*',
    tipoDato: 'datos',
    descripcion: 'Ejecuta los endpoints del backend bajo demanda en Vercel Serverless.',
    curvatura: 22,
  },
  {
    id: 'api-to-storage',
    desde: 'api-backend',
    hacia: 'storage',
    etiqueta: 'Guarda fotos y STL',
    tipoDato: 'archivos',
    descripcion: 'Sube y sirve archivos STL e imágenes creadas desde el Modo Admin.',
    curvatura: -24,
  },
  {
    id: 'storage-to-visor',
    desde: 'storage',
    hacia: 'visor-3d',
    etiqueta: 'Entrega archivo .STL',
    tipoDato: 'archivos',
    descripcion: 'El visor 3D descarga la geometría STL almacenada para renderizarla en pantalla.',
    curvatura: 70,
  },
  {
    id: 'api-to-gmail',
    desde: 'api-backend',
    hacia: 'gmail-smtp',
    etiqueta: 'Dispara correos',
    tipoDato: 'comercial',
    descripcion: 'Envía confirmación de pedido, avisos de contacto e informes IA por SMTP.',
    curvatura: -24,
  },
  {
    id: 'api-to-wompi',
    desde: 'api-backend',
    hacia: 'wompi',
    etiqueta: 'Firma SHA-256',
    tipoDato: 'comercial',
    descripcion: 'Calcula firma de integridad y verifica el estado real de cada transacción.',
    curvatura: -35,
  },
  {
    id: 'wompi-to-api',
    desde: 'wompi',
    hacia: 'api-backend',
    etiqueta: 'Webhook pago aprobado',
    tipoDato: 'comercial',
    descripcion: 'Wompi notifica al backend cuando un pago pasa a APPROVED para actualizar el pedido.',
    curvatura: 38,
  },
  {
    id: 'api-to-n8n',
    desde: 'api-backend',
    hacia: 'n8n',
    etiqueta: 'Puente webhook IA',
    tipoDato: 'conversacion',
    descripcion: 'Reenvía consultas del chat web hacia el agente de ventas en n8n.',
    curvatura: 48,
  },
  {
    id: 'api-to-pg',
    desde: 'api-backend',
    hacia: 'postgresql',
    etiqueta: 'Persiste pedidos/leads',
    tipoDato: 'datos',
    descripcion: 'Registra actividad comercial y sincroniza datos estructurados hacia la base central.',
    curvatura: 28,
  },

  // Automatización cruda-lab
  {
    id: 'docker-to-pg',
    desde: 'docker-compose',
    hacia: 'postgresql',
    etiqueta: 'Levanta cruda-postgres',
    tipoDato: 'datos',
    descripcion: 'Orquesta el contenedor PostgreSQL 16 con volumen persistente y esquemas SQL.',
    curvatura: -30,
  },
  {
    id: 'docker-to-n8n',
    desde: 'docker-compose',
    hacia: 'n8n',
    etiqueta: 'Levanta cruda-n8n',
    tipoDato: 'datos',
    descripcion: 'Orquesta el contenedor n8n y monta /files para interoperar con Drive y Postgres.',
    curvatura: 24,
  },
  {
    id: 'n8n-to-pg',
    desde: 'n8n',
    hacia: 'postgresql',
    etiqueta: 'Memoria, leads y métricas',
    tipoDato: 'datos',
    descripcion: 'Guarda historial de chats, calificación de leads, atribución Meta y cotizaciones.',
    curvatura: -30,
  },
  {
    id: 'n8n-to-drive',
    desde: 'n8n',
    hacia: 'google-drive',
    etiqueta: 'Archiva PDF y STL',
    tipoDato: 'archivos',
    descripcion: 'Flujo 02 guarda cotizaciones aprobadas en PDF y archivos STL en Google Drive.',
    curvatura: -26,
  },
  {
    id: 'n8n-to-wa',
    desde: 'n8n',
    hacia: 'whatsapp',
    etiqueta: 'Seguimiento comercial',
    tipoDato: 'conversacion',
    descripcion: 'Prepara y coordina cierres de venta calificados hacia el canal de WhatsApp.',
    curvatura: 62,
  },
  {
    id: 'n8n-to-gmail',
    desde: 'n8n',
    hacia: 'gmail-smtp',
    etiqueta: 'Digest semanal',
    tipoDato: 'estrategia',
    descripcion: 'Dispara el resumen semanal de marketing y conversión hacia el correo de los socios.',
    curvatura: 95,
  },

  // Gobierno Estratégico IA (SALA_DE_GERENCIAS)
  {
    id: 'pg-to-comercial',
    desde: 'postgresql',
    hacia: 'agente-comercial',
    etiqueta: 'Datos de leads y ventas',
    tipoDato: 'estrategia',
    descripcion: 'Alimenta al Asistente Comercial con tasas de conversión y cotizaciones reales.',
    curvatura: 40,
  },
  {
    id: 'pg-to-marca',
    desde: 'postgresql',
    hacia: 'agente-marca',
    etiqueta: 'Objeciones y atribución',
    tipoDato: 'estrategia',
    descripcion: 'Entrega datos de qué publicaciones traen clientes y qué objeciones frenan la venta.',
    curvatura: -52,
  },
  {
    id: 'pg-to-empresarial',
    desde: 'postgresql',
    hacia: 'agente-empresarial',
    etiqueta: 'Volumen y métricas',
    tipoDato: 'estrategia',
    descripcion: 'Muestra demanda por referencia y tiempos para controlar márgenes y capacidad.',
    curvatura: 32,
  },
  {
    id: 'marca-to-meta',
    desde: 'agente-marca',
    hacia: 'meta-social',
    etiqueta: 'Guiones y estrategia',
    tipoDato: 'estrategia',
    descripcion: 'Define los guiones de reels, pilares editoriales y respuestas para Instagram/Facebook.',
    curvatura: -130,
  },
  {
    id: 'comercial-to-empresarial',
    desde: 'agente-comercial',
    hacia: 'agente-empresarial',
    etiqueta: 'Valida precios y B2B',
    tipoDato: 'estrategia',
    descripcion: 'En Sala de Gerencias acuerdan descuentos, mínimos B2B y tiempos de entrega sostenibles.',
    curvatura: -26,
  },
  {
    id: 'empresarial-to-gmail',
    desde: 'agente-empresarial',
    hacia: 'gmail-smtp',
    etiqueta: 'Informes ejecutivos',
    tipoDato: 'estrategia',
    descripcion: 'Envía reportes estratégicos de rentabilidad y decisiones gerenciales al correo.',
    curvatura: -40,
  },

  // Producto Físico y Taller
  {
    id: 'gmail-to-taller',
    desde: 'gmail-smtp',
    hacia: 'taller-moldes',
    etiqueta: 'Orden de fabricación',
    tipoDato: 'comercial',
    descripcion: 'Cada pedido pagado y confirmado activa la fabricación de la pieza en el taller.',
    curvatura: 70,
  },
  {
    id: 'taller-to-drive',
    desde: 'taller-moldes',
    hacia: 'google-drive',
    etiqueta: 'Planos y STL probados',
    tipoDato: 'archivos',
    descripcion: 'Respalda fichas de moldes, investigaciones y geometrías 3D validadas en taller.',
    curvatura: -24,
  },
  {
    id: 'taller-to-storage',
    desde: 'taller-moldes',
    hacia: 'storage',
    etiqueta: 'Fotos y STL al catálogo',
    tipoDato: 'archivos',
    descripcion: 'Las nuevas piezas físicas fotografiadas y escaneadas/modeladas se cargan al catálogo web.',
    curvatura: 55,
  },
  {
    id: 'empresarial-to-taller',
    desde: 'agente-empresarial',
    hacia: 'taller-moldes',
    etiqueta: 'Prioridades de capacidad',
    tipoDato: 'estrategia',
    descripcion: 'Ajusta prioridades de moldes y lotes según demanda y rentabilidad.',
    curvatura: 28,
  },
];

// Fuente única de verdad para los 5 flujos de CRUDA (alimenta tanto las pestañas como el resaltado)
export const FLUJOS_CRUDA: readonly DefinicionFlujo[] = [
  {
    id: 'compra-web',
    nombre: 'Flujo 1 · Compra Web & Pago Wompi',
    nombreCorto: 'Compra Web',
    descripcion: 'Recorrido desde que un cliente ve una publicación hasta que paga y entra al taller.',
    resumenSocio:
      'Así entra dinero directo por internet sin que nadie tenga que atender manualmente: del reel a la tienda 3D, cobro seguro en Wompi y orden lista para fabricar.',
    colorAcento: '#B6A17E',
    conexionesActivas: [
      'meta-to-web',
      'web-to-visor',
      'visor-to-web',
      'web-to-api',
      'api-to-wompi',
      'web-to-wompi',
      'wompi-to-api',
      'api-to-gmail',
      'gmail-to-taller',
    ],
    pasos: [
      {
        numero: 1,
        titulo: 'Descubrimiento en Redes',
        subtitulo: 'IG / FB con enlace UTM',
        nodoId: 'meta-social',
        conexionSalidaId: 'meta-to-web',
        explicacionSocio:
          'El cliente ve una matera en Instagram (@crudacol) o Facebook y entra a la tienda con etiqueta de origen.',
      },
      {
        numero: 2,
        titulo: 'Personalización en 3D',
        subtitulo: 'Acabado y tamaño en visor3d',
        nodoId: 'visor-3d',
        conexionSalidaId: 'visor-to-web',
        explicacionSocio:
          'Gira la matera en 3D en su navegador, prueba tonos de concreto y la manda directo al carrito.',
      },
      {
        numero: 3,
        titulo: 'Carrito y Checkout',
        subtitulo: 'Cálculo de envío e IVA',
        nodoId: 'web-frontend',
        conexionSalidaId: 'web-to-api',
        explicacionSocio:
          'Llena sus datos de entrega en Colombia; el frontend solicita al servidor crear la orden oficial.',
      },
      {
        numero: 4,
        titulo: 'Firma y Orden Segura',
        subtitulo: 'API Backend valida precios',
        nodoId: 'api-backend',
        conexionSalidaId: 'api-to-wompi',
        explicacionSocio:
          'El backend calcula precios reales, genera el número de orden y firma criptográficamente el cobro.',
      },
      {
        numero: 5,
        titulo: 'Pago en Wompi',
        subtitulo: 'Tarjeta, PSE o Nequi + Webhook',
        nodoId: 'wompi',
        conexionSalidaId: 'wompi-to-api',
        explicacionSocio:
          'El cliente paga en Wompi; Wompi avisa automáticamente a nuestro servidor que el dinero está aprobado.',
      },
      {
        numero: 6,
        titulo: 'Confirmación por Correo',
        subtitulo: 'Recibo oficial Gmail SMTP',
        nodoId: 'gmail-smtp',
        conexionSalidaId: 'gmail-to-taller',
        explicacionSocio:
          'Se envía recibo oficial al comprador y alerta de fabricación al correo del equipo.',
      },
      {
        numero: 7,
        titulo: 'Fabricación en Taller',
        subtitulo: 'Moldes, vaciado y curado',
        nodoId: 'taller-moldes',
        explicacionSocio:
          'La orden pagada entra a programación física en el taller para fabricar, curar y despachar la pieza.',
      },
    ],
  },
  {
    id: 'venta-ia-whatsapp',
    nombre: 'Flujo 2 · Venta IA & Cierre WhatsApp',
    nombreCorto: 'Venta IA + WA',
    descripcion: 'Cómo el chat IA resuelve dudas, guarda el lead en Postgres y cierra por WhatsApp.',
    resumenSocio:
      'Cuando un cliente tiene dudas o pide muchas unidades (B2B), la IA lo asesora al instante, guarda sus datos y prepara la cotización para cerrar por WhatsApp.',
    colorAcento: '#22C55E',
    conexionesActivas: [
      'chat-to-api',
      'api-to-n8n',
      'n8n-to-pg',
      'n8n-to-drive',
      'n8n-to-wa',
      'chat-to-wa',
    ],
    pasos: [
      {
        numero: 1,
        titulo: 'Pregunta en Chat IA',
        subtitulo: 'Widget embebido en tienda',
        nodoId: 'chat-ia-web',
        conexionSalidaId: 'chat-to-api',
        explicacionSocio:
          'El visitante escribe dudas sobre medidas, peso o pedidos corporativos dentro del chat de la tienda.',
      },
      {
        numero: 2,
        titulo: 'Puente Seguro API',
        subtitulo: 'Endpoint /api/ai-chat',
        nodoId: 'api-backend',
        conexionSalidaId: 'api-to-n8n',
        explicacionSocio:
          'Nuestro servidor protege límites de uso y reenvía la conversación con su sesión hacia n8n.',
      },
      {
        numero: 3,
        titulo: 'Agente de Ventas n8n',
        subtitulo: 'Califica B2C / B2B',
        nodoId: 'n8n',
        conexionSalidaId: 'n8n-to-pg',
        explicacionSocio:
          'El flujo 01 analiza si es cliente hogar o proyecto arquitectónico, responde y prepara propuesta.',
      },
      {
        numero: 4,
        titulo: 'Memoria en PostgreSQL',
        subtitulo: 'Lead + historial guardado',
        nodoId: 'postgresql',
        conexionSalidaId: 'n8n-to-drive',
        explicacionSocio:
          'Cada dato del cliente y el resumen de su interés quedan guardados para seguimiento y métricas.',
      },
      {
        numero: 5,
        titulo: 'Cotización en Drive',
        subtitulo: 'PDF y STL aprobados',
        nodoId: 'google-drive',
        conexionSalidaId: 'n8n-to-wa',
        explicacionSocio:
          'Al aprobarse una cotización especial, el flujo 02 archiva el PDF formal y el STL en Google Drive.',
      },
      {
        numero: 6,
        titulo: 'Cierre en WhatsApp',
        subtitulo: 'Atención directa comercial',
        nodoId: 'whatsapp',
        explicacionSocio:
          'El cliente pasa a WhatsApp con el contexto listo para cerrar el pago o coordinar envío B2B.',
      },
    ],
  },
  {
    id: 'marketing-atribucion',
    nombre: 'Flujo 3 · Redes Sociales & Atribución',
    nombreCorto: 'Marketing Meta',
    descripcion: 'Ciclo de contenido: guiones IA, Meta API, captura en n8n y reporte semanal.',
    resumenSocio:
      'Conecta el marketing con ventas reales: sabemos qué reel generó mensajes o compras y qué preguntas hacen los clientes.',
    colorAcento: '#A78BFA',
    conexionesActivas: [
      'marca-to-meta',
      'meta-to-n8n',
      'n8n-to-pg',
      'n8n-to-gmail',
      'pg-to-marca',
    ],
    pasos: [
      {
        numero: 1,
        titulo: 'Guiones y Estrategia',
        subtitulo: 'Asistente de Marca IA',
        nodoId: 'agente-marca',
        conexionSalidaId: 'marca-to-meta',
        explicacionSocio:
          'Diseña publicaciones y guiones en tono brutalista usando objeciones reales registradas en la base.',
      },
      {
        numero: 2,
        titulo: 'Publicación y Captura',
        subtitulo: 'Instagram y Facebook Meta',
        nodoId: 'meta-social',
        conexionSalidaId: 'meta-to-n8n',
        explicacionSocio:
          'Las piezas salen en redes; cada comentario o DM dispara una notificación automática hacia n8n.',
      },
      {
        numero: 3,
        titulo: 'Procesamiento Meta',
        subtitulo: 'Flujo 03 en n8n',
        nodoId: 'n8n',
        conexionSalidaId: 'n8n-to-pg',
        explicacionSocio:
          'n8n clasifica el mensaje, registra de qué campaña vino y prepara respuesta o derivación.',
      },
      {
        numero: 4,
        titulo: 'Registro de Atribución',
        subtitulo: 'PostgreSQL Analytics',
        nodoId: 'postgresql',
        conexionSalidaId: 'n8n-to-gmail',
        explicacionSocio:
          'Queda trazabilidad exacta de qué contenido trajo leads calificados y qué dudas se repitieron.',
      },
      {
        numero: 5,
        titulo: 'Digest Semanal',
        subtitulo: 'Correo automático a socios',
        nodoId: 'gmail-smtp',
        explicacionSocio:
          'El flujo 04 consolida cada semana los resultados de adquisición y los envía a nuestros correos.',
      },
    ],
  },
  {
    id: 'gobierno-gerencias',
    nombre: 'Flujo 4 · Sala de Gerencias IA',
    nombreCorto: 'Gerencias IA',
    descripcion: 'Tres gerencias IA coordinadas sobre datos reales para decidir con criterio.',
    resumenSocio:
      'Es nuestra junta directiva digital: Comercial impulsa ventas, Empresarial cuida márgenes y taller, y Marca alinea el mensaje.',
    colorAcento: '#F472B6',
    conexionesActivas: [
      'pg-to-comercial',
      'pg-to-empresarial',
      'pg-to-marca',
      'comercial-to-empresarial',
      'empresarial-to-gmail',
      'empresarial-to-taller',
    ],
    pasos: [
      {
        numero: 1,
        titulo: 'Datos Reales del Negocio',
        subtitulo: 'Fuente única PostgreSQL',
        nodoId: 'postgresql',
        conexionSalidaId: 'pg-to-comercial',
        explicacionSocio:
          'Los agentes parten de números reales: leads, conversiones, tickets promedio y objeciones.',
      },
      {
        numero: 2,
        titulo: 'Gerencia Comercial',
        subtitulo: 'Embudos y cotizaciones',
        nodoId: 'agente-comercial',
        conexionSalidaId: 'comercial-to-empresarial',
        explicacionSocio:
          'Propone mejoras en precios, paquetes B2B y automatizaciones de cierre para aumentar ventas.',
      },
      {
        numero: 3,
        titulo: 'Gerencia Empresarial',
        subtitulo: 'Rentabilidad y capacidad',
        nodoId: 'agente-empresarial',
        conexionSalidaId: 'empresarial-to-gmail',
        explicacionSocio:
          'Valida que las promociones no sacrifiquen margen y que el taller pueda cumplir los tiempos.',
      },
      {
        numero: 4,
        titulo: 'Gerencia de Marca',
        subtitulo: 'Ajuste editorial con datos',
        nodoId: 'agente-marca',
        explicacionSocio:
          'Traduce las prioridades comerciales en guiones, campañas y posicionamiento coherente.',
      },
      {
        numero: 5,
        titulo: 'Informe a Socios',
        subtitulo: 'Resumen ejecutivo por correo',
        nodoId: 'gmail-smtp',
        explicacionSocio:
          'Las conclusiones y métricas se envían formateadas directamente a yeisonysn@gmail.com y jesusestenu@gmail.com.',
      },
      {
        numero: 6,
        titulo: 'Prioridades de Taller',
        subtitulo: 'Lotes y capacidad física',
        nodoId: 'taller-moldes',
        explicacionSocio:
          'El taller ajusta prioridades de moldes y producción según demanda real y capacidad.',
      },
    ],
  },
  {
    id: 'moldes-produccion',
    nombre: 'Flujo 5 · Moldes 3D, Taller & Deploy',
    nombreCorto: 'Moldes & Web',
    descripcion: 'Del prototipo físico en concreto al modelo STL interactivo publicado en Vercel.',
    resumenSocio:
      'Muestra cómo un diseño físico nuevo nacido en el taller se respalda en Drive, se sube al catálogo y queda visible en 3D en internet.',
    colorAcento: '#FB923C',
    conexionesActivas: [
      'taller-to-drive',
      'taller-to-storage',
      'storage-to-visor',
      'visor-to-web',
      'vercel-to-web',
    ],
    pasos: [
      {
        numero: 1,
        titulo: 'I+D de Moldes y Taller',
        subtitulo: 'Diseño físico y prototipo',
        nodoId: 'taller-moldes',
        conexionSalidaId: 'taller-to-drive',
        explicacionSocio:
          'Se valida el molde, resistencia del concreto, drenaje y acabados de una nueva matera.',
      },
      {
        numero: 2,
        titulo: 'Archivo Maestro en Drive',
        subtitulo: 'Planos, fichas y STL',
        nodoId: 'google-drive',
        explicacionSocio:
          'Quedan guardados los planos técnicos y el archivo STL aprobado para trazabilidad de producción.',
      },
      {
        numero: 3,
        titulo: 'Carga a Almacenamiento',
        subtitulo: 'Fotos + .STL desde Admin',
        nodoId: 'storage',
        conexionSalidaId: 'storage-to-visor',
        explicacionSocio:
          'Desde el Modo Admin subimos las fotos y el STL al servidor para que queden disponibles.',
      },
      {
        numero: 4,
        titulo: 'Publicación en Visor 3D',
        subtitulo: 'Experiencia interactiva web',
        nodoId: 'visor-3d',
        conexionSalidaId: 'visor-to-web',
        explicacionSocio:
          'El cliente ya puede inspeccionar el nuevo diseño en 360° y agregarlo al carrito en la tienda.',
      },
      {
        numero: 5,
        titulo: 'Catálogo Web Activo',
        subtitulo: 'Vitrina, ficha y carrito',
        nodoId: 'web-frontend',
        explicacionSocio:
          'La nueva referencia aparece en la tienda lista para configurarse y comprarse.',
      },
      {
        numero: 6,
        titulo: 'Producción en Vercel',
        subtitulo: 'Sitio y API globales',
        nodoId: 'vercel-deploy',
        conexionSalidaId: 'vercel-to-web',
        explicacionSocio:
          'Vercel publica la tienda y los endpoints para que cualquier cliente en Colombia compre de inmediato.',
      },
    ],
  },
];

const NODOS_POR_ID = new Map(NODOS_ARQUITECTURA.map((n) => [n.id, n]));

export const MAPAS_PROCESOS: MapaProceso[] = [
  {
    id: 'ecosistema',
    nombre: 'Ecosistema Completo',
    nombreCorto: 'Todo el Sistema',
    descripcion: 'Vista orgánica completa de los 18 módulos de CRUDA y todas sus conexiones de datos.',
    resumenSocio:
      'Aquí ves el mapa completo de la empresa: cómo entran los clientes por redes, compran en la tienda 3D, se automatizan en cruda-lab, se analizan con IA y terminan en fabricación en taller.',
    colorAcento: '#B6A17E',
    nodosActivos: [...TODOS_LOS_IDS_NODOS],
    conexionesActivas: CONEXIONES_ARQUITECTURA.map((c) => c.id),
    pasos: [],
  },
  ...FLUJOS_CRUDA.map((flujo) => ({
    ...flujo,
    nodosActivos: Array.from(new Set(flujo.pasos.map((p) => p.nodoId))),
  })),
];

export function obtenerFlujosDeNodo(nodoId: IdNodoSistema): DefinicionFlujo[] {
  return FLUJOS_CRUDA.filter((flujo) => flujo.pasos.some((paso) => paso.nodoId === nodoId));
}

export function formatearRutaFlujo(flujo: DefinicionFlujo): string {
  const nombres = flujo.pasos.map((paso) => NODOS_POR_ID.get(paso.nodoId)?.nombre ?? paso.nodoId);
  return `${flujo.nombreCorto}: ${nombres.join(' → ')}`;
}

export function calcularResaltadoEcosistema(
  nodoActivo: IdNodoSistema | null,
  modo: ModoResaltado,
  esFijado: boolean
): ResultadoResaltado {
  if (!nodoActivo || modo === 'apagado') {
    return {
      activo: false,
      nodoOrigen: null,
      esFijado: false,
      nodosResaltados: new Set(),
      conexionesResaltadas: new Set(),
      colorPorConexion: new Map(),
      flujosActivos: [],
      resumenEstado: '',
    };
  }

  const nombreOrigen = NODOS_POR_ID.get(nodoActivo)?.nombre ?? nodoActivo;

  if (modo === 'directas') {
    const nodosResaltados = new Set<IdNodoSistema>([nodoActivo]);
    const conexionesResaltadas = new Set<string>();
    const vecinos: string[] = [];

    for (const con of CONEXIONES_ARQUITECTURA) {
      if (con.desde === nodoActivo) {
        conexionesResaltadas.add(con.id);
        nodosResaltados.add(con.hacia);
        const nombreVecino = NODOS_POR_ID.get(con.hacia)?.nombre ?? con.hacia;
        if (!vecinos.includes(nombreVecino)) vecinos.push(nombreVecino);
      } else if (con.hacia === nodoActivo) {
        conexionesResaltadas.add(con.id);
        nodosResaltados.add(con.desde);
        const nombreVecino = NODOS_POR_ID.get(con.desde)?.nombre ?? con.desde;
        if (!vecinos.includes(nombreVecino)) vecinos.push(nombreVecino);
      }
    }

    return {
      activo: true,
      nodoOrigen: nodoActivo,
      esFijado,
      nodosResaltados,
      conexionesResaltadas,
      colorPorConexion: new Map(),
      flujosActivos: [],
      resumenEstado:
        vecinos.length > 0
          ? `Conexiones directas de ${nombreOrigen}: ${vecinos.join(' · ')}`
          : `${nombreOrigen} no tiene conexiones directas registradas.`,
    };
  }

  const flujosActivos = obtenerFlujosDeNodo(nodoActivo);
  if (flujosActivos.length === 0) {
    return {
      activo: true,
      nodoOrigen: nodoActivo,
      esFijado,
      nodosResaltados: new Set<IdNodoSistema>([nodoActivo]),
      conexionesResaltadas: new Set<string>(),
      colorPorConexion: new Map(),
      flujosActivos: [],
      resumenEstado: `${nombreOrigen}: módulo de soporte transversal (sin flujo de proceso único asignado).`,
    };
  }

  const nodosResaltados = new Set<IdNodoSistema>();
  const conexionesResaltadas = new Set<string>();
  const colorPorConexion = new Map<string, string>();

  for (const flujo of flujosActivos) {
    for (const paso of flujo.pasos) {
      nodosResaltados.add(paso.nodoId);
    }
    for (const conId of flujo.conexionesActivas) {
      conexionesResaltadas.add(conId);
      if (!colorPorConexion.has(conId)) {
        colorPorConexion.set(conId, flujo.colorAcento);
      }
    }
  }

  return {
    activo: true,
    nodoOrigen: nodoActivo,
    esFijado,
    nodosResaltados,
    conexionesResaltadas,
    colorPorConexion,
    flujosActivos,
    resumenEstado: flujosActivos.map(formatearRutaFlujo).join('  |  '),
  };
}

export function crearEstadoFallbackCliente(): RespuestaEstadoSistema {
  const ahora = new Date().toISOString();

  const crear = (
    id: IdNodoSistema,
    estado: EstadoTestigo,
    etiquetaEstado: string,
    detalle: string
  ): EstadoNodoVivo => ({
    id,
    estado,
    etiquetaEstado,
    detalle,
    verificadoEn: ahora,
  });

  const nodos: Record<IdNodoSistema, EstadoNodoVivo> = {
    'web-frontend': crear('web-frontend', 'operativo', 'En vivo', 'Frontend React/Vite ejecutándose en este navegador.'),
    'visor-3d': crear('visor-3d', 'operativo', 'En vivo', 'Motor Three.js disponible en la tienda.'),
    'chat-ia-web': crear('chat-ia-web', 'parcial', 'Sin API local', 'Widget listo; el backend /api no respondió al sondeo.'),
    'api-backend': crear('api-backend', 'inactivo', 'API sin respuesta', 'No se pudo contactar /api/sistema/estado. Ejecuta npm run dev:all.'),
    postgresql: crear('postgresql', 'inactivo', 'Sin verificar', 'Requiere backend activo para sondear PostgreSQL (puerto 5432).'),
    storage: crear('storage', 'parcial', 'Sin verificar', 'Almacenamiento local/S3 pendiente de lectura del servidor.'),
    wompi: crear('wompi', 'parcial', 'Sin verificar', 'Estado de llaves Wompi pendiente de lectura del servidor.'),
    'gmail-smtp': crear('gmail-smtp', 'inactivo', 'Sin verificar', 'Estado SMTP pendiente de lectura del servidor.'),
    n8n: crear('n8n', 'inactivo', 'Sin verificar', 'Requiere backend activo para sondear n8n (puerto 5678).'),
    'docker-compose': crear('docker-compose', 'inactivo', 'Sin verificar', 'Contenedores cruda-lab sin sondeo del servidor.'),
    'google-drive': crear('google-drive', 'inactivo', 'En espera', 'Depende del orquestador n8n activo.'),
    'meta-social': crear('meta-social', 'parcial', 'Canales activos', 'Perfiles @crudacol y Cruda Col enlazados desde la web.'),
    whatsapp: crear('whatsapp', 'operativo', 'En vivo', 'Canal directo B2C/B2B disponible en la tienda.'),
    'agente-comercial': crear('agente-comercial', 'activo_estudio', 'Rol IA activo', 'Subagente de Gerencia Comercial en SALA_DE_GERENCIAS.'),
    'agente-empresarial': crear('agente-empresarial', 'activo_estudio', 'Rol IA activo', 'Subagente de Gerencia General en SALA_DE_GERENCIAS.'),
    'agente-marca': crear('agente-marca', 'activo_estudio', 'Rol IA activo', 'Subagente de Marca y Contenido en SALA_DE_GERENCIAS.'),
    'taller-moldes': crear('taller-moldes', 'activo_estudio', 'Taller activo', 'I+D de moldes y manufactura en concreto.'),
    'vercel-deploy': crear('vercel-deploy', 'operativo', 'Configurado', 'Listo para despliegue web + serverless API.'),
  };

  return {
    timestamp: ahora,
    entorno: 'local',
    resumen: {
      total: 18,
      operativos: 4,
      parciales: 4,
      inactivos: 6,
      estudio: 4,
    },
    nodos,
  };
}

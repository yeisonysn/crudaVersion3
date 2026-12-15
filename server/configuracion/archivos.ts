import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { DIRECTORIO_UPLOADS } from './entorno.js';

const EXTENSIONES_IMAGEN = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const LIMITE_BYTES_ARCHIVO = 20 * 1024 * 1024; // 20 MB

const almacenamiento = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DIRECTORIO_UPLOADS),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unico = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unico}${ext}`);
  },
});

export const subirArchivosMatera = multer({
  storage: almacenamiento,
  limits: { fileSize: LIMITE_BYTES_ARCHIVO, files: 12 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'foto' || file.fieldname === 'fotos') {
      if (!EXTENSIONES_IMAGEN.has(ext)) {
        return cb(new Error('Las fotos deben ser JPG, PNG, WEBP o AVIF.'));
      }
      return cb(null, true);
    }
    if (file.fieldname === 'stl') {
      if (ext !== '.stl') {
        return cb(new Error('Solo se permiten archivos .stl para el modelo 3D.'));
      }
      return cb(null, true);
    }
    return cb(new Error('Campo de archivo no soportado.'));
  },
});

export function eliminarArchivoSubido(nombreArchivo?: string): void {
  if (!nombreArchivo) return;
  const nombreSeguro = path.basename(nombreArchivo);
  if (!nombreSeguro || nombreSeguro !== nombreArchivo) return;

  const rutaArchivo = path.join(DIRECTORIO_UPLOADS, nombreSeguro);
  if (fs.existsSync(rutaArchivo)) {
    try {
      fs.unlinkSync(rutaArchivo);
    } catch {
      // Ignorar si ya fue eliminado
    }
  }
}

const MAX_TRIANGULOS_STL = 500_000;

export function validarMagicBytesArchivo(rutaArchivo: string, tipo: 'imagen' | 'stl'): boolean {
  try {
    const stats = fs.statSync(rutaArchivo);
    if (!stats.isFile() || stats.size === 0 || stats.size > LIMITE_BYTES_ARCHIVO) {
      return false;
    }

    const fd = fs.openSync(rutaArchivo, 'r');
    const buffer = Buffer.alloc(Math.min(512, stats.size));
    try {
      fs.readSync(fd, buffer, 0, buffer.length, 0);
    } finally {
      fs.closeSync(fd);
    }

    if (tipo === 'imagen') {
      // JPEG: FF D8 FF
      if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return true;
      }
      // PNG: 89 50 4E 47 0D 0A 1A 0A
      if (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      ) {
        return true;
      }
      // WEBP: RIFF....WEBP
      if (
        buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
      ) {
        return true;
      }
      // AVIF: ....ftypavif / ftypavis
      if (buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp') {
        const marca = buffer.toString('ascii', 8, 12);
        if (marca === 'avif' || marca === 'avis' || marca === 'mif1') {
          return true;
        }
      }
      return false;
    }

    // Validación STL binario: 80 bytes header + 4 bytes uint32LE conteo de triángulos + 50 bytes por triángulo
    if (stats.size >= 84) {
      const cantidadTriangulos = buffer.readUInt32LE(80);
      if (
        cantidadTriangulos > 0 &&
        cantidadTriangulos <= MAX_TRIANGULOS_STL &&
        84 + cantidadTriangulos * 50 === stats.size
      ) {
        return true;
      }
    }

    // Validación STL ASCII
    const inicioTexto = buffer.toString('utf8', 0, Math.min(256, buffer.length)).trimStart();
    if (/^solid\b/i.test(inicioTexto)) {
      return stats.size <= LIMITE_BYTES_ARCHIVO;
    }

    return false;
  } catch {
    return false;
  }
}

export function eliminarArchivoSubidoSiEsUpload(nombreArchivo?: string, url?: string): void {
  if (!nombreArchivo) return;
  if (url && !url.startsWith('/uploads/')) return;
  eliminarArchivoSubido(nombreArchivo);
}

export function eliminarArchivoPorRuta(rutaCompleta?: string): void {
  if (!rutaCompleta) return;
  if (fs.existsSync(rutaCompleta)) {
    try {
      fs.unlinkSync(rutaCompleta);
    } catch {
      // Ignorar fallos de limpieza temporal
    }
  }
}

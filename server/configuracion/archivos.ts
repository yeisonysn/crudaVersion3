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
  limits: { fileSize: LIMITE_BYTES_ARCHIVO },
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

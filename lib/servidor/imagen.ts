/**
 * Validación y limpieza de imágenes subidas (SEC-08: archivos).
 * - Se identifica el tipo por su contenido (bytes mágicos), no por la extensión ni por lo que diga el navegador.
 * - Solo JPG, PNG o WEBP; nada de SVG (puede llevar scripts) ni otros formatos.
 * - Se vuelve a codificar con sharp: se aplica la orientación y se DESCARTAN los metadatos (EXIF, ubicación GPS…).
 */
export const MAX_BYTES = 15 * 1024 * 1024;
export const MAX_LADO = 2400;

export type TipoImagen = 'jpeg' | 'png' | 'webp';

export function detectarTipo(b: Uint8Array): TipoImagen | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'png';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  return null;
}

/** Devuelve una imagen JPEG limpia (sin metadatos), orientada y con el lado mayor ≤ MAX_LADO. */
export async function limpiarImagen(entrada: Buffer): Promise<{ datos: Buffer; tipo: string }> {
  const { default: sharp } = await import('sharp');
  const datos = await sharp(entrada, { limitInputPixels: 60_000_000, failOn: 'error' })
    .rotate() // aplica la orientación EXIF antes de descartarla
    .resize({ width: MAX_LADO, height: MAX_LADO, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer(); // sin .withMetadata(): sharp no copia EXIF/GPS/ICC al resultado
  return { datos, tipo: 'image/jpeg' };
}

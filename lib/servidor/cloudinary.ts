import crypto from 'node:crypto';

/**
 * Cliente mínimo de Cloudinary con la API REST (sin SDK: una dependencia menos).
 * La firma se calcula en el servidor; CLOUDINARY_API_SECRET nunca llega al navegador.
 * Docs: https://cloudinary.com/documentation/authentication_signatures
 */
export interface ConfigCloudinary { cloudName: string; apiKey: string; apiSecret: string }

export function configCloudinary(): ConfigCloudinary | null {
  const limpio = (k: string) => (process.env[k] ?? '').replace(/^"|"$/g, '').trim();
  const cloudName = limpio('CLOUDINARY_CLOUD_NAME');
  const apiKey = limpio('CLOUDINARY_API_KEY');
  const apiSecret = limpio('CLOUDINARY_API_SECRET');
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

/** Firma: parámetros ordenados "a=1&b=2" + secreto, en SHA-1 o SHA-256 (hex). */
export function firmar(params: Record<string, string | number>, secreto: string, algoritmo: 'sha1' | 'sha256' = 'sha256'): string {
  const cadena = Object.keys(params)
    .filter((k) => params[k] !== '' && params[k] !== undefined && params[k] !== null)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash(algoritmo).update(cadena + secreto).digest('hex');
}

export interface ImagenSubida { publicId: string; version: number; ancho: number; alto: number }

const CARPETA = 'florary/eventos';

export async function subirImagen(cfg: ConfigCloudinary, datos: Buffer, tipo: string): Promise<ImagenSubida> {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder: CARPETA, overwrite: 'false', timestamp, unique_filename: 'true' };
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(datos)], { type: tipo }));
  for (const [k, v] of Object.entries(params)) form.append(k, String(v));
  form.append('api_key', cfg.apiKey);
  form.append('signature_algorithm', 'sha256');
  form.append('signature', firmar(params, cfg.apiSecret, 'sha256'));
  const r = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`, { method: 'POST', body: form });
  if (!r.ok) throw new Error(`Cloudinary respondió ${r.status}`);
  const j = (await r.json()) as { public_id: string; version: number; width: number; height: number };
  return { publicId: j.public_id, version: j.version, ancho: j.width, alto: j.height };
}

export async function borrarImagen(cfg: ConfigCloudinary, publicId: string): Promise<void> {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { invalidate: 'true', public_id: publicId, timestamp };
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.append(k, String(v));
  form.append('api_key', cfg.apiKey);
  form.append('signature_algorithm', 'sha256');
  form.append('signature', firmar(params, cfg.apiSecret, 'sha256'));
  const r = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`, { method: 'POST', body: form });
  if (!r.ok) throw new Error(`Cloudinary respondió ${r.status}`);
}

/** URL de entrega con transformaciones (formato y calidad automáticos). */
export function urlImagen(cloudName: string, publicId: string, version: number, transformacion: string): string {
  const id = publicId.split('/').map(encodeURIComponent).join('/');
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/upload/${transformacion}/v${version}/${id}`;
}

/** Video del inicio (subido con IDs fijos en florary/sitio para poder reemplazarlo sin tocar código). */
export function videoInicio(): { bucle: string; bucleMovil: string; completo: string; portada: string } | null {
  const nube = (process.env.CLOUDINARY_CLOUD_NAME ?? '').replace(/^"|"$/g, '').trim();
  if (!nube) return null;
  const base = `https://res.cloudinary.com/${encodeURIComponent(nube)}`;
  return {
    bucle: `${base}/video/upload/q_auto,w_1280/florary/sitio/inicio-bucle.mp4`,
    bucleMovil: `${base}/video/upload/q_auto:eco,w_720/florary/sitio/inicio-bucle.mp4`,
    // Sin transformación: el archivo ya se subió optimizado (1080p H.264, faststart). Las transformaciones
    // al vuelo de videos largos tardan en procesarse la primera vez y Cloudinary entrega un archivo incompleto.
    completo: `${base}/video/upload/florary/sitio/inicio-completo.mp4`,
    portada: `${base}/image/upload/f_auto,q_auto,w_1920/florary/sitio/inicio-portada.jpg`,
  };
}

export const ANCHOS_CARRUSEL = [640, 960, 1280, 1600, 2000];
export const transformacionAncho = (w: number) => `f_auto,q_auto,c_limit,w_${w}`;
export const TRANSFORMACION_MINIATURA = 'f_auto,q_auto,c_fill,g_auto,w_480,h_360';

import type { FotoCambio } from '../esquemas.ts';
import { uid } from '../formato.ts';
import type { FotoVista } from '../tipos.ts';
import { ANCHOS_CARRUSEL, TRANSFORMACION_MINIATURA, borrarImagen, configCloudinary, subirImagen, transformacionAncho, urlImagen } from './cloudinary.ts';
import { conNegocio } from './db.ts';
import { limpiarImagen } from './imagen.ts';

interface FilaFoto { id: string; titulo: string; categoria: string; orden: number; publicada: boolean; ancho: number; alto: number; publicId: string; version: number }

function vista(f: FilaFoto): FotoVista {
  const cfg = configCloudinary();
  const nube = cfg?.cloudName ?? '';
  return {
    id: f.id, titulo: f.titulo, categoria: f.categoria, orden: f.orden, publicada: f.publicada, ancho: f.ancho, alto: f.alto,
    miniatura: urlImagen(nube, f.publicId, f.version, TRANSFORMACION_MINIATURA),
    imagen: urlImagen(nube, f.publicId, f.version, transformacionAncho(1600)),
  };
}

const ordenar = { orden: 'asc' as const };

export function listarFotos(negocioId: string): Promise<FotoVista[]> {
  return conNegocio(negocioId, async (tx) => (await tx.foto.findMany({ orderBy: [ordenar, { creado: 'asc' }] })).map(vista));
}

export async function crearFoto(negocioId: string, archivo: Buffer): Promise<FotoVista> {
  const cfg = configCloudinary();
  if (!cfg) throw new Error('Cloudinary no configurado');
  const limpia = await limpiarImagen(archivo); // sin EXIF ni GPS antes de salir del servidor
  const subida = await subirImagen(cfg, limpia.datos, limpia.tipo);
  try {
    return await conNegocio(negocioId, async (tx) => {
      const ultimo = await tx.foto.aggregate({ _max: { orden: true } });
      const f = await tx.foto.create({
        data: { negocioId, id: uid(), publicId: subida.publicId, version: subida.version, ancho: subida.ancho, alto: subida.alto, orden: (ultimo._max.orden ?? 0) + 1 },
      });
      return vista(f);
    });
  } catch (e) {
    await borrarImagen(cfg, subida.publicId).catch(() => undefined); // no dejar huérfanas en Cloudinary
    throw e;
  }
}

export function actualizarFoto(negocioId: string, id: string, cambios: FotoCambio): Promise<FotoVista | null> {
  return conNegocio(negocioId, async (tx) => {
    const existe = await tx.foto.findUnique({ where: { negocioId_id: { negocioId, id } } });
    if (!existe) return null;
    return vista(await tx.foto.update({ where: { negocioId_id: { negocioId, id } }, data: cambios }));
  });
}

export async function borrarFoto(negocioId: string, id: string): Promise<boolean> {
  const cfg = configCloudinary();
  const f = await conNegocio(negocioId, (tx) => tx.foto.findUnique({ where: { negocioId_id: { negocioId, id } } }));
  if (!f) return false;
  if (cfg) await borrarImagen(cfg, f.publicId);
  await conNegocio(negocioId, (tx) => tx.foto.delete({ where: { negocioId_id: { negocioId, id } } }));
  return true;
}

/* ---------- Página pública ---------- */
export interface FotoPublica { id: string; titulo: string; categoria: string; ancho: number; alto: number; src: string; srcSet: string; miniatura: string }

/** Fotos publicadas del negocio de la página (FLORARY_NEGOCIO_ID, configurado en el servidor). Nunca lanza. */
export async function fotosPublicas(): Promise<FotoPublica[]> {
  const negocioId = (process.env.FLORARY_NEGOCIO_ID ?? '').replace(/^"|"$/g, '').trim();
  const cfg = configCloudinary();
  if (!negocioId || !cfg || !process.env.DATABASE_URL) return [];
  try {
    const filas = await conNegocio(negocioId, (tx) => tx.foto.findMany({ where: { publicada: true }, orderBy: [ordenar, { creado: 'asc' }], take: 40 }));
    return filas.map((f) => ({
      id: f.id, titulo: f.titulo, categoria: f.categoria, ancho: f.ancho, alto: f.alto,
      src: urlImagen(cfg.cloudName, f.publicId, f.version, transformacionAncho(1600)),
      srcSet: ANCHOS_CARRUSEL.map((w) => `${urlImagen(cfg.cloudName, f.publicId, f.version, transformacionAncho(w))} ${w}w`).join(', '),
      miniatura: urlImagen(cfg.cloudName, f.publicId, f.version, 'f_auto,q_auto,c_fill,g_auto,w_200,h_140'),
    }));
  } catch {
    return [];
  }
}

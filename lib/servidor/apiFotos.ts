import { FotoCambioSchema, type FotoCambio } from '../esquemas.ts';
import type { FotoVista } from '../tipos.ts';
import { autorizar, json, problema, type DepsAuth } from './api.ts';
import { MAX_BYTES, detectarTipo } from './imagen.ts';

/** API de fotos del panel. Dependencias inyectadas para poder probar 401/403/413/415 sin Cloudinary ni base. */
export interface DepsFotos extends DepsAuth {
  listar: (negocioId: string) => Promise<FotoVista[]>;
  crear: (negocioId: string, archivo: Buffer) => Promise<FotoVista>;
  actualizar: (negocioId: string, id: string, cambios: FotoCambio) => Promise<FotoVista | null>;
  borrar: (negocioId: string, id: string) => Promise<boolean>;
  /** false si Cloudinary no está configurado. */
  disponible: () => boolean;
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;

export async function getFotos(req: Request, deps: DepsFotos): Promise<Response> {
  const a = await autorizar(req, deps, false);
  if (a instanceof Response) return a;
  try { return json({ fotos: await deps.listar(a.negocioId), disponible: deps.disponible() }); }
  catch { return problema(500, 'No se pudieron cargar las fotos'); }
}

export async function postFoto(req: Request, deps: DepsFotos): Promise<Response> {
  const a = await autorizar(req, deps, true);
  if (a instanceof Response) return a;
  if (!deps.disponible()) return problema(503, 'Subida de fotos no configurada', 'Faltan las variables de Cloudinary en el servidor.');
  if (!(req.headers.get('content-type') ?? '').startsWith('multipart/form-data')) return problema(415, 'Se espera multipart/form-data');
  const largo = Number(req.headers.get('content-length') ?? '0');
  if (largo > MAX_BYTES + 512 * 1024) return problema(413, 'La foto es demasiado grande', 'Máximo 15 MB por foto.');
  let archivo: File | null;
  try {
    const form = await req.formData();
    const v = form.get('archivo');
    archivo = v instanceof File ? v : null;
  } catch { return problema(400, 'Formulario inválido'); }
  if (!archivo) return problema(400, 'Falta el archivo');
  if (archivo.size > MAX_BYTES) return problema(413, 'La foto es demasiado grande', 'Máximo 15 MB por foto.');
  const datos = Buffer.from(await archivo.arrayBuffer());
  if (!detectarTipo(datos)) return problema(415, 'Formato no permitido', 'Usa fotos JPG, PNG o WEBP.');
  try { return json(await deps.crear(a.negocioId, datos), 201); }
  catch { return problema(502, 'No se pudo subir la foto', 'Intenta de nuevo en un momento.'); }
}

export async function patchFoto(req: Request, id: string, deps: DepsFotos): Promise<Response> {
  const a = await autorizar(req, deps, true);
  if (a instanceof Response) return a;
  if (!ID.test(id)) return problema(400, 'Identificador inválido');
  let crudo: unknown;
  try { crudo = await req.json(); } catch { return problema(400, 'JSON inválido'); }
  const r = FotoCambioSchema.safeParse(crudo);
  if (!r.success) return problema(400, 'Datos inválidos', undefined, { 'invalid-params': r.error.issues.slice(0, 10).map((i) => ({ name: i.path.join('.'), reason: i.message })) });
  try {
    const f = await deps.actualizar(a.negocioId, id, r.data);
    return f ? json(f) : problema(404, 'Foto no encontrada');
  } catch { return problema(500, 'No se pudo guardar'); }
}

export async function deleteFoto(req: Request, id: string, deps: DepsFotos): Promise<Response> {
  const a = await autorizar(req, deps, true);
  if (a instanceof Response) return a;
  if (!ID.test(id)) return problema(400, 'Identificador inválido');
  try { return (await deps.borrar(a.negocioId, id)) ? new Response(null, { status: 204 }) : problema(404, 'Foto no encontrada'); }
  catch { return problema(502, 'No se pudo borrar la foto'); }
}

import { SolicitudCambioSchema, SolicitudPublicaSchema, type SolicitudCambio, type SolicitudPublica } from '../esquemas.ts';
import type { Solicitud } from '../tipos.ts';
import { autorizar, json, problema, type DepsAuth } from './api.ts';

/**
 * Solicitudes del formulario público.
 * - POST público: sin sesión, pero solo desde el propio sitio, con límites por IP y por día,
 *   campo trampa para bots, validación estricta y autorización de datos obligatoria (Ley 1581).
 *   El negocio lo fija el servidor (FLORARY_NEGOCIO_ID), nunca el visitante. La IP no se guarda.
 * - GET/PATCH/DELETE: solo miembros del panel.
 */
export interface DepsSolicitudPublica {
  negocioId: () => string | null;
  guardar: (negocioId: string, s: SolicitudPublica) => Promise<void>;
  limiteIp: (ip: string) => boolean;
  limiteDia: () => boolean;
  origenPublico?: string;
}

export interface DepsSolicitudes extends DepsAuth {
  listar: (negocioId: string) => Promise<Solicitud[]>;
  actualizar: (negocioId: string, id: string, cambios: SolicitudCambio) => Promise<Solicitud | null>;
  borrar: (negocioId: string, id: string) => Promise<boolean>;
}

const MAX_CUERPO = 16 * 1024;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const ipDe = (req: Request) => (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';

export async function postSolicitudPublica(req: Request, deps: DepsSolicitudPublica): Promise<Response> {
  const origen = req.headers.get('origin');
  const permitidos = new Set([new URL(req.url).origin, deps.origenPublico].filter(Boolean));
  if (!origen || !permitidos.has(origen)) return problema(403, 'Origen no permitido');
  if (!deps.limiteIp(ipDe(req)) || !deps.limiteDia()) {
    const r = problema(429, 'Demasiadas solicitudes', 'Intenta de nuevo más tarde o escríbenos por WhatsApp.');
    r.headers.set('Retry-After', '600');
    return r;
  }
  if (!(req.headers.get('content-type') ?? '').includes('application/json')) return problema(415, 'Se espera JSON');
  const texto = await req.text();
  if (texto.length > MAX_CUERPO) return problema(413, 'Solicitud demasiado grande');
  let crudo: unknown;
  try { crudo = JSON.parse(texto); } catch { return problema(400, 'JSON inválido'); }
  const r = SolicitudPublicaSchema.safeParse(crudo);
  if (!r.success) {
    return problema(400, 'Revisa el formulario', undefined, {
      'invalid-params': r.error.issues.slice(0, 12).map((i) => ({ name: i.path.join('.'), reason: i.message })),
    });
  }
  // Bot: llenó el campo invisible. Respondemos "ok" sin guardar nada.
  if (r.data.sitioWeb) return json({ ok: true }, 201);
  const negocioId = deps.negocioId();
  if (!negocioId) return problema(503, 'Formulario no disponible', 'Escríbenos por WhatsApp.');
  try { await deps.guardar(negocioId, r.data); }
  catch { return problema(500, 'No se pudo enviar', 'Escríbenos por WhatsApp.'); }
  return json({ ok: true }, 201);
}

export async function getSolicitudes(req: Request, deps: DepsSolicitudes): Promise<Response> {
  const a = await autorizar(req, deps, false);
  if (a instanceof Response) return a;
  try { return json({ solicitudes: await deps.listar(a.negocioId) }); }
  catch { return problema(500, 'No se pudieron cargar las solicitudes'); }
}

export async function patchSolicitud(req: Request, id: string, deps: DepsSolicitudes): Promise<Response> {
  const a = await autorizar(req, deps, true);
  if (a instanceof Response) return a;
  if (!ID.test(id)) return problema(400, 'Identificador inválido');
  let crudo: unknown;
  try { crudo = await req.json(); } catch { return problema(400, 'JSON inválido'); }
  const r = SolicitudCambioSchema.safeParse(crudo);
  if (!r.success) return problema(400, 'Datos inválidos');
  try {
    const s = await deps.actualizar(a.negocioId, id, r.data);
    return s ? json(s) : problema(404, 'Solicitud no encontrada');
  } catch { return problema(500, 'No se pudo guardar'); }
}

export async function deleteSolicitud(req: Request, id: string, deps: DepsSolicitudes): Promise<Response> {
  const a = await autorizar(req, deps, true);
  if (a instanceof Response) return a;
  if (!ID.test(id)) return problema(400, 'Identificador inválido');
  try { return (await deps.borrar(a.negocioId, id)) ? new Response(null, { status: 204 }) : problema(404, 'Solicitud no encontrada'); }
  catch { return problema(500, 'No se pudo borrar'); }
}

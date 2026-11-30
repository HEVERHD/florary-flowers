import { SyncSchema, type SyncBody } from '../esquemas.ts';
import type { Ajustes, Cliente, Documento, Insumo, ItemCatalogo } from '../tipos.ts';

/**
 * Núcleo de la API, sin dependencias de Next, Prisma ni Better Auth (se inyectan),
 * para poder probar 401/403/400/429 sin base de datos.
 *
 * Reglas: la identidad sale de la sesión y el negocio de la tabla "miembro";
 * nunca se acepta negocio ni base de datos desde el cliente. Errores en RFC 9457 sin detalle interno.
 */
export interface DatosNegocio {
  ajustes: Ajustes;
  documentos: Documento[];
  catalogo: ItemCatalogo[];
  insumos: Insumo[];
  clientes: Cliente[];
}

export interface Deps {
  sesion: (req: Request) => Promise<{ email: string } | null>;
  miembro: (email: string) => Promise<{ negocioId: string; rol: string } | null>;
  leer: (negocioId: string) => Promise<DatosNegocio>;
  escribir: (negocioId: string, cambios: SyncBody) => Promise<void>;
  /** true si la clave todavía tiene cupo. */
  limite: (clave: string) => boolean;
  /** Origen público esperado (BETTER_AUTH_URL). */
  origenPublico?: string;
}

const MAX_CUERPO = 4 * 1024 * 1024;

export function problema(status: number, title: string, detail?: string, extra?: Record<string, unknown>): Response {
  return new Response(JSON.stringify({ type: 'about:blank', title, status, ...(detail ? { detail } : {}), ...extra }), {
    status,
    headers: { 'Content-Type': 'application/problem+json', 'Cache-Control': 'no-store' },
  });
}

export const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export type DepsAuth = Pick<Deps, 'sesion' | 'miembro' | 'limite' | 'origenPublico'>;

export async function autorizar(req: Request, deps: DepsAuth, mutacion: boolean): Promise<{ negocioId: string } | Response> {
  if (mutacion) {
    // Defensa CSRF: las escrituras solo se aceptan desde el propio sitio.
    const origen = req.headers.get('origin');
    const permitidos = new Set([new URL(req.url).origin, deps.origenPublico].filter(Boolean));
    if (!origen || !permitidos.has(origen)) return problema(403, 'Origen no permitido');
  }
  let sesion: { email: string } | null;
  try { sesion = await deps.sesion(req); } catch { return problema(503, 'Servicio no disponible'); }
  if (!sesion?.email) return problema(401, 'No autenticado', 'Inicia sesión para continuar.');
  if (!deps.limite(sesion.email.toLowerCase())) {
    const r = problema(429, 'Demasiadas solicitudes', 'Espera un momento e intenta de nuevo.');
    r.headers.set('Retry-After', '60');
    return r;
  }
  const m = await deps.miembro(sesion.email);
  if (!m) return problema(403, 'Sin acceso', 'Este correo no tiene acceso al panel.');
  return { negocioId: m.negocioId };
}

export async function getDatos(req: Request, deps: Deps): Promise<Response> {
  const a = await autorizar(req, deps, false);
  if (a instanceof Response) return a;
  try {
    return json(await deps.leer(a.negocioId));
  } catch {
    return problema(500, 'No se pudieron cargar los datos');
  }
}

export async function postSync(req: Request, deps: Deps): Promise<Response> {
  const a = await autorizar(req, deps, true);
  if (a instanceof Response) return a;
  if (!(req.headers.get('content-type') ?? '').includes('application/json')) return problema(415, 'Se espera JSON');
  const texto = await req.text();
  if (texto.length > MAX_CUERPO) return problema(413, 'Solicitud demasiado grande');
  let crudo: unknown;
  try { crudo = JSON.parse(texto); } catch { return problema(400, 'JSON inválido'); }
  const r = SyncSchema.safeParse(crudo);
  if (!r.success) {
    return problema(400, 'Datos inválidos', 'Revisa los campos indicados.', {
      'invalid-params': r.error.issues.slice(0, 20).map((i) => ({ name: i.path.join('.'), reason: i.message })),
    });
  }
  try {
    await deps.escribir(a.negocioId, r.data);
  } catch {
    return problema(500, 'No se pudo guardar');
  }
  return json({ ok: true });
}

/* ---------- límite de solicitudes en memoria (por instancia) ---------- */
export function crearLimitador(maximo: number, ventanaMs: number, ahora: () => number = Date.now) {
  const cubetas = new Map<string, { n: number; reinicio: number }>();
  return (clave: string): boolean => {
    const t = ahora();
    const c = cubetas.get(clave);
    if (!c || c.reinicio <= t) { cubetas.set(clave, { n: 1, reinicio: t + ventanaMs }); return true; }
    c.n++;
    return c.n <= maximo;
  };
}

import { BusquedaLugarSchema, DistanciaSchema } from '../esquemas.ts';
import { autorizar, json, problema, type DepsAuth } from './api.ts';
import type { Distancia, SugerenciaLugar } from './mapas.ts';

/** Búsqueda de lugares y distancia, solo para miembros del panel. Dependencias inyectadas para pruebas. */
export interface DepsLugares extends DepsAuth {
  clave: () => string | null;
  buscar: (clave: string, q: string, sesion?: string) => Promise<SugerenciaLugar[]>;
  /** Dirección del taller guardada en Ajustes del negocio (nunca desde el cliente). */
  origen: (negocioId: string) => Promise<string>;
  distancia: (clave: string, origen: string, destino: string) => Promise<Distancia | null>;
}

const parametros = (req: Request) => Object.fromEntries(new URL(req.url).searchParams);

export async function getLugares(req: Request, deps: DepsLugares): Promise<Response> {
  const a = await autorizar(req, deps, false);
  if (a instanceof Response) return a;
  const clave = deps.clave();
  if (!clave) return problema(503, 'Búsqueda de lugares no configurada');
  const r = BusquedaLugarSchema.safeParse(parametros(req));
  if (!r.success) return problema(400, 'Búsqueda inválida');
  try { return json({ sugerencias: await deps.buscar(clave, r.data.q, r.data.sesion) }); }
  catch { return problema(502, 'No se pudo consultar Google Maps'); }
}

export async function getDistancia(req: Request, deps: DepsLugares): Promise<Response> {
  const a = await autorizar(req, deps, false);
  if (a instanceof Response) return a;
  const clave = deps.clave();
  if (!clave) return problema(503, 'Cálculo de distancias no configurado');
  const r = DistanciaSchema.safeParse(parametros(req));
  if (!r.success) return problema(400, 'Destino inválido');
  const origen = (await deps.origen(a.negocioId)).trim();
  if (!origen) return problema(409, 'Falta la dirección del taller', 'Agrégala en Ajustes → Negocio.');
  try {
    const d = await deps.distancia(clave, origen, r.data.destino);
    return d ? json(d) : problema(404, 'No se encontró una ruta a ese lugar');
  } catch { return problema(502, 'No se pudo consultar Google Maps'); }
}

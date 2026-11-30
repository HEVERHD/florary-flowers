import { crearLimitador } from '@/lib/servidor/api.ts';
import { ajustesNegocio } from '@/lib/servidor/deps.ts';
import { claveMaps, urlMapaEstatico } from '@/lib/servidor/mapas.ts';

/**
 * Mapa de la página pública (Maps Static API). Lo arma el servidor:
 * la key no aparece en la página y el endpoint no acepta parámetros (no sirve como proxy abierto).
 */
export const dynamic = 'force-dynamic';

const limite = crearLimitador(30, 60_000);
let cache: { url: string; datos: ArrayBuffer; tipo: string; hasta: number } | null = null;

export async function GET(req: Request) {
  const clave = claveMaps();
  if (!clave) return new Response('No disponible', { status: 404 });
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';
  if (!limite(ip)) return new Response('Demasiadas solicitudes', { status: 429, headers: { 'Retry-After': '60' } });

  const negocioId = (process.env.FLORARY_NEGOCIO_ID ?? '').replace(/^"|"$/g, '').trim();
  let marcador: string | undefined;
  if (negocioId && process.env.DATABASE_URL) {
    const n = (await ajustesNegocio(negocioId).catch(() => null))?.negocio;
    if (n?.mostrarTallerEnMapa && n.direccionTaller?.trim()) marcador = n.direccionTaller.trim();
  }
  const url = urlMapaEstatico(clave, { marcador });
  if (!cache || cache.url !== url || cache.hasta < Date.now()) {
    const r = await fetch(url);
    if (!r.ok) return new Response('No disponible', { status: 502 });
    cache = { url, datos: await r.arrayBuffer(), tipo: r.headers.get('content-type') ?? 'image/png', hasta: Date.now() + 24 * 60 * 60 * 1000 };
  }
  return new Response(cache.datos, {
    headers: { 'Content-Type': cache.tipo, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
  });
}

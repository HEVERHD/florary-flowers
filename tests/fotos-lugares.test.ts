import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firmar, urlImagen } from '../lib/servidor/cloudinary.ts';
import { detectarTipo } from '../lib/servidor/imagen.ts';
import { deleteFoto, getFotos, patchFoto, postFoto, type DepsFotos } from '../lib/servidor/apiFotos.ts';
import { getDistancia, getLugares, type DepsLugares } from '../lib/servidor/apiLugares.ts';
import type { FotoVista } from '../lib/tipos.ts';

const ORIGEN = 'https://florary.example';
const NEGOCIO = '11111111-1111-4111-8111-111111111111';

test('firma de Cloudinary (vector de la documentación oficial, SHA-1)', () => {
  const firma = firmar({ eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop', public_id: 'sample_image', timestamp: 1315060510 }, 'abcd', 'sha1');
  assert.equal(firma, 'bfd09f95f331f558cbd1320e67aa8d488770583e');
});

test('firma ordena parámetros e ignora vacíos', () => {
  assert.equal(firmar({ b: 2, a: 1, c: '' }, 's'), firmar({ a: 1, b: 2 }, 's'));
});

test('URL de Cloudinary con transformación y versión', () => {
  assert.equal(urlImagen('demo', 'florary/eventos/abc', 17, 'f_auto,q_auto,w_640'), 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_640/v17/florary/eventos/abc');
});

test('tipo de imagen por bytes mágicos (no por extensión)', () => {
  assert.equal(detectarTipo(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), 'jpeg');
  assert.equal(detectarTipo(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'png');
  assert.equal(detectarTipo(new TextEncoder().encode('RIFF....WEBPVP8 ')), 'webp');
  assert.equal(detectarTipo(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>')), null);
  assert.equal(detectarTipo(new TextEncoder().encode('GIF89a')), null);
});

/* ---------- API de fotos ---------- */
const foto: FotoVista = { id: 'f1', titulo: '', categoria: '', orden: 1, publicada: true, ancho: 10, alto: 10, miniatura: 'x', imagen: 'y' };
function depsFotos(extra: Partial<DepsFotos> = {}) {
  const creadas: string[] = [];
  const d: DepsFotos = {
    sesion: async (req) => (req.headers.get('cookie') === 'ok' ? { email: 'a@gmail.com' } : req.headers.get('cookie') === 'intrusa' ? { email: 'x@gmail.com' } : null),
    miembro: async (e) => (e === 'a@gmail.com' ? { negocioId: NEGOCIO, rol: 'editor' } : null),
    limite: () => true,
    listar: async () => [foto],
    crear: async (n) => { creadas.push(n); return foto; },
    actualizar: async (_n, id) => (id === 'f1' ? foto : null),
    borrar: async (_n, id) => id === 'f1',
    disponible: () => true,
    ...extra,
  };
  return { d, creadas };
}
const subir = (bytes: Uint8Array, opts: { cookie?: string; origin?: string } = {}) => {
  const form = new FormData();
  form.append('archivo', new File([bytes as Uint8Array<ArrayBuffer>], 'foto.jpg', { type: 'image/jpeg' }));
  return new Request(`${ORIGEN}/api/fotos`, { method: 'POST', body: form, headers: { ...(opts.cookie ? { cookie: opts.cookie } : {}), origin: opts.origin ?? ORIGEN } });
};
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

test('fotos: sin sesión → 401, no miembro → 403, otro origen → 403', async () => {
  const { d, creadas } = depsFotos();
  assert.equal((await getFotos(new Request(`${ORIGEN}/api/fotos`), d)).status, 401);
  assert.equal((await getFotos(new Request(`${ORIGEN}/api/fotos`, { headers: { cookie: 'intrusa' } }), d)).status, 403);
  assert.equal((await postFoto(subir(JPG), d)).status, 401);
  assert.equal((await postFoto(subir(JPG, { cookie: 'intrusa' }), d)).status, 403);
  assert.equal((await postFoto(subir(JPG, { cookie: 'ok', origin: 'https://malo.example' }), d)).status, 403);
  assert.equal(creadas.length, 0);
});

test('fotos: SVG disfrazado de JPG → 415 y no se sube', async () => {
  const { d, creadas } = depsFotos();
  const r = await postFoto(subir(new TextEncoder().encode('<svg><script>alert(1)</script></svg>'), { cookie: 'ok' }), d);
  assert.equal(r.status, 415);
  assert.equal(creadas.length, 0);
});

test('fotos: sin Cloudinary configurado → 503', async () => {
  const { d } = depsFotos({ disponible: () => false });
  assert.equal((await postFoto(subir(JPG, { cookie: 'ok' }), d)).status, 503);
});

test('fotos: subida válida usa el negocio del miembro', async () => {
  const { d, creadas } = depsFotos();
  const r = await postFoto(subir(JPG, { cookie: 'ok' }), d);
  assert.equal(r.status, 201);
  assert.deepEqual(creadas, [NEGOCIO]);
});

test('fotos: PATCH valida campos y no acepta extras', async () => {
  const { d } = depsFotos();
  const patch = (cuerpo: unknown) => new Request(`${ORIGEN}/api/fotos/f1`, { method: 'PATCH', headers: { cookie: 'ok', origin: ORIGEN, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  assert.equal((await patchFoto(patch({ titulo: 'Boda' }), 'f1', d)).status, 200);
  assert.equal((await patchFoto(patch({ negocioId: 'otro' }), 'f1', d)).status, 400);
  assert.equal((await patchFoto(patch({ categoria: 'Inventada' }), 'f1', d)).status, 400);
  assert.equal((await patchFoto(patch({ titulo: 'x' }), 'no-existe', d)).status, 404);
  assert.equal((await patchFoto(patch({ titulo: 'x' }), '../../etc', d)).status, 400);
});

test('fotos: DELETE → 204 / 404', async () => {
  const { d } = depsFotos();
  const del = (id: string) => new Request(`${ORIGEN}/api/fotos/${id}`, { method: 'DELETE', headers: { cookie: 'ok', origin: ORIGEN } });
  assert.equal((await deleteFoto(del('f1'), 'f1', d)).status, 204);
  assert.equal((await deleteFoto(del('f2'), 'f2', d)).status, 404);
});

/* ---------- Lugares (Google Maps) ---------- */
function depsLugares(extra: Partial<DepsLugares> = {}) {
  const origenes: string[] = [];
  const d: DepsLugares = {
    sesion: async (req) => (req.headers.get('cookie') === 'ok' ? { email: 'a@gmail.com' } : null),
    miembro: async (e) => (e === 'a@gmail.com' ? { negocioId: NEGOCIO, rol: 'editor' } : null),
    limite: () => true,
    clave: () => 'clave-de-prueba',
    buscar: async () => [{ placeId: 'p', principal: 'Casa Rey Colonial', secundario: 'Manga, Cartagena', texto: 'Casa Rey Colonial, Manga, Cartagena' }],
    origen: async () => 'Taller, Cartagena',
    distancia: async (_c, o) => { origenes.push(o); return { metros: 7400, segundos: 1080 }; },
    ...extra,
  };
  return { d, origenes };
}
const get = (ruta: string, cookie?: string) => new Request(`${ORIGEN}${ruta}`, { headers: cookie ? { cookie } : {} });

test('lugares: sin sesión → 401; sin key → 503; búsqueda corta → 400', async () => {
  assert.equal((await getLugares(get('/api/lugares?q=casa'), depsLugares().d)).status, 401);
  assert.equal((await getLugares(get('/api/lugares?q=casa', 'ok'), depsLugares({ clave: () => null }).d)).status, 503);
  assert.equal((await getLugares(get('/api/lugares?q=c', 'ok'), depsLugares().d)).status, 400);
  const r = await getLugares(get('/api/lugares?q=casa%20rey', 'ok'), depsLugares().d);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).sugerencias[0].principal, 'Casa Rey Colonial');
});

test('distancia: el origen sale de Ajustes, nunca del cliente; sin taller → 409', async () => {
  const { d, origenes } = depsLugares();
  const r = await getDistancia(get('/api/lugares/distancia?destino=Casa%20Rey%20Colonial&origen=Otro%20lugar', 'ok'), d);
  assert.equal(r.status, 200);
  assert.deepEqual(origenes, ['Taller, Cartagena']);
  assert.equal((await getDistancia(get('/api/lugares/distancia?destino=Casa%20Rey', 'ok'), depsLugares({ origen: async () => '' }).d)).status, 409);
});

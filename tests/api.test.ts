import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearLimitador, getDatos, postSync, type Deps } from '../lib/servidor/api.ts';
import { AJUSTES_INICIALES } from '../lib/datosIniciales.ts';
import type { SyncBody } from '../lib/esquemas.ts';

const ORIGEN = 'https://florary.example';
const NEGOCIO_A = '11111111-1111-4111-8111-111111111111';

function deps(extra: Partial<Deps> = {}) {
  const escrituras: { negocioId: string; cambios: SyncBody }[] = [];
  const d: Deps = {
    sesion: async (req) => (req.headers.get('cookie') === 'sesion=ok' ? { email: 'Mama@Gmail.com' } : req.headers.get('cookie') === 'sesion=intrusa' ? { email: 'otra@gmail.com' } : null),
    miembro: async (email) => (email.toLowerCase() === 'mama@gmail.com' ? { negocioId: NEGOCIO_A, rol: 'editor' } : null),
    leer: async () => ({ ajustes: AJUSTES_INICIALES, documentos: [], catalogo: [], insumos: [], clientes: [] }),
    escribir: async (negocioId, cambios) => { escrituras.push({ negocioId, cambios }); },
    limite: () => true,
    ...extra,
  };
  return { d, escrituras };
}

const get = (cookie?: string) => new Request(`${ORIGEN}/api/datos`, { headers: cookie ? { cookie } : {} });
const post = (cuerpo: unknown, opts: { cookie?: string; origin?: string | null } = {}) => {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.origin !== null) headers.origin = opts.origin ?? ORIGEN;
  return new Request(`${ORIGEN}/api/sync`, { method: 'POST', headers, body: JSON.stringify(cuerpo) });
};

test('GET /api/datos sin sesión → 401 en formato RFC 9457', async () => {
  const r = await getDatos(get(), deps().d);
  assert.equal(r.status, 401);
  assert.equal(r.headers.get('content-type'), 'application/problem+json');
  const p = await r.json();
  assert.equal(p.status, 401);
  assert.ok(!('stack' in p));
});

test('GET /api/datos con correo que no es miembro → 403', async () => {
  const r = await getDatos(get('sesion=intrusa'), deps().d);
  assert.equal(r.status, 403);
});

test('GET /api/datos de un miembro → 200', async () => {
  const r = await getDatos(get('sesion=ok'), deps().d);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ajustes.negocio.nombre, 'Florary Flowers & Events');
});

test('POST /api/sync sin sesión → 401 y no escribe', async () => {
  const { d, escrituras } = deps();
  const r = await postSync(post({}), d);
  assert.equal(r.status, 401);
  assert.equal(escrituras.length, 0);
});

test('POST /api/sync de otro origen (CSRF) → 403', async () => {
  const { d, escrituras } = deps();
  assert.equal((await postSync(post({}, { cookie: 'sesion=ok', origin: 'https://malicioso.example' }), d)).status, 403);
  assert.equal((await postSync(post({}, { cookie: 'sesion=ok', origin: null }), d)).status, 403);
  assert.equal(escrituras.length, 0);
});

test('POST /api/sync de no miembro → 403 y no escribe', async () => {
  const { d, escrituras } = deps();
  const r = await postSync(post({}, { cookie: 'sesion=intrusa' }), d);
  assert.equal(r.status, 403);
  assert.equal(escrituras.length, 0);
});

test('POST /api/sync no acepta negocio desde el cliente → 400', async () => {
  const { d, escrituras } = deps();
  const r = await postSync(post({ negocioId: 'otro-negocio' }, { cookie: 'sesion=ok' }), d);
  assert.equal(r.status, 400);
  assert.equal(escrituras.length, 0);
});

test('POST /api/sync valida el esquema → 400 con campos', async () => {
  const { d } = deps();
  const r = await postSync(post({ insumos: { guardar: [{ id: 'x', nombre: 'Rosa', precio: 'gratis' }] } }, { cookie: 'sesion=ok' }), d);
  assert.equal(r.status, 400);
  const p = await r.json();
  assert.ok(Array.isArray(p['invalid-params']) && p['invalid-params'].length > 0);
});

test('POST /api/sync válido escribe en el negocio del miembro (resuelto en el servidor)', async () => {
  const { d, escrituras } = deps();
  const insumo = { id: 'rosa1', categoria: 'flores', nombre: 'Rosa roja', precio: 25000, unidad: 'PQ', porPaquete: 24, revisar: false };
  const r = await postSync(post({ insumos: { guardar: [insumo], borrar: ['viejo'] } }, { cookie: 'sesion=ok' }), d);
  assert.equal(r.status, 200);
  assert.equal(escrituras.length, 1);
  assert.equal(escrituras[0].negocioId, NEGOCIO_A);
  assert.deepEqual(escrituras[0].cambios.insumos.borrar, ['viejo']);
  assert.equal(escrituras[0].cambios.documentos.guardar.length, 0);
});

test('límite de solicitudes → 429 con Retry-After', async () => {
  const { d } = deps({ limite: () => false });
  const r = await getDatos(get('sesion=ok'), d);
  assert.equal(r.status, 429);
  assert.equal(r.headers.get('retry-after'), '60');
});

test('limitador: cupo por ventana', () => {
  let t = 0;
  const lim = crearLimitador(2, 1000, () => t);
  assert.deepEqual([lim('a'), lim('a'), lim('a'), lim('b')], [true, true, false, true]);
  t = 1001;
  assert.equal(lim('a'), true);
});

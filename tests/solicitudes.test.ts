import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteSolicitud, getSolicitudes, patchSolicitud, postSolicitudPublica, type DepsSolicitudPublica, type DepsSolicitudes } from '../lib/servidor/apiSolicitudes.ts';
import { SyncSchema } from '../lib/esquemas.ts';
import { normalizar } from '../lib/datosIniciales.ts';
import { ESTILOS_LUGAR, INVITADOS, PRESUPUESTOS, SERVICIOS } from '../lib/opcionesSolicitud.ts';
import type { SolicitudPublica } from '../lib/esquemas.ts';
import type { Solicitud } from '../lib/tipos.ts';

const ORIGEN = 'https://florary.example';
const NEGOCIO = '11111111-1111-4111-8111-111111111111';

// Datos ficticios (nunca personas reales).
const valida = {
  nombre: 'Persona de Prueba', correo: 'prueba@example.com', prefijo: '+57', telefono: '300 000 0000',
  servicio: SERVICIOS[0], fechaEvento: '2027-05-20', estiloLugar: ESTILOS_LUGAR[0], lugar: 'Hotel de prueba',
  invitados: INVITADOS[0], presupuesto: PRESUPUESTOS[0], mensaje: 'Tonos blancos', autorizaDatos: true, sitioWeb: '',
};

function depsPublica(extra: Partial<DepsSolicitudPublica> = {}) {
  const guardadas: { negocioId: string; s: SolicitudPublica }[] = [];
  const d: DepsSolicitudPublica = {
    negocioId: () => NEGOCIO,
    guardar: async (negocioId, s) => { guardadas.push({ negocioId, s }); },
    limiteIp: () => true,
    limiteDia: () => true,
    origenPublico: ORIGEN,
    ...extra,
  };
  return { d, guardadas };
}
const enviar = (cuerpo: unknown, opts: { origin?: string | null; tipo?: string } = {}) => new Request(`${ORIGEN}/api/solicitudes`, {
  method: 'POST',
  headers: { 'content-type': opts.tipo ?? 'application/json', ...(opts.origin === null ? {} : { origin: opts.origin ?? ORIGEN }), 'x-forwarded-for': '203.0.113.5' },
  body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
});

test('solicitud válida se guarda en el negocio del servidor (201)', async () => {
  const { d, guardadas } = depsPublica();
  const r = await postSolicitudPublica(enviar(valida), d);
  assert.equal(r.status, 201);
  assert.equal(guardadas.length, 1);
  assert.equal(guardadas[0].negocioId, NEGOCIO);
  assert.equal(guardadas[0].s.nombre, 'Persona de Prueba');
});

test('el visitante no puede elegir negocio ni mandar campos extra', async () => {
  const { d, guardadas } = depsPublica();
  const r = await postSolicitudPublica(enviar({ ...valida, negocioId: '22222222-2222-4222-8222-222222222222' }), d);
  assert.equal(r.status, 400);
  assert.equal(guardadas.length, 0);
});

test('sin autorización de datos (Ley 1581) se rechaza', async () => {
  const { d, guardadas } = depsPublica();
  for (const autorizaDatos of [false, 'si', undefined]) {
    const r = await postSolicitudPublica(enviar({ ...valida, autorizaDatos }), d);
    assert.equal(r.status, 400);
  }
  assert.equal(guardadas.length, 0);
});

test('campo trampa lleno: responde 201 pero no guarda', async () => {
  const { d, guardadas } = depsPublica();
  const r = await postSolicitudPublica(enviar({ ...valida, sitioWeb: 'http://spam.example' }), d);
  assert.equal(r.status, 201);
  assert.equal(guardadas.length, 0);
});

test('origen ajeno o ausente: 403', async () => {
  const { d, guardadas } = depsPublica();
  assert.equal((await postSolicitudPublica(enviar(valida, { origin: 'https://malo.example' }), d)).status, 403);
  assert.equal((await postSolicitudPublica(enviar(valida, { origin: null }), d)).status, 403);
  assert.equal(guardadas.length, 0);
});

test('límite por IP y diario: 429 con Retry-After', async () => {
  const porIp = await postSolicitudPublica(enviar(valida), depsPublica({ limiteIp: () => false }).d);
  assert.equal(porIp.status, 429);
  assert.ok(porIp.headers.get('retry-after'));
  assert.equal((await postSolicitudPublica(enviar(valida), depsPublica({ limiteDia: () => false }).d)).status, 429);
});

test('opciones fuera de la lista, correo inválido, JSON roto, tipo y tamaño', async () => {
  const { d, guardadas } = depsPublica();
  assert.equal((await postSolicitudPublica(enviar({ ...valida, servicio: 'Otra cosa' }), d)).status, 400);
  assert.equal((await postSolicitudPublica(enviar({ ...valida, correo: 'no-es-correo' }), d)).status, 400);
  assert.equal((await postSolicitudPublica(enviar({ ...valida, prefijo: '+999' }), d)).status, 400);
  assert.equal((await postSolicitudPublica(enviar({ ...valida, fechaEvento: '20/05/2027' }), d)).status, 400);
  assert.equal((await postSolicitudPublica(enviar('{roto'), d)).status, 400);
  assert.equal((await postSolicitudPublica(enviar(valida, { tipo: 'text/plain' }), d)).status, 415);
  assert.equal((await postSolicitudPublica(enviar({ ...valida, mensaje: 'x'.repeat(20_000) }), d)).status, 413);
  assert.equal(guardadas.length, 0);
});

test('errores en formato RFC 9457 sin detalle interno', async () => {
  const r = await postSolicitudPublica(enviar(valida), depsPublica({ guardar: async () => { throw new Error('conexión secreta a la BD'); } }).d);
  assert.equal(r.status, 500);
  assert.match(r.headers.get('content-type') ?? '', /application\/problem\+json/);
  assert.doesNotMatch(await r.text(), /secreta/);
});

test('sin negocio configurado: 503', async () => {
  assert.equal((await postSolicitudPublica(enviar(valida), depsPublica({ negocioId: () => null }).d)).status, 503);
});

/* ---------- Bandeja del panel ---------- */
const sol: Solicitud = {
  id: 's1', nombre: 'Persona de Prueba', correo: 'prueba@example.com', telefono: '+573000000000', servicio: SERVICIOS[0],
  fechaEvento: '', estiloLugar: ESTILOS_LUGAR[0], lugar: '', invitados: INVITADOS[0], presupuesto: PRESUPUESTOS[0],
  mensaje: '', estado: 'nueva', clienteId: null, creado: '2026-11-30T12:00:00.000Z',
};
function depsPanel() {
  const llamadas: string[] = [];
  const d: DepsSolicitudes = {
    sesion: async (req) => (req.headers.get('cookie') === 'ok' ? { email: 'a@gmail.com' } : req.headers.get('cookie') === 'intrusa' ? { email: 'x@gmail.com' } : null),
    miembro: async (e) => (e === 'a@gmail.com' ? { negocioId: NEGOCIO, rol: 'editor' } : null),
    limite: () => true,
    origenPublico: ORIGEN,
    listar: async (n) => { llamadas.push('listar:' + n); return [sol]; },
    actualizar: async (n, id, c) => { llamadas.push(`actualizar:${n}:${id}`); return id === 's1' ? { ...sol, ...c } : null; },
    borrar: async (n, id) => { llamadas.push(`borrar:${n}:${id}`); return id === 's1'; },
  };
  return { d, llamadas };
}
const pedir = (metodo: string, cookie?: string, cuerpo?: unknown) => new Request(`${ORIGEN}/api/solicitudes/s1`, {
  method: metodo,
  headers: { origin: ORIGEN, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
  body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
});

test('bandeja: 401 sin sesión, 403 si no es miembro', async () => {
  const { d, llamadas } = depsPanel();
  assert.equal((await getSolicitudes(pedir('GET'), d)).status, 401);
  assert.equal((await getSolicitudes(pedir('GET', 'intrusa'), d)).status, 403);
  assert.equal((await patchSolicitud(pedir('PATCH', 'intrusa', { estado: 'contactada' }), 's1', d)).status, 403);
  assert.equal((await deleteSolicitud(pedir('DELETE', 'intrusa'), 's1', d)).status, 403);
  assert.deepEqual(llamadas, []);
});

test('bandeja: el miembro lista, cambia estado y borra solo en su negocio', async () => {
  const { d, llamadas } = depsPanel();
  const g = await getSolicitudes(pedir('GET', 'ok'), d);
  assert.equal(g.status, 200);
  assert.equal((await g.json()).solicitudes.length, 1);
  const p = await patchSolicitud(pedir('PATCH', 'ok', { estado: 'convertida', clienteId: 'c1' }), 's1', d);
  assert.equal(p.status, 200);
  assert.equal((await p.json()).estado, 'convertida');
  assert.equal((await deleteSolicitud(pedir('DELETE', 'ok'), 's1', d)).status, 204);
  assert.equal((await deleteSolicitud(pedir('DELETE', 'ok'), 'otra', d)).status, 404);
  assert.ok(llamadas.every((l) => l.includes(NEGOCIO)));
});

test('bandeja: no se aceptan estados inventados ni otros campos', async () => {
  const { d } = depsPanel();
  assert.equal((await patchSolicitud(pedir('PATCH', 'ok', { estado: 'pagada' }), 's1', d)).status, 400);
  assert.equal((await patchSolicitud(pedir('PATCH', 'ok', { nombre: 'Otro' }), 's1', d)).status, 400);
  assert.equal((await patchSolicitud(pedir('PATCH', 'ok', { estado: 'contactada' }), '../x', d)).status, 400);
});

/* ---------- Clientes en la sincronización ---------- */
test('clientes viajan en la sincronización y se validan', () => {
  const cliente = { id: 'c1', nombre: 'Empresa de Prueba', tipoDoc: 'NIT', documento: '900000000', telefono: '', correo: '', ciudad: 'Cartagena', notas: '' };
  const ok = SyncSchema.safeParse({ clientes: { guardar: [cliente], borrar: [] } });
  assert.ok(ok.success, JSON.stringify(ok.error?.issues));
  assert.equal(SyncSchema.safeParse({ clientes: { guardar: [{ ...cliente, tipoDoc: 'RUT' }], borrar: [] } }).success, false);
});

test('datos viejos sin clientes se normalizan con lista vacía', () => {
  const n = normalizar({ documentos: [], catalogo: [], insumos: [] } as never);
  assert.deepEqual(n?.clientes, []);
});

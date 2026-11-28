/**
 * Prueba de aislamiento RLS con DOS negocios, contra una base real (ej. una rama de Neon de pruebas).
 * Se ejecuta solo si existen:
 *   TEST_MIGRACIONES_DATABASE_URL  rol dueño (para preparar datos)
 *   TEST_DATABASE_URL              rol florary_app (el mismo que usa la app)
 * con las migraciones ya aplicadas en esa base.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client.ts';

const urlDueno = process.env.TEST_MIGRACIONES_DATABASE_URL;
const urlApp = process.env.TEST_DATABASE_URL;
const omitir = !urlDueno || !urlApp ? 'sin TEST_DATABASE_URL / TEST_MIGRACIONES_DATABASE_URL' : false;

const A = crypto.randomUUID();
const B = crypto.randomUUID();
const correoA = `a-${A.slice(0, 8)}@prueba.test`;
const correoB = `b-${B.slice(0, 8)}@prueba.test`;
let dueno: PrismaClient;
let app: PrismaClient;

const comoNegocio = <T>(negocioId: string, fn: (tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0]) => Promise<T>) =>
  app.$transaction(async (tx) => { await tx.$executeRaw`SELECT set_config('app.negocio_id', ${negocioId}, true)`; return fn(tx); });

before(async () => {
  if (omitir) return;
  dueno = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlDueno! }) });
  app = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlApp! }) });
  for (const [id, correo] of [[A, correoA], [B, correoB]] as const) {
    await dueno.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.negocio_id', ${id}, true)`;
      await tx.negocio.create({ data: { id, nombre: 'Prueba ' + id.slice(0, 4), ajustes: {} } });
      await tx.miembro.create({ data: { email: correo, negocioId: id } });
      await tx.documento.create({ data: { negocioId: id, id: 'doc1', tipo: 'cotizacion', numero: 1, estado: 'borrador', cliente: 'cliente ' + id.slice(0, 4), contenido: {} } });
      await tx.insumo.create({ data: { negocioId: id, id: 'rosa', categoria: 'flores', nombre: 'Rosa', precio: 25000, unidad: 'PQ', porPaquete: 24 } });
    });
  }
});

after(async () => {
  if (omitir) return;
  for (const id of [A, B]) {
    await dueno.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.negocio_id', ${id}, true)`;
      await tx.negocio.deleteMany({ where: { id } }); // cascada: miembros, documentos, insumos
    });
  }
  await Promise.all([dueno.$disconnect(), app.$disconnect()]);
});

test('sin negocio fijado no se ve nada', { skip: omitir }, async () => {
  assert.equal(await app.documento.count(), 0);
  assert.equal(await app.insumo.count(), 0);
  assert.equal(await app.negocio.count(), 0);
});

test('el negocio A solo ve sus filas', { skip: omitir }, async () => {
  const docs = await comoNegocio(A, (tx) => tx.documento.findMany());
  assert.ok(docs.length >= 1);
  assert.ok(docs.every((d) => d.negocioId === A));
  const negocios = await comoNegocio(A, (tx) => tx.negocio.findMany());
  assert.deepEqual(negocios.map((n) => n.id), [A]);
});

test('A no puede modificar ni borrar filas de B', { skip: omitir }, async () => {
  const actualizados = await comoNegocio(A, (tx) => tx.insumo.updateMany({ where: { negocioId: B }, data: { precio: 1 } }));
  assert.equal(actualizados.count, 0);
  const borrados = await comoNegocio(A, (tx) => tx.documento.deleteMany({ where: { negocioId: B } }));
  assert.equal(borrados.count, 0);
  const deB = await comoNegocio(B, (tx) => tx.insumo.findFirst({ where: { id: 'rosa' } }));
  assert.equal(deB?.precio, 25000);
});

test('A no puede insertar filas a nombre de B (WITH CHECK)', { skip: omitir }, async () => {
  await assert.rejects(comoNegocio(A, (tx) => tx.documento.create({ data: { negocioId: B, id: 'intruso', tipo: 'cotizacion', numero: 9, estado: 'borrador', cliente: 'x', contenido: {} } })));
});

test('cada correo solo ve su propia membresía', { skip: omitir }, async () => {
  const visibles = await app.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.email', ${correoA}, true)`;
    return tx.miembro.findMany({ where: { email: { in: [correoA, correoB] } } });
  });
  assert.deepEqual(visibles.map((m) => m.email), [correoA]);
});

test('el rol de la app no puede hacer DDL', { skip: omitir }, async () => {
  await assert.rejects(app.$executeRawUnsafe('CREATE TABLE prueba_ddl (id int)'));
});

/**
 * Crea el negocio Florary, sus miembros (correos con acceso) y carga el catálogo y los insumos del Excel.
 * Se ejecuta con el rol dueño:  npm run db:semilla
 *
 * Variables (en .env local o en el pipeline, nunca en el repo):
 *   MIGRACIONES_DATABASE_URL  conexión con el rol dueño
 *   FLORARY_MIEMBROS          correos separados por coma, ej. "uno@gmail.com,otra@gmail.com"
 *
 * Es idempotente: si el primer correo ya pertenece a un negocio, solo agrega los miembros que falten.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../lib/generated/prisma/client.ts';
import { AJUSTES_INICIALES, catalogoInicial } from '../lib/datosIniciales.ts';
import { insumosIniciales } from '../lib/insumosExcel.ts';

try { process.loadEnvFile('.env'); } catch { /* variables del entorno */ }

const url = process.env.MIGRACIONES_DATABASE_URL;
const correos = (process.env.FLORARY_MIEMBROS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter((s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
if (!url) { console.error('Falta MIGRACIONES_DATABASE_URL'); process.exit(1); }
if (!correos.length) { console.error('Falta FLORARY_MIEMBROS (correos con acceso, separados por coma)'); process.exit(1); }

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

async function main() {
  const existente = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.email', ${correos[0]}, true)`;
    return tx.miembro.findUnique({ where: { email: correos[0] } });
  });
  const negocioId = existente?.negocioId ?? crypto.randomUUID();
  const nuevo = !existente;

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.negocio_id', ${negocioId}, true)`;
    if (nuevo) {
      await tx.negocio.create({ data: { id: negocioId, nombre: AJUSTES_INICIALES.negocio.nombre, ajustes: AJUSTES_INICIALES as unknown as Prisma.InputJsonValue } });
      const cat = catalogoInicial();
      await tx.catalogo.createMany({ data: cat.map((c, i) => ({ negocioId, id: c.id, descripcion: c.descripcion, precio: c.precio, categoria: c.categoria, orden: cat.length - i })) });
      const ins = insumosIniciales();
      await tx.insumo.createMany({ data: ins.map((x, i) => ({ negocioId, id: x.id, categoria: x.categoria, nombre: x.nombre, precio: x.precio, unidad: x.unidad, porPaquete: x.porPaquete, revisar: x.revisar, orden: ins.length - i })) });
    }
    for (const email of correos) {
      await tx.miembro.upsert({ where: { email }, create: { email, negocioId }, update: {} });
    }
  }, { timeout: 60_000 });

  console.log(nuevo ? `Negocio creado (${negocioId}) con catálogo e insumos.` : `Negocio existente (${negocioId}).`);
  console.log(`Miembros con acceso: ${correos.length}.`);
}

main().catch((e) => { console.error('Error en la semilla:', e instanceof Error ? e.message : e); process.exitCode = 1; }).finally(() => prisma.$disconnect());

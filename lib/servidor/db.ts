import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

/**
 * Cliente de Prisma con el rol de la app (florary_app: sin DDL ni BYPASSRLS).
 * Se crea al primer uso, así el build no necesita la base de datos.
 */
let cliente: PrismaClient | undefined;
const global = globalThis as unknown as { __floraryPrisma?: PrismaClient };

export function db(): PrismaClient {
  if (cliente) return cliente;
  if (global.__floraryPrisma) return (cliente = global.__floraryPrisma);
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL');
  cliente = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 5 }) });
  if (process.env.NODE_ENV !== 'production') global.__floraryPrisma = cliente; // evita fugas con el recargado en caliente
  return cliente;
}

export type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

/** Busca el negocio del correo de la sesión. RLS solo deja leer la propia fila de "miembro". */
export async function buscarMiembro(email: string): Promise<{ negocioId: string; rol: string } | null> {
  const correo = email.trim().toLowerCase();
  return db().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.email', ${correo}, true)`;
    const m = await tx.miembro.findUnique({ where: { email: correo }, select: { negocioId: true, rol: true } });
    return m ?? null;
  });
}

/** Ejecuta fn dentro de una transacción con el negocio fijado para RLS. */
export async function conNegocio<T>(negocioId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.negocio_id', ${negocioId}, true)`;
    return fn(tx);
  }, { timeout: 20_000 });
}

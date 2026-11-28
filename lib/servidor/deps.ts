import { crearLimitador, type Deps } from './api.ts';
import { auth } from './auth.ts';
import { buscarMiembro } from './db.ts';
import { escribirCambios, leerNegocio } from './repositorio.ts';

const limite = crearLimitador(120, 60_000);

/** Dependencias reales de la API (Better Auth + Prisma/Neon). */
export const depsReales: Deps = {
  sesion: async (req) => {
    const s = await auth().api.getSession({ headers: req.headers });
    return s?.user?.email ? { email: s.user.email } : null;
  },
  miembro: buscarMiembro,
  leer: leerNegocio,
  escribir: escribirCambios,
  limite,
  origenPublico: process.env.BETTER_AUTH_URL ? new URL(process.env.BETTER_AUTH_URL).origin : undefined,
};

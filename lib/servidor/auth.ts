import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { buscarMiembro, db } from './db.ts';

/**
 * Inicio de sesión solo con Google y solo para correos de la tabla "miembro".
 * Sesión en cookie HttpOnly + Secure (en producción), guardada en la base de datos.
 * Secretos (BETTER_AUTH_SECRET, GOOGLE_CLIENT_SECRET) solo por variables de entorno / gestor de secretos.
 */
let instancia: ReturnType<typeof crear> | undefined;

function crear() {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: prismaAdapter(db(), { provider: 'postgresql' }),
    emailAndPassword: { enabled: false },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? '',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
        prompt: 'select_account',
      },
    },
    user: {
      // Se ejecuta al crear el usuario y en cada inicio de sesión con Google.
      validateUserInfo: async ({ user }) => {
        const email = typeof user.email === 'string' ? user.email : '';
        if (!email || !(await buscarMiembro(email))) {
          return { error: 'sin_acceso', message: 'Este correo no tiene acceso al panel de Florary.' };
        }
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    advanced: { useSecureCookies: process.env.NODE_ENV === 'production' },
    rateLimit: { enabled: true, window: 60, max: 30 },
    telemetry: { enabled: false },
    plugins: [nextCookies()],
  });
}

export function auth() {
  return (instancia ??= crear());
}

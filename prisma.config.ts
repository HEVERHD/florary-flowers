import { defineConfig } from 'prisma/config';

// Prisma 7 no carga .env solo. En local se lee .env (ignorado por git); en el pipeline,
// la variable viene del gestor de secretos.
try { process.loadEnvFile('.env'); } catch { /* sin .env: se usan las variables del entorno */ }

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Las migraciones usan el rol dueño de la base. La app usa DATABASE_URL (rol florary_app).
  datasource: { url: process.env.MIGRACIONES_DATABASE_URL ?? '' },
});

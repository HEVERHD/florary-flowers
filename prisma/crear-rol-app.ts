/**
 * Crea el rol de la app por SQL (no desde la consola de Neon: allí los roles nacen con BYPASSRLS
 * y como miembros de neon_superuser, lo que anularía el RLS).
 *
 *   npm run db:rol-app
 *
 * - Usa MIGRACIONES_DATABASE_URL (rol dueño).
 * - Genera una contraseña aleatoria y la escribe SOLO en .env como DATABASE_URL (con pooling).
 *   No la imprime. En producción, guárdala en el gestor de secretos.
 * - Aplica los permisos mínimos (solo DML) y verifica que el rol no pueda saltarse el RLS.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import pg from 'pg';

process.loadEnvFile('.env');
const ROL = 'florary_app';
const urlDueno = new URL((process.env.MIGRACIONES_DATABASE_URL ?? '').replace(/^"|"$/g, ''));
urlDueno.searchParams.delete('channel_binding');
urlDueno.searchParams.set('sslmode', 'verify-full');

const c = new pg.Client({ connectionString: urlDueno.toString() });
await c.connect();

const existe = await c.query('SELECT rolbypassrls FROM pg_roles WHERE rolname = $1', [ROL]);
if (existe.rowCount) {
  console.error(`El rol ${ROL} ya existe. Si lo creaste desde la consola de Neon, bórralo allí (Roles → ⋮ → Delete) y vuelve a correr este script.`);
  await c.end();
  process.exit(1);
}

const clave = crypto.randomBytes(24).toString('base64url');
// El nombre del rol es una constante; la contraseña va como literal escapado por el servidor.
const { rows } = await c.query('SELECT format($1::text, $2::text) AS sql', [
  `CREATE ROLE ${ROL} LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS INHERIT`,
  clave,
]);
await c.query(rows[0].sql);

for (const s of [
  `REVOKE ALL ON SCHEMA public FROM ${ROL}`,
  `GRANT USAGE ON SCHEMA public TO ${ROL}`,
  `GRANT SELECT, INSERT, UPDATE, DELETE ON "user", "session", "account", "verification" TO ${ROL}`,
  `GRANT SELECT, UPDATE ON "negocio" TO ${ROL}`,
  `GRANT SELECT ON "miembro" TO ${ROL}`,
  `GRANT SELECT, INSERT, UPDATE, DELETE ON "documento", "catalogo", "insumo", "foto", "cliente", "solicitud", "asistente_uso" TO ${ROL}`,
  `REVOKE CREATE ON DATABASE "${urlDueno.pathname.slice(1)}" FROM ${ROL}`,
]) await c.query(s);

const v = await c.query(`SELECT rolsuper, rolcreatedb, rolcreaterole, rolbypassrls, rolreplication,
  (SELECT count(*) FROM pg_auth_members m WHERE m.member = r.oid) AS membresias,
  has_schema_privilege($1, 'public', 'CREATE') AS crea_en_public
  FROM pg_roles r WHERE rolname = $1`, [ROL]);
await c.end();
console.table(v.rows);
const r = v.rows[0];
if (r.rolsuper || r.rolcreatedb || r.rolcreaterole || r.rolbypassrls || r.rolreplication || Number(r.membresias) > 0 || r.crea_en_public) {
  console.error('El rol quedó con privilegios de más. Revisa antes de usarlo.');
  process.exit(1);
}

// Conexión de la app: mismo host con pooling (endpoint "-pooler").
const urlApp = new URL(urlDueno.toString());
urlApp.username = ROL;
urlApp.password = clave;
urlApp.hostname = urlApp.hostname.replace(/^(ep-[^.]+?)(-pooler)?\./, '$1-pooler.');

const lineas = fs.readFileSync('.env', 'utf8').split(/\r?\n/);
const i = lineas.findIndex((l) => l.startsWith('DATABASE_URL='));
const nueva = `DATABASE_URL="${urlApp.toString()}"`;
if (i >= 0) lineas[i] = nueva; else lineas.unshift(nueva);
fs.writeFileSync('.env', lineas.join('\n'));
console.log(`Rol ${ROL} creado con permisos mínimos. DATABASE_URL (con pooling) guardada en .env sin mostrar la contraseña.`);

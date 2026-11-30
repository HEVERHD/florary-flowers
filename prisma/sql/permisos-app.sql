-- Ejecutar con el rol dueño DESPUÉS de crear el rol florary_app en Neon
-- (Neon → proyecto → Roles → New role "florary_app"; la contraseña va al gestor de secretos, nunca al repo).

ALTER ROLE florary_app NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
REVOKE CREATE ON SCHEMA public FROM florary_app;
GRANT USAGE ON SCHEMA public TO florary_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "user", "session", "account", "verification" TO florary_app;
GRANT SELECT, UPDATE ON "negocio" TO florary_app;
GRANT SELECT ON "miembro" TO florary_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "documento", "catalogo", "insumo", "foto" TO florary_app;

-- Comprobación: debe devolver rolbypassrls = false
SELECT rolname, rolbypassrls, rolcreatedb, rolsuper FROM pg_roles WHERE rolname = 'florary_app';

-- Aislamiento por negocio con Row Level Security FORZADO.
-- La app fija en cada transacción:
--   app.negocio_id  → negocio del usuario (resuelto desde la sesión, nunca desde el cliente)
--   app.email       → correo de la sesión (solo para leer su propia membresía)
-- Sin esas variables, las consultas no devuelven filas.

ALTER TABLE "negocio"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "negocio"   FORCE  ROW LEVEL SECURITY;
ALTER TABLE "miembro"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "miembro"   FORCE  ROW LEVEL SECURITY;
ALTER TABLE "documento" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "documento" FORCE  ROW LEVEL SECURITY;
ALTER TABLE "catalogo"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "catalogo"  FORCE  ROW LEVEL SECURITY;
ALTER TABLE "insumo"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "insumo"    FORCE  ROW LEVEL SECURITY;

CREATE POLICY negocio_propio ON "negocio"
  USING ("id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);

-- Cada usuario solo puede leer su propia fila de membresía (para resolver su negocio).
CREATE POLICY miembro_propio ON "miembro" FOR SELECT
  USING ("email" = NULLIF(current_setting('app.email', true), ''));

-- Administración de miembros dentro del propio negocio (la app no tiene permiso de escritura: solo la semilla).
CREATE POLICY miembro_negocio ON "miembro"
  USING ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);

CREATE POLICY documento_negocio ON "documento"
  USING ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);

CREATE POLICY catalogo_negocio ON "catalogo"
  USING ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);

CREATE POLICY insumo_negocio ON "insumo"
  USING ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);

-- Permisos del rol de la app (se crea aparte, con su contraseña en el gestor de secretos).
-- Solo DML: sin DDL, sin crear objetos y sin BYPASSRLS.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'florary_app') THEN
    REVOKE CREATE ON SCHEMA public FROM florary_app;
    GRANT USAGE ON SCHEMA public TO florary_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON "user", "session", "account", "verification" TO florary_app;
    GRANT SELECT, UPDATE ON "negocio" TO florary_app;
    GRANT SELECT ON "miembro" TO florary_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON "documento", "catalogo", "insumo" TO florary_app;
  ELSE
    RAISE NOTICE 'El rol florary_app no existe todavía: créalo y vuelve a aplicar los permisos (prisma/sql/permisos-app.sql).';
  END IF;
END $$;

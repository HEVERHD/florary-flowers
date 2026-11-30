-- Aislamiento por negocio (RLS forzado) para "foto", igual que el resto de tablas del negocio.
ALTER TABLE "foto" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "foto" FORCE  ROW LEVEL SECURITY;

CREATE POLICY foto_negocio ON "foto"
  USING ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'florary_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "foto" TO florary_app;
  END IF;
END $$;

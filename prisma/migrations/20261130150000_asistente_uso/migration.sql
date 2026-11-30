-- Gasto del asistente por negocio y mes (tope mensual). No guarda preguntas ni respuestas.
CREATE TABLE "asistente_uso" (
    "negocioId" UUID NOT NULL,
    "mes" TEXT NOT NULL,
    "microUsd" BIGINT NOT NULL DEFAULT 0,
    "consultas" INTEGER NOT NULL DEFAULT 0,
    "actualizado" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asistente_uso_pkey" PRIMARY KEY ("negocioId","mes")
);

ALTER TABLE "asistente_uso" ADD CONSTRAINT "asistente_uso_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "negocio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Aislamiento por negocio (RLS forzado).
ALTER TABLE "asistente_uso" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asistente_uso" FORCE  ROW LEVEL SECURITY;

CREATE POLICY asistente_uso_negocio ON "asistente_uso"
  USING ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'florary_app') THEN
    GRANT SELECT, INSERT, UPDATE ON "asistente_uso" TO florary_app;
  END IF;
END $$;

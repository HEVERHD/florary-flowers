-- CreateTable
CREATE TABLE "cliente" (
    "negocioId" UUID NOT NULL,
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipoDoc" TEXT NOT NULL DEFAULT '',
    "documento" TEXT NOT NULL DEFAULT '',
    "telefono" TEXT NOT NULL DEFAULT '',
    "correo" TEXT NOT NULL DEFAULT '',
    "ciudad" TEXT NOT NULL DEFAULT '',
    "notas" TEXT NOT NULL DEFAULT '',
    "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cliente_pkey" PRIMARY KEY ("negocioId","id")
);

-- CreateTable
CREATE TABLE "solicitud" (
    "negocioId" UUID NOT NULL,
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "correo" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "servicio" TEXT NOT NULL,
    "fechaEvento" TEXT NOT NULL DEFAULT '',
    "estiloLugar" TEXT NOT NULL DEFAULT '',
    "lugar" TEXT NOT NULL DEFAULT '',
    "invitados" TEXT NOT NULL DEFAULT '',
    "presupuesto" TEXT NOT NULL DEFAULT '',
    "mensaje" TEXT NOT NULL DEFAULT '',
    "estado" TEXT NOT NULL DEFAULT 'nueva',
    "clienteId" TEXT,
    "autorizaDatos" BOOLEAN NOT NULL,
    "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "solicitud_pkey" PRIMARY KEY ("negocioId","id")
);

-- CreateIndex
CREATE INDEX "solicitud_negocioId_estado_creado_idx" ON "solicitud"("negocioId", "estado", "creado");

-- AddForeignKey
ALTER TABLE "cliente" ADD CONSTRAINT "cliente_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "negocio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitud" ADD CONSTRAINT "solicitud_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "negocio"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Aislamiento por negocio (RLS forzado): datos personales de clientes y solicitudes.
ALTER TABLE "cliente"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cliente"   FORCE  ROW LEVEL SECURITY;
ALTER TABLE "solicitud" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "solicitud" FORCE  ROW LEVEL SECURITY;

CREATE POLICY cliente_negocio ON "cliente"
  USING ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);

CREATE POLICY solicitud_negocio ON "solicitud"
  USING ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocioId" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'florary_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "cliente", "solicitud" TO florary_app;
  END IF;
END $$;

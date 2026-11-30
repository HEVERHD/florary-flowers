-- Fotos de eventos para el carrusel de la página pública.
-- Nota: la primera versión de este archivo incluía un DROP de "playing_with_neon" (tabla de ejemplo de Neon,
-- ajena a la app) que se aplicó por error en la base de producción el 2026-11-28. Se quitó del archivo para que
-- no se ejecute en otras bases; el checksum en _prisma_migrations se actualizó a esta versión.

-- CreateTable
CREATE TABLE "foto" (
    "negocioId" UUID NOT NULL,
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL DEFAULT '',
    "categoria" TEXT NOT NULL DEFAULT '',
    "orden" INTEGER NOT NULL DEFAULT 0,
    "publicada" BOOLEAN NOT NULL DEFAULT true,
    "ancho" INTEGER NOT NULL,
    "alto" INTEGER NOT NULL,
    "imagen" BYTEA NOT NULL,
    "miniatura" BYTEA NOT NULL,
    "creado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "foto_pkey" PRIMARY KEY ("negocioId","id")
);

-- CreateIndex
CREATE INDEX "foto_negocioId_publicada_orden_idx" ON "foto"("negocioId", "publicada", "orden");

-- AddForeignKey
ALTER TABLE "foto" ADD CONSTRAINT "foto_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "negocio"("id") ON DELETE CASCADE ON UPDATE CASCADE;


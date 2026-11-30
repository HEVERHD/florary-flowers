-- Las imágenes pasan a Cloudinary: en la base solo queda el registro de cada foto.
-- La tabla estaba vacía al aplicar este cambio.
ALTER TABLE "foto" DROP COLUMN "imagen";
ALTER TABLE "foto" DROP COLUMN "miniatura";
ALTER TABLE "foto" ADD COLUMN "publicId" TEXT NOT NULL;
ALTER TABLE "foto" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;

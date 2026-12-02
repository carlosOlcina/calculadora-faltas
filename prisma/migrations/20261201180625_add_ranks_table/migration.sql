-- CreateTable
CREATE TABLE "rangos" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nombre" TEXT NOT NULL,
    "porcentaje_ausencia" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "rangos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "rangos_nombre_key" ON "rangos"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "rangos_porcentaje_ausencia_key" ON "rangos"("porcentaje_ausencia");

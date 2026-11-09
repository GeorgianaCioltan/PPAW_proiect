-- AlterTable
ALTER TABLE "Joc" ALTER COLUMN "Titlu" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Turneu" ADD COLUMN     "Reguli" TEXT;

-- AlterTable
ALTER TABLE "Utilizator" ADD COLUMN     "AvatarUrl" VARCHAR(255);

-- CreateTable
CREATE TABLE "Sponsor" (
    "Id" SERIAL NOT NULL,
    "NumeSponsor" VARCHAR(100) NOT NULL,
    "SumaOferita" DECIMAL(10,2),

    CONSTRAINT "Sponsor_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Notificare" (
    "Id" SERIAL NOT NULL,
    "Titlu" VARCHAR(150) NOT NULL,
    "Mesaj" VARCHAR(500) NOT NULL,
    "DataCreare" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notificare_pkey" PRIMARY KEY ("Id")
);

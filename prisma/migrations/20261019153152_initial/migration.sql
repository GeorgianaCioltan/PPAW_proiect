-- CreateTable
CREATE TABLE "Discount" (
    "Id" SERIAL NOT NULL,
    "NumeDiscount" VARCHAR(100) NOT NULL,
    "Procent" DECIMAL(5,2) NOT NULL,
    "CriteriuMinScor" INTEGER NOT NULL,

    CONSTRAINT "Discount_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Echipa" (
    "Id" SERIAL NOT NULL,
    "NumeEchipa" VARCHAR(100) NOT NULL,
    "CapitanId" INTEGER NOT NULL,
    "DataInfiintare" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Echipa_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Factura" (
    "Id" SERIAL NOT NULL,
    "InscriereId" INTEGER NOT NULL,
    "SerieFactura" VARCHAR(50) NOT NULL,
    "SumaTotala" DECIMAL(10,2) NOT NULL,
    "DataEmitere" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Factura_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "FeedbackComportament" (
    "Id" SERIAL NOT NULL,
    "EvaluatorId" INTEGER NOT NULL,
    "EvaluatId" INTEGER NOT NULL,
    "TurneuId" INTEGER NOT NULL,
    "MeciId" INTEGER,
    "TipFeedback" VARCHAR(50) NOT NULL,
    "Stele" INTEGER,
    "Motiv" VARCHAR(500),
    "ImpactScor" INTEGER NOT NULL,
    "DataInregistrare" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackComportament_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Inscriere" (
    "Id" SERIAL NOT NULL,
    "TurneuId" INTEGER NOT NULL,
    "UtilizatorId" INTEGER NOT NULL,
    "DiscountId" INTEGER,
    "ScorFairPlayCalculat" INTEGER,
    "TaxaStandard" DECIMAL(10,2) NOT NULL,
    "TaxaFinala" DECIMAL(10,2) NOT NULL,
    "DataInscriere" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "StatusPlata" VARCHAR(50) DEFAULT 'Neplatit',

    CONSTRAINT "Inscriere_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Joc" (
    "Id" SERIAL NOT NULL,
    "Titlu" VARCHAR(100) NOT NULL,
    "Format" VARCHAR(50),

    CONSTRAINT "Joc_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Meci" (
    "Id" SERIAL NOT NULL,
    "TurneuId" INTEGER NOT NULL,
    "Echipa1Id" INTEGER NOT NULL,
    "Echipa2Id" INTEGER NOT NULL,
    "DataMeci" TIMESTAMP(6),
    "ScorEchipa1" INTEGER DEFAULT 0,
    "ScorEchipa2" INTEGER DEFAULT 0,

    CONSTRAINT "Meci_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "MembruEchipa" (
    "EchipaId" INTEGER NOT NULL,
    "UtilizatorId" INTEGER NOT NULL,
    "DataAlaturare" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MembruEchipa_pkey" PRIMARY KEY ("EchipaId","UtilizatorId")
);

-- CreateTable
CREATE TABLE "MesajDirect" (
    "Id" SERIAL NOT NULL,
    "ExpeditorId" INTEGER NOT NULL,
    "DestinatarId" INTEGER NOT NULL,
    "Continut" VARCHAR(1000) NOT NULL,
    "DataTrimitere" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "EsteCitit" BOOLEAN DEFAULT false,

    CONSTRAINT "MesajDirect_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Turneu" (
    "Id" SERIAL NOT NULL,
    "JocId" INTEGER NOT NULL,
    "NumeTurneu" VARCHAR(100) NOT NULL,
    "DataInceput" TIMESTAMP(6),
    "DataSfarsit" TIMESTAMP(6),
    "TaxaStandardInscriere" DECIMAL(10,2) NOT NULL,
    "Status" VARCHAR(50) DEFAULT 'Programat',

    CONSTRAINT "Turneu_pkey" PRIMARY KEY ("Id")
);

-- CreateTable
CREATE TABLE "Utilizator" (
    "Id" SERIAL NOT NULL,
    "Username" VARCHAR(100) NOT NULL,
    "Email" VARCHAR(100) NOT NULL,
    "ParolaHash" VARCHAR(255) NOT NULL,
    "DataCreare" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Utilizator_pkey" PRIMARY KEY ("Id")
);

-- AddForeignKey
ALTER TABLE "Echipa" ADD CONSTRAINT "Echipa_CapitanId_fkey" FOREIGN KEY ("CapitanId") REFERENCES "Utilizator"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Factura" ADD CONSTRAINT "Factura_InscriereId_fkey" FOREIGN KEY ("InscriereId") REFERENCES "Inscriere"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "FeedbackComportament" ADD CONSTRAINT "FeedbackComportament_EvaluatId_fkey" FOREIGN KEY ("EvaluatId") REFERENCES "Utilizator"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "FeedbackComportament" ADD CONSTRAINT "FeedbackComportament_EvaluatorId_fkey" FOREIGN KEY ("EvaluatorId") REFERENCES "Utilizator"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "FeedbackComportament" ADD CONSTRAINT "FeedbackComportament_MeciId_fkey" FOREIGN KEY ("MeciId") REFERENCES "Meci"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "FeedbackComportament" ADD CONSTRAINT "FeedbackComportament_TurneuId_fkey" FOREIGN KEY ("TurneuId") REFERENCES "Turneu"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Inscriere" ADD CONSTRAINT "Inscriere_DiscountId_fkey" FOREIGN KEY ("DiscountId") REFERENCES "Discount"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Inscriere" ADD CONSTRAINT "Inscriere_TurneuId_fkey" FOREIGN KEY ("TurneuId") REFERENCES "Turneu"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Inscriere" ADD CONSTRAINT "Inscriere_UtilizatorId_fkey" FOREIGN KEY ("UtilizatorId") REFERENCES "Utilizator"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Meci" ADD CONSTRAINT "Meci_Echipa1Id_fkey" FOREIGN KEY ("Echipa1Id") REFERENCES "Echipa"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Meci" ADD CONSTRAINT "Meci_Echipa2Id_fkey" FOREIGN KEY ("Echipa2Id") REFERENCES "Echipa"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Meci" ADD CONSTRAINT "Meci_TurneuId_fkey" FOREIGN KEY ("TurneuId") REFERENCES "Turneu"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MembruEchipa" ADD CONSTRAINT "MembruEchipa_EchipaId_fkey" FOREIGN KEY ("EchipaId") REFERENCES "Echipa"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MembruEchipa" ADD CONSTRAINT "MembruEchipa_UtilizatorId_fkey" FOREIGN KEY ("UtilizatorId") REFERENCES "Utilizator"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MesajDirect" ADD CONSTRAINT "MesajDirect_DestinatarId_fkey" FOREIGN KEY ("DestinatarId") REFERENCES "Utilizator"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "MesajDirect" ADD CONSTRAINT "MesajDirect_ExpeditorId_fkey" FOREIGN KEY ("ExpeditorId") REFERENCES "Utilizator"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "Turneu" ADD CONSTRAINT "Turneu_JocId_fkey" FOREIGN KEY ("JocId") REFERENCES "Joc"("Id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- CreateTable
CREATE TABLE "Vessel" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "imoNumber" TEXT NOT NULL,
    "maxSpeed" DOUBLE PRECISION NOT NULL DEFAULT 15.0,
    "ecoSpeed" DOUBLE PRECISION NOT NULL DEFAULT 10.0,

    CONSTRAINT "Vessel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Voyage" (
    "id" TEXT NOT NULL,
    "vesselId" TEXT,
    "name" TEXT NOT NULL,
    "departurePort" TEXT NOT NULL,
    "arrivalPort" TEXT NOT NULL,
    "departureLat" DOUBLE PRECISION NOT NULL,
    "departureLon" DOUBLE PRECISION NOT NULL,
    "arrivalLat" DOUBLE PRECISION NOT NULL,
    "arrivalLon" DOUBLE PRECISION NOT NULL,
    "departureTime" TIMESTAMP(3) NOT NULL,
    "commandedSpeed" DOUBLE PRECISION NOT NULL,
    "bunkerPrice" DOUBLE PRECISION NOT NULL DEFAULT 600.0,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "estimatedETA" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Voyage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Waypoint" (
    "id" TEXT NOT NULL,
    "voyageId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "name" TEXT,

    CONSTRAINT "Waypoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Laycan" (
    "id" TEXT NOT NULL,
    "voyageId" TEXT NOT NULL,
    "windowOpen" TIMESTAMP(3) NOT NULL,
    "windowClose" TIMESTAMP(3) NOT NULL,
    "port" TEXT NOT NULL,

    CONSTRAINT "Laycan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL,
    "voyageId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Computation" (
    "id" TEXT NOT NULL,
    "voyageId" TEXT NOT NULL,
    "scenario" TEXT NOT NULL DEFAULT 'normal',
    "totalETA" TIMESTAMP(3) NOT NULL,
    "totalDelay" DOUBLE PRECISION NOT NULL,
    "totalFuelBurn" DOUBLE PRECISION NOT NULL,
    "totalFuelCost" DOUBLE PRECISION NOT NULL,
    "totalVoyageCost" DOUBLE PRECISION NOT NULL,
    "laycanMeetable" BOOLEAN NOT NULL,
    "laycanRiskPct" DOUBLE PRECISION NOT NULL,
    "recommendedSpeed" DOUBLE PRECISION NOT NULL,
    "weatherDataAge" INTEGER NOT NULL DEFAULT 0,
    "raw" JSONB NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Computation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Vessel_imoNumber_key" ON "Vessel"("imoNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Waypoint_voyageId_sequence_key" ON "Waypoint"("voyageId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "Laycan_voyageId_key" ON "Laycan"("voyageId");

-- AddForeignKey
ALTER TABLE "Voyage" ADD CONSTRAINT "Voyage_vesselId_fkey" FOREIGN KEY ("vesselId") REFERENCES "Vessel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Waypoint" ADD CONSTRAINT "Waypoint_voyageId_fkey" FOREIGN KEY ("voyageId") REFERENCES "Voyage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Laycan" ADD CONSTRAINT "Laycan_voyageId_fkey" FOREIGN KEY ("voyageId") REFERENCES "Voyage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_voyageId_fkey" FOREIGN KEY ("voyageId") REFERENCES "Voyage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Computation" ADD CONSTRAINT "Computation_voyageId_fkey" FOREIGN KEY ("voyageId") REFERENCES "Voyage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

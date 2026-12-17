-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('INFO', 'URGENT', 'CRITICAL');

-- CreateEnum
CREATE TYPE "AlertChannel" AS ENUM ('PUSH', 'WHATSAPP_AND_PUSH');

-- CreateEnum
CREATE TYPE "AlertAudience" AS ENUM ('ALL_MEMBERS', 'ADMINS_ONLY');

-- AlterTable
ALTER TABLE "SafeJourney" ADD COLUMN "spaceId" TEXT;

-- AlterTable
ALTER TABLE "SpacePost"
ADD COLUMN "evidenceRecordId" TEXT,
ADD COLUMN "evidenceSha256" TEXT,
ADD COLUMN "evidenceMerkleRoot" TEXT;

-- CreateTable
CREATE TABLE "SpaceAlertRule" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "severity" "AlertSeverity" NOT NULL DEFAULT 'URGENT',
    "channel" "AlertChannel" NOT NULL DEFAULT 'PUSH',
    "audience" "AlertAudience" NOT NULL DEFAULT 'ALL_MEMBERS',
    "requiresHold" BOOLEAN NOT NULL DEFAULT false,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "isPreset" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SpaceAlertRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SafeJourney_spaceId_idx" ON "SafeJourney"("spaceId");

-- CreateIndex
CREATE INDEX "SpaceAlertRule_spaceId_enabled_idx" ON "SpaceAlertRule"("spaceId", "enabled");

-- AddForeignKey
ALTER TABLE "SafeJourney" ADD CONSTRAINT "SafeJourney_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpaceAlertRule" ADD CONSTRAINT "SpaceAlertRule_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

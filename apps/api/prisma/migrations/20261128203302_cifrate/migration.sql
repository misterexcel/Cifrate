-- CreateEnum
CREATE TYPE "ExecutionMode" AS ENUM ('REAL', 'SIMULATION');

-- CreateEnum
CREATE TYPE "ContactStatus" AS ENUM ('INVITED', 'VERIFIED', 'REVOKED');

-- CreateEnum
CREATE TYPE "JourneyStatus" AS ENUM ('ACTIVE', 'COMPLETED_SAFE', 'ESCALATED_TIMEOUT', 'ESCALATED_DURESS', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EmergencyStatus" AS ENUM ('TRIGGERED', 'DISPATCHED', 'RESOLVED');

-- CreateEnum
CREATE TYPE "EvidenceType" AS ENUM ('AUDIO', 'IMAGE', 'DOCUMENT');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "didT3n" TEXT NOT NULL,
    "tenantIdHex" TEXT NOT NULL,
    "aliasPublic" TEXT NOT NULL DEFAULT 'Usuaria',
    "normalPinHash" TEXT NOT NULL,
    "duressPinHash" TEXT NOT NULL,
    "camouflagePreset" TEXT NOT NULL DEFAULT 'CLIMA_SANTIAGO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrustedContact" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "inviteTokenHash" TEXT NOT NULL,
    "inviteExpiresAt" TIMESTAMP(3) NOT NULL,
    "contactDidT3n" TEXT,
    "aliasLabel" TEXT NOT NULL,
    "vcReceiptId" TEXT,
    "status" "ContactStatus" NOT NULL DEFAULT 'INVITED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" TIMESTAMP(3),

    CONSTRAINT "TrustedContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentPolicy" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "t3MapKey" TEXT NOT NULL,
    "delegationTxHash" TEXT,
    "allowedActions" TEXT[],
    "defaultMode" "ExecutionMode" NOT NULL DEFAULT 'SIMULATION',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SafeJourney" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "mode" "ExecutionMode" NOT NULL DEFAULT 'REAL',
    "status" "JourneyStatus" NOT NULL DEFAULT 'ACTIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),
    "t3ReceiptId" TEXT,

    CONSTRAINT "SafeJourney_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmergencyEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" "ExecutionMode" NOT NULL,
    "isDuress" BOOLEAN NOT NULL DEFAULT false,
    "triggerSource" TEXT NOT NULL,
    "status" "EmergencyStatus" NOT NULL DEFAULT 'TRIGGERED',
    "t3InvokeId" TEXT,
    "merkleRoot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmergencyEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvidenceRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "evidenceType" "EvidenceType" NOT NULL,
    "mode" "ExecutionMode" NOT NULL DEFAULT 'REAL',
    "ciphertextHashSha256" TEXT NOT NULL,
    "cipherAlgorithm" TEXT NOT NULL DEFAULT 'AES-256-GCM',
    "storageObjectKey" TEXT NOT NULL,
    "t3MapKey" TEXT NOT NULL,
    "merkleRoot" TEXT,
    "t3Timestamp" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvidenceRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "T3TelemetryLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "operation" TEXT NOT NULL,
    "mode" "ExecutionMode" NOT NULL,
    "creditsConsumed" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "t3ReferenceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "T3TelemetryLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_didT3n_key" ON "User"("didT3n");

-- CreateIndex
CREATE UNIQUE INDEX "TrustedContact_inviteTokenHash_key" ON "TrustedContact"("inviteTokenHash");

-- CreateIndex
CREATE INDEX "TrustedContact_ownerId_status_idx" ON "TrustedContact"("ownerId", "status");

-- CreateIndex
CREATE INDEX "AgentPolicy_userId_isActive_idx" ON "AgentPolicy"("userId", "isActive");

-- CreateIndex
CREATE INDEX "SafeJourney_status_expiresAt_idx" ON "SafeJourney"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "SafeJourney_userId_startedAt_idx" ON "SafeJourney"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "EmergencyEvent_userId_createdAt_idx" ON "EmergencyEvent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "EvidenceRecord_userId_createdAt_idx" ON "EvidenceRecord"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "T3TelemetryLog_operation_createdAt_idx" ON "T3TelemetryLog"("operation", "createdAt");

-- AddForeignKey
ALTER TABLE "TrustedContact" ADD CONSTRAINT "TrustedContact_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentPolicy" ADD CONSTRAINT "AgentPolicy_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SafeJourney" ADD CONSTRAINT "SafeJourney_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmergencyEvent" ADD CONSTRAINT "EmergencyEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvidenceRecord" ADD CONSTRAINT "EvidenceRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "T3TelemetryLog" ADD CONSTRAINT "T3TelemetryLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateEnum
CREATE TYPE "WhistleblowStatus" AS ENUM ('RECEIVED', 'IN_REVIEW', 'RESOLVED');

-- AlterTable
ALTER TABLE "SpacePost"
  ADD COLUMN "caseStatus" "WhistleblowStatus",
  ADD COLUMN "resolutionNote" TEXT,
  ADD COLUMN "caseUpdatedAt" TIMESTAMP(3);

-- AlterEnum
ALTER TYPE "SpaceType" ADD VALUE IF NOT EXISTS 'ENTERPRISE';

-- AlterEnum
ALTER TYPE "SpacePostType" ADD VALUE IF NOT EXISTS 'WHISTLEBLOW';

-- AlterTable
ALTER TABLE "Space" ADD COLUMN "spaceDidT3n" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Space_spaceDidT3n_key" ON "Space"("spaceDidT3n");

-- AlterTable
ALTER TABLE "SpacePost"
ADD COLUMN "isAnonymous" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "isConfidential" BOOLEAN NOT NULL DEFAULT false;

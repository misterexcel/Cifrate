-- CreateEnum
CREATE TYPE "SpaceType" AS ENUM ('PROTECTION', 'FAMILY', 'NEIGHBORS', 'CLUB_DAO');

-- CreateEnum
CREATE TYPE "SpaceMemberRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');

-- CreateEnum
CREATE TYPE "SpacePostType" AS ENUM ('ANNOUNCEMENT', 'CHECKIN', 'COMMUNITY_ALERT', 'MINUTES', 'POLL');

-- CreateTable
CREATE TABLE "Space" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" "SpaceType" NOT NULL,
    "maxMembers" INTEGER NOT NULL DEFAULT 15,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Space_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpaceMember" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "userId" TEXT,
    "memberDidT3n" TEXT NOT NULL,
    "aliasLabel" TEXT NOT NULL,
    "role" "SpaceMemberRole" NOT NULL DEFAULT 'MEMBER',
    "vcRoleLabel" TEXT NOT NULL,
    "vcReceiptId" TEXT,
    "status" "ContactStatus" NOT NULL DEFAULT 'VERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SpaceMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpaceInvite" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "maxUses" INTEGER NOT NULL DEFAULT 1,
    "usesCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revoked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SpaceInvite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpacePost" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "authorUserId" TEXT,
    "authorAlias" TEXT NOT NULL,
    "authorDidT3n" TEXT NOT NULL,
    "type" "SpacePostType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "pollOptions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "votesJson" TEXT,
    "t3ReceiptId" TEXT,
    "merkleRoot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SpacePost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Space_ownerId_type_idx" ON "Space"("ownerId", "type");

-- CreateIndex
CREATE INDEX "SpaceMember_userId_status_idx" ON "SpaceMember"("userId", "status");

-- CreateIndex
CREATE INDEX "SpaceMember_memberDidT3n_status_idx" ON "SpaceMember"("memberDidT3n", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SpaceMember_spaceId_memberDidT3n_key" ON "SpaceMember"("spaceId", "memberDidT3n");

-- CreateIndex
CREATE UNIQUE INDEX "SpaceInvite_codeHash_key" ON "SpaceInvite"("codeHash");

-- CreateIndex
CREATE INDEX "SpaceInvite_spaceId_revoked_idx" ON "SpaceInvite"("spaceId", "revoked");

-- CreateIndex
CREATE INDEX "SpacePost_spaceId_createdAt_idx" ON "SpacePost"("spaceId", "createdAt");

-- AddForeignKey
ALTER TABLE "Space" ADD CONSTRAINT "Space_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpaceMember" ADD CONSTRAINT "SpaceMember_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpaceMember" ADD CONSTRAINT "SpaceMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpaceInvite" ADD CONSTRAINT "SpaceInvite_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpacePost" ADD CONSTRAINT "SpacePost_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "EvidenceRecord"
ADD COLUMN "encryptedBlob" BYTEA,
ADD COLUMN "ivBase64" TEXT,
ADD COLUMN "byteLength" INTEGER;

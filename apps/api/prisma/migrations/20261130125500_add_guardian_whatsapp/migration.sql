-- AlterTable
ALTER TABLE "TrustedContact"
ADD COLUMN "phoneCiphertext" TEXT,
ADD COLUMN "phoneHash" TEXT,
ADD COLUMN "phoneMasked" TEXT;

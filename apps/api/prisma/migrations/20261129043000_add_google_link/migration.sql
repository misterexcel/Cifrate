-- AlterTable
ALTER TABLE "User"
ADD COLUMN "googleSubHash" TEXT,
ADD COLUMN "emailHash" TEXT,
ADD COLUMN "linkedEmailMasked" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_googleSubHash_key" ON "User"("googleSubHash");

-- CreateIndex
CREATE UNIQUE INDEX "User_emailHash_key" ON "User"("emailHash");

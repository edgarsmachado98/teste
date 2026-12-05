-- AlterTable
ALTER TABLE "candidates" ADD COLUMN     "notes" TEXT,
ADD COLUMN     "tags" TEXT[],
ADD COLUMN     "talentPool" BOOLEAN NOT NULL DEFAULT false;

-- CreateEnum
CREATE TYPE "PreRegistrationStatus" AS ENUM ('PENDING', 'SENT', 'OPENED', 'COMPLETED', 'EXPIRED');

-- AlterTable
ALTER TABLE "candidates" ADD COLUMN     "address" TEXT,
ADD COLUMN     "availabilityDate" TEXT,
ADD COLUMN     "availableForTravel" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "birthDate" TIMESTAMP(3),
ADD COLUMN     "coverLetter" TEXT,
ADD COLUMN     "cpf" TEXT,
ADD COLUMN     "driverLicense" TEXT,
ADD COLUMN     "gender" TEXT,
ADD COLUMN     "hasOwnVehicle" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isPCD" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "languages" JSONB,
ADD COLUMN     "pcdDescription" TEXT,
ADD COLUMN     "portfolioUrl" TEXT,
ADD COLUMN     "referralContact" TEXT,
ADD COLUMN     "referralName" TEXT,
ADD COLUMN     "salaryExpectation" DOUBLE PRECISION,
ADD COLUMN     "whatsapp" TEXT,
ADD COLUMN     "zipCode" TEXT;

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "imapHost" TEXT,
ADD COLUMN     "imapPass" TEXT,
ADD COLUMN     "imapPort" INTEGER DEFAULT 993,
ADD COLUMN     "imapUser" TEXT;

-- CreateTable
CREATE TABLE "pre_registrations" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "senderEmail" TEXT NOT NULL,
    "senderName" TEXT,
    "resumeFileName" TEXT,
    "status" "PreRegistrationStatus" NOT NULL DEFAULT 'PENDING',
    "organizationId" TEXT NOT NULL,
    "candidateId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "pre_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pre_registrations_token_key" ON "pre_registrations"("token");

-- CreateIndex
CREATE INDEX "pre_registrations_organizationId_status_idx" ON "pre_registrations"("organizationId", "status");

-- CreateIndex
CREATE INDEX "pre_registrations_token_idx" ON "pre_registrations"("token");

-- AddForeignKey
ALTER TABLE "pre_registrations" ADD CONSTRAINT "pre_registrations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pre_registrations" ADD CONSTRAINT "pre_registrations_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

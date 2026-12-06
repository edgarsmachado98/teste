-- CreateEnum
CREATE TYPE "JobPlatform" AS ENUM ('LINKEDIN', 'INFOJOBS', 'INDEED', 'GLASSDOOR', 'CATHO', 'CAREERS_PAGE');

-- CreateEnum
CREATE TYPE "PostingStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'EXPIRED', 'REMOVED', 'ERROR');

-- CreateTable
CREATE TABLE "job_postings" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "platform" "JobPlatform" NOT NULL,
    "externalId" TEXT,
    "externalUrl" TEXT,
    "status" "PostingStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "metadata" JSONB,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_postings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_board_configs" (
    "id" TEXT NOT NULL,
    "platform" "JobPlatform" NOT NULL,
    "apiKey" TEXT,
    "apiSecret" TEXT,
    "accessToken" TEXT,
    "partnerId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_board_configs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_postings_organizationId_idx" ON "job_postings"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "job_postings_jobId_platform_key" ON "job_postings"("jobId", "platform");

-- CreateIndex
CREATE UNIQUE INDEX "job_board_configs_organizationId_platform_key" ON "job_board_configs"("organizationId", "platform");

-- AddForeignKey
ALTER TABLE "job_postings" ADD CONSTRAINT "job_postings_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_postings" ADD CONSTRAINT "job_postings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_board_configs" ADD CONSTRAINT "job_board_configs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

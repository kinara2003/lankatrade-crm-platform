-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OpportunityStage" ADD VALUE 'NEEDS_ANALYSIS';
ALTER TYPE "OpportunityStage" ADD VALUE 'PROPOSAL';

-- AlterTable
ALTER TABLE "opportunities" ADD COLUMN     "probability" INTEGER NOT NULL DEFAULT 20,
ALTER COLUMN "stage" SET DEFAULT 'QUALIFICATION';

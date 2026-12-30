-- Additive with a default, so the version still running during the
-- rolling deploy keeps inserting users without knowing the column.
-- Nobody is promoted here: granting ADMIN is a deliberate, manual step.

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('LEARNER', 'ADMIN');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'LEARNER';

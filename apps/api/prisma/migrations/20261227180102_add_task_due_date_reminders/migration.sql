-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "dueAt" TIMESTAMP(3),
ADD COLUMN     "reminderSentAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Task_completed_reminderSentAt_dueAt_idx" ON "Task"("completed", "reminderSentAt", "dueAt");

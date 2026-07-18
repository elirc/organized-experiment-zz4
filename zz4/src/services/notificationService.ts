/**
 * What this file does:
 * Queues and processes async notification jobs for request submissions and approval decisions.
 * What calls it:
 * src/services/requestService.ts, src/services/approvalService.ts, and src/app/api/worker/notifications/route.ts.
 * What it calls:
 * src/repositories/notificationJobRepository.ts and src/services/auditLogService.ts.
 * One thing a junior engineer would likely get wrong:
 * Treating notification delivery as authoritative business state instead of a retryable side effect.
 */
import type { DbClient } from "@/lib/db";
import { notificationJobRepository } from "@/repositories/notificationJobRepository";
import { auditLogService } from "@/services/auditLogService";

export const notificationService = {
  enqueueSubmission(requestId: string, stageNames: string[], actorId: string, db?: DbClient) {
    return notificationJobRepository
      .enqueue(
        {
          requestId,
          kind: "request.submitted",
          payload: { stageNames },
        },
        db,
      )
      .then((job) =>
        auditLogService.record(
          {
            entityType: "NOTIFICATION_JOB",
            entityId: job.id,
            action: "notification.enqueued",
            actorId,
            requestId,
            metadata: { kind: job.kind },
          },
          db,
        ),
      );
  },

  enqueueDecision(requestId: string, action: "APPROVE" | "REJECT", actorId: string, db?: DbClient) {
    return notificationJobRepository
      .enqueue(
        {
          requestId,
          kind: "request.decision",
          payload: { action },
        },
        db,
      )
      .then((job) =>
        auditLogService.record(
          {
            entityType: "NOTIFICATION_JOB",
            entityId: job.id,
            action: "notification.enqueued",
            actorId,
            requestId,
            metadata: { kind: job.kind, action },
          },
          db,
        ),
      );
  },

  async processPending(limit: number) {
    const jobs = await notificationJobRepository.listPending(limit);
    const processed = [];

    for (const job of jobs) {
      // ⚠️ SENIOR NOTE: We process jobs one-by-one here to keep the example readable.
      // A production worker would add leasing/locking so multiple workers cannot send the same notification concurrently.
      await notificationJobRepository.markProcessing(job.id);

      try {
        // In a real system this would call email or Slack providers. Here we preserve the outbox lifecycle for teaching.
        await notificationJobRepository.markSent(job.id);
        await auditLogService.record({
          entityType: "NOTIFICATION_JOB",
          entityId: job.id,
          action: "notification.sent",
          requestId: job.requestId,
          metadata: { kind: job.kind, recipientHint: job.request.submitter.email },
        });
        processed.push({ id: job.id, status: "SENT" });
      } catch (error) {
        await notificationJobRepository.markFailed(job.id, error instanceof Error ? error.message : "Unknown worker failure");
        processed.push({ id: job.id, status: "FAILED" });
      }
    }

    return {
      processedCount: processed.length,
      jobs: processed,
    };
  },
};

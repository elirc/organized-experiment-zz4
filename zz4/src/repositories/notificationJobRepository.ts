/**
 * What this file does:
 * Persists notification jobs so request submission and approvals can trigger async side effects without blocking the request.
 * What calls it:
 * src/services/notificationService.ts and request/approval services that enqueue work.
 * What it calls:
 * The shared Prisma client in src/lib/db.ts.
 * One thing a junior engineer would likely get wrong:
 * Sending notifications inline during the transaction, which turns a temporary email failure into a failed business action.
 */
import { NotificationJobStatus, Prisma } from "@prisma/client";

import { prisma, type DbClient } from "@/lib/db";

export const notificationJobRepository = {
  enqueue(
    input: {
      requestId: string;
      kind: string;
      payload: unknown;
    },
    db: DbClient = prisma,
  ) {
    return db.notificationJob.create({
      data: {
        requestId: input.requestId,
        kind: input.kind,
        payload: input.payload as Prisma.InputJsonValue,
      },
    });
  },

  listPending(limit: number, db: DbClient = prisma) {
    return db.notificationJob.findMany({
      where: { status: NotificationJobStatus.PENDING },
      orderBy: { createdAt: "asc" },
      take: limit,
      include: {
        request: {
          include: {
            submitter: true,
          },
        },
      },
    });
  },

  markProcessing(id: string, db: DbClient = prisma) {
    return db.notificationJob.update({
      where: { id },
      data: {
        status: NotificationJobStatus.PROCESSING,
        // ⚠️ SENIOR NOTE: Attempts increment before work starts so crashed workers still leave a retry trail.
        attempts: { increment: 1 },
      },
    });
  },

  markSent(id: string, db: DbClient = prisma) {
    return db.notificationJob.update({
      where: { id },
      data: {
        status: NotificationJobStatus.SENT,
        processedAt: new Date(),
        lastError: null,
      },
    });
  },

  markFailed(id: string, lastError: string, db: DbClient = prisma) {
    return db.notificationJob.update({
      where: { id },
      data: {
        status: NotificationJobStatus.FAILED,
        lastError,
      },
    });
  },
};

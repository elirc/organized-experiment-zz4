/**
 * What this file does:
 * Handles workflow-stage reads and writes, including queue queries, stage creation, and approval decision persistence.
 * What calls it:
 * src/services/requestService.ts during submission and src/services/approvalService.ts during review.
 * What it calls:
 * Prisma through src/lib/db.ts.
 * One thing a junior engineer would likely get wrong:
 * Updating request status without updating the concrete stage row, leaving the approval timeline internally inconsistent.
 */
import type { Role } from "@prisma/client";

import { prisma, type DbClient } from "@/lib/db";
import type { MaterializedStage } from "@/lib/workflows/engine";

export const approvalRepository = {
  createStages(requestId: string, stages: MaterializedStage[], db: DbClient = prisma) {
    return db.requestStage.createMany({
      data: stages.map((stage) => ({
        requestId,
        sequence: stage.sequence,
        name: stage.name,
        actorKind: stage.actorKind,
        requiredRole: stage.requiredRole,
        resolvedApproverId: stage.resolvedApproverId,
        minApprovals: stage.minApprovals,
        conditionSummary: stage.conditionSummary,
      })),
    });
  },

  findPendingStage(requestId: string, db: DbClient = prisma) {
    return db.requestStage.findFirst({
      where: {
        requestId,
        status: "PENDING",
      },
      orderBy: { sequence: "asc" },
      include: {
        decisions: true,
      },
    });
  },

  findQueueForActor(input: { userId: string; role: Role }, db: DbClient = prisma) {
    return db.requestStage.findMany({
      where: {
        status: "PENDING",
        OR: [{ resolvedApproverId: input.userId }, { requiredRole: input.role }],
      },
      orderBy: { createdAt: "asc" },
      include: {
        request: {
          include: {
            submitter: true,
          },
        },
      },
    });
  },

  markStageApproved(stageId: string, db: DbClient = prisma) {
    return db.requestStage.update({
      where: { id: stageId },
      data: {
        status: "APPROVED",
        decidedAt: new Date(),
      },
    });
  },

  markStageRejected(stageId: string, db: DbClient = prisma) {
    return db.requestStage.update({
      where: { id: stageId },
      data: {
        status: "REJECTED",
        decidedAt: new Date(),
      },
    });
  },

  createDecision(
    input: {
      stageId: string;
      actorId: string;
      action: "APPROVE" | "REJECT";
      comment?: string | null;
    },
    db: DbClient = prisma,
  ) {
    return db.approvalDecision.create({
      data: {
        stageId: input.stageId,
        actorId: input.actorId,
        action: input.action,
        // ⚠️ SENIOR NOTE: Reviewer comments are stored with the decision record itself so audits do not depend on reconstructing separate activity streams.
        comment: input.comment ?? null,
      },
    });
  },
};

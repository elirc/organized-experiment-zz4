/**
 * What this file does:
 * Owns approval queue reads and stage decision transitions, including the rejection and final-approval paths.
 * What calls it:
 * src/app/api/approvals/queue/route.ts and src/app/api/requests/[requestId]/decisions/route.ts.
 * What it calls:
 * Approval and request repositories, request access guards, notification enqueueing, and audit logging.
 * One thing a junior engineer would likely get wrong:
 * Letting any user with the right role approve any stage without checking whether that stage is actually the current pending stage.
 */
import { assertPermission, canActOnStage } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { approvalRepository } from "@/repositories/approvalRepository";
import { requestRepository } from "@/repositories/requestRepository";
import { auditLogService } from "@/services/auditLogService";
import { notificationService } from "@/services/notificationService";
import type { ApprovalQueueItemDto } from "@/types/api";

export const approvalService = {
  async listQueue(session: SessionUser): Promise<ApprovalQueueItemDto[]> {
    assertPermission(session, PERMISSIONS.VIEW_APPROVAL_QUEUE);

    const stages = await approvalRepository.findQueueForActor({
      userId: session.userId,
      role: session.role,
    });

    return stages.map((stage) => ({
      requestId: stage.requestId,
      requestNumber: stage.request.requestNumber,
      title: stage.request.title,
      category: stage.request.category,
      submitterName: stage.request.submitter.name,
      currentStageId: stage.id,
      currentStageName: stage.name,
      actorKind: stage.actorKind,
      createdAt: stage.request.createdAt.toISOString(),
    }));
  },

  async decideRequest(session: SessionUser, requestId: string, input: { action: "APPROVE" | "REJECT"; comment?: string }) {
    assertPermission(session, PERMISSIONS.DECIDE_ASSIGNED_APPROVALS);

    const request = await requestRepository.findById(requestId);

    if (!request) {
      throw new NotFoundError("Request not found.");
    }

    if (request.status !== "SUBMITTED") {
      throw new ConflictError("Only submitted requests can be decided.");
    }

    const pendingStage = request.stages.find((stage) => stage.status === "PENDING");

    if (!pendingStage) {
      throw new ConflictError("This request has no pending approval stage.");
    }

    if (!canActOnStage(session, pendingStage)) {
      throw new ConflictError("You are not assigned to the current approval stage.");
    }

    return prisma.$transaction(async (tx) => {
      await approvalRepository.createDecision(
        {
          stageId: pendingStage.id,
          actorId: session.userId,
          action: input.action,
          comment: input.comment,
        },
        tx,
      );

      if (input.action === "REJECT") {
        await approvalRepository.markStageRejected(pendingStage.id, tx);
        await requestRepository.finalizeRequest(request.id, "REJECTED", tx);
      } else {
        await approvalRepository.markStageApproved(pendingStage.id, tx);

        const nextStage = request.stages.find((stage) => stage.sequence > pendingStage.sequence && stage.status === "PENDING");

        if (nextStage) {
          await requestRepository.advanceCurrentStage(request.id, nextStage.sequence, tx);
        } else {
          await requestRepository.finalizeRequest(request.id, "APPROVED", tx);
        }
      }

      await auditLogService.record(
        {
          entityType: "REQUEST_STAGE",
          entityId: pendingStage.id,
          action: `request.stage_${input.action.toLowerCase()}`,
          actorId: session.userId,
          requestId,
          metadata: { requestNumber: request.requestNumber, comment: input.comment ?? null },
        },
        tx,
      );

      await notificationService.enqueueDecision(requestId, input.action, session.userId, tx);

      // ⚠️ SENIOR NOTE: Approval and request finalization happen in one transaction so we never record
      // a stage decision without the request status moving to the matching end state.
      return {
        requestId,
        action: input.action,
      };
    });
  },
};

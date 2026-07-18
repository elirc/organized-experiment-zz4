/**
 * What this file does:
 * Encapsulates all request aggregate queries, including ownership-scoped list filters and request detail loading.
 * What calls it:
 * src/services/requestService.ts, src/services/dashboardService.ts, and src/services/approvalService.ts.
 * What it calls:
 * Prisma through src/lib/db.ts.
 * One thing a junior engineer would likely get wrong:
 * Forgetting to include the approval-stage access path in list queries, which leaks or hides records depending on who is looking.
 */
import type { RequestCategory, RequestStatus, Role } from "@prisma/client";
import { Prisma } from "@prisma/client";

import { prisma, type DbClient } from "@/lib/db";

export const requestRepository = {
  listVisibleRequests(
    input: {
      userId: string;
      role: Role;
      status?: RequestStatus;
      category?: RequestCategory;
      canViewAll: boolean;
    },
    db: DbClient = prisma,
  ) {
    return db.request.findMany({
      where: {
        ...(input.status ? { status: input.status } : {}),
        ...(input.category ? { category: input.category } : {}),
        ...(input.canViewAll
          ? {}
          : {
              OR: [
                { submitterId: input.userId },
                {
                  // Pending approvers need visibility even when they are not the submitter.
                  stages: {
                    some: {
                      status: "PENDING",
                      OR: [{ resolvedApproverId: input.userId }, { requiredRole: input.role }],
                    },
                  },
                },
              ],
            }),
      },
      // ⚠️ SENIOR NOTE: Ownership and approver scoping live in the query, not after it, to avoid fetching unauthorized rows into memory.
      orderBy: { updatedAt: "desc" },
      include: {
        submitter: true,
        template: true,
        stages: {
          where: { status: "PENDING" },
          orderBy: { sequence: "asc" },
          take: 1,
        },
      },
    });
  },

  findById(requestId: string, db: DbClient = prisma) {
    return db.request.findUnique({
      where: { id: requestId },
      include: {
        submitter: {
          include: {
            manager: true,
          },
        },
        subjectUser: true,
        template: true,
        templateVersion: true,
        stages: {
          orderBy: { sequence: "asc" },
          include: {
            resolvedApprover: true,
            decisions: {
              orderBy: { createdAt: "asc" },
              include: {
                actor: true,
              },
            },
          },
        },
        auditLogs: {
          orderBy: { createdAt: "desc" },
          include: {
            actor: true,
          },
        },
      },
    });
  },

  createDraft(
    input: {
      title: string;
      summary?: string;
      category: "ACCESS" | "PURCHASE" | "ONBOARDING" | "POLICY_EXCEPTION";
      templateId: string;
      templateVersionId: string;
      submitterId: string;
      subjectUserId?: string | null;
      formData: Record<string, unknown>;
    },
    db: DbClient = prisma,
  ) {
    return db.request.create({
      data: {
        ...input,
        summary: input.summary || null,
        subjectUserId: input.subjectUserId ?? null,
        formData: input.formData as Prisma.InputJsonValue,
      },
    });
  },

  updateDraft(
    requestId: string,
    input: {
      title: string;
      summary?: string;
      templateId: string;
      templateVersionId: string;
      subjectUserId?: string | null;
      formData: Record<string, unknown>;
    },
    db: DbClient = prisma,
  ) {
    return db.request.update({
      where: { id: requestId },
      data: {
        ...input,
        summary: input.summary || null,
        subjectUserId: input.subjectUserId ?? null,
        formData: input.formData as Prisma.InputJsonValue,
      },
    });
  },

  submitRequest(requestId: string, currentStageIndex: number, db: DbClient = prisma) {
    return db.request.update({
      where: { id: requestId },
      data: {
        status: "SUBMITTED",
        submittedAt: new Date(),
        currentStageIndex,
      },
    });
  },

  finalizeRequest(requestId: string, status: "APPROVED" | "REJECTED" | "CANCELLED", db: DbClient = prisma) {
    return db.request.update({
      where: { id: requestId },
      data: {
        status,
        finalizedAt: new Date(),
      },
    });
  },

  advanceCurrentStage(requestId: string, currentStageIndex: number, db: DbClient = prisma) {
    return db.request.update({
      where: { id: requestId },
      data: { currentStageIndex },
    });
  },

  countForDashboard(userId: string, role: Role, canViewAll: boolean, db: DbClient = prisma) {
    return Promise.all([
      db.request.count({
        where: canViewAll ? { status: "SUBMITTED" } : { submitterId: userId, status: "SUBMITTED" },
      }),
      db.request.count({
        where: {
          submitterId: userId,
          status: "DRAFT",
        },
      }),
      db.request.count({
        where: {
          stages: {
            some: {
              status: "PENDING",
              OR: [{ resolvedApproverId: userId }, { requiredRole: role }],
            },
          },
        },
      }),
      db.request.count({
        where: {
          submitterId: userId,
          status: "APPROVED",
        },
      }),
    ]);
  },
};

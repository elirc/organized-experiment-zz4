/**
 * What this file does:
 * Owns request CRUD, draft editing, submission, access control, DTO mapping, and workflow materialization.
 * What calls it:
 * src/app/api/requests/route.ts, src/app/api/requests/[requestId]/route.ts, and src/app/api/requests/[requestId]/submit/route.ts.
 * What it calls:
 * Repositories, permission guards, workflow validation/engine helpers, notification enqueueing, and audit logging.
 * One thing a junior engineer would likely get wrong:
 * Letting the client choose a request category independent of the selected template version, which creates impossible data combinations.
 */
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session";
import { assertRequestAccess, canEditDraft } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { ConflictError, NotFoundError, ValidationBoundaryError } from "@/lib/http/errors";
import { buildWorkflowStages } from "@/lib/workflows/engine";
import { buildFormDataSchema, formDefinitionSchema, workflowDefinitionSchema } from "@/lib/validation/workflow-schemas";
import { approvalRepository } from "@/repositories/approvalRepository";
import { requestRepository } from "@/repositories/requestRepository";
import { requestTemplateRepository } from "@/repositories/requestTemplateRepository";
import { userRepository } from "@/repositories/userRepository";
import { auditLogService } from "@/services/auditLogService";
import { notificationService } from "@/services/notificationService";
import type { RequestDetailDto, RequestListItemDto } from "@/types/api";

function mapRequestListItem(item: Awaited<ReturnType<typeof requestRepository.listVisibleRequests>>[number]): RequestListItemDto {
  return {
    id: item.id,
    requestNumber: item.requestNumber,
    title: item.title,
    category: item.category,
    status: item.status,
    submitterName: item.submitter.name,
    templateName: item.template.name,
    currentStageName: item.stages[0]?.name ?? null,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

function mapRequestDetail(item: NonNullable<Awaited<ReturnType<typeof requestRepository.findById>>>): RequestDetailDto {
  return {
    id: item.id,
    requestNumber: item.requestNumber,
    title: item.title,
    summary: item.summary,
    category: item.category,
    status: item.status,
    templateId: item.templateId,
    templateName: item.template.name,
    templateVersionId: item.templateVersionId,
    submitterId: item.submitterId,
    submitterName: item.submitter.name,
    subjectUserId: item.subjectUserId,
    subjectUserName: item.subjectUser?.name ?? null,
    formDefinition: formDefinitionSchema.parse(item.templateVersion.formDefinition),
    formData: item.formData as Record<string, unknown>,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
    submittedAt: item.submittedAt?.toISOString() ?? null,
    currentStageName: item.stages.find((stage) => stage.status === "PENDING")?.name ?? null,
    stages: item.stages.map((stage) => ({
      id: stage.id,
      sequence: stage.sequence,
      name: stage.name,
      actorKind: stage.actorKind,
      requiredRole: stage.requiredRole,
      resolvedApproverId: stage.resolvedApproverId,
      resolvedApproverName: stage.resolvedApprover?.name ?? null,
      status: stage.status,
      conditionSummary: stage.conditionSummary,
      decidedAt: stage.decidedAt?.toISOString() ?? null,
      decisions: stage.decisions.map((decision) => ({
        id: decision.id,
        action: decision.action,
        comment: decision.comment,
        actorName: decision.actor.name,
        createdAt: decision.createdAt.toISOString(),
      })),
    })),
    auditLogs: item.auditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      actorName: log.actor?.name ?? null,
      createdAt: log.createdAt.toISOString(),
      metadata: log.metadata,
    })),
  };
}

async function loadTemplateVersionForDraft(input: { templateId: string; templateVersionId: string }) {
  const version = await requestTemplateRepository.findTemplateVersion(input.templateVersionId);

  if (!version || version.templateId !== input.templateId) {
    throw new ValidationBoundaryError("Template version does not match the selected template.");
  }

  return version;
}

function validateFormData(templateVersion: Awaited<ReturnType<typeof requestTemplateRepository.findTemplateVersion>>, formData: Record<string, unknown>) {
  if (!templateVersion) {
    throw new NotFoundError("Template version not found.");
  }

  const parsedFormDefinition = formDefinitionSchema.parse(templateVersion.formDefinition);
  const formDataSchema = buildFormDataSchema(parsedFormDefinition);

  return {
    formDefinition: parsedFormDefinition,
    normalizedFormData: formDataSchema.parse(formData),
  };
}

export const requestService = {
  async listRequests(
    session: SessionUser,
    filters: {
      status?: "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "CANCELLED";
      category?: "ACCESS" | "PURCHASE" | "ONBOARDING" | "POLICY_EXCEPTION";
    },
  ) {
    const items = await requestRepository.listVisibleRequests({
      userId: session.userId,
      role: session.role,
      status: filters.status,
      category: filters.category,
      canViewAll: hasPermission(session.role, PERMISSIONS.VIEW_ALL_REQUESTS),
    });

    return items.map(mapRequestListItem);
  },

  async getRequestById(session: SessionUser, requestId: string) {
    const request = await requestRepository.findById(requestId);

    if (!request) {
      throw new NotFoundError("Request not found.");
    }

    assertRequestAccess(session, {
      submitterId: request.submitterId,
      stages: request.stages.map((stage) => ({
        actorKind: stage.actorKind,
        requiredRole: stage.requiredRole,
        resolvedApproverId: stage.resolvedApproverId,
        status: stage.status,
      })),
    });

    return mapRequestDetail(request);
  },

  async createDraft(
    session: SessionUser,
    input: {
      title: string;
      summary?: string;
      templateId: string;
      templateVersionId: string;
      subjectUserId?: string | null;
      formData: Record<string, unknown>;
    },
  ) {
    const templateVersion = await loadTemplateVersionForDraft(input);
    const { normalizedFormData } = validateFormData(templateVersion, input.formData);

    const draft = await requestRepository.createDraft({
      title: input.title,
      summary: input.summary,
      category: templateVersion.template.category,
      templateId: input.templateId,
      templateVersionId: input.templateVersionId,
      submitterId: session.userId,
      subjectUserId: input.subjectUserId,
      formData: normalizedFormData,
    });

    await auditLogService.record({
      entityType: "REQUEST",
      entityId: draft.id,
      action: "request.draft_created",
      actorId: session.userId,
      requestId: draft.id,
      metadata: { templateVersionId: draft.templateVersionId },
    });

    return { requestId: draft.id };
  },

  async updateDraft(
    session: SessionUser,
    input: {
      requestId: string;
      title: string;
      summary?: string;
      templateId: string;
      templateVersionId: string;
      subjectUserId?: string | null;
      formData: Record<string, unknown>;
    },
  ) {
    const existing = await requestRepository.findById(input.requestId);

    if (!existing) {
      throw new NotFoundError("Request not found.");
    }

    if (!canEditDraft(session, existing.submitterId, existing.status)) {
      throw new ConflictError("Only the submitter can edit a draft request.");
    }

    const templateVersion = await loadTemplateVersionForDraft(input);
    const { normalizedFormData } = validateFormData(templateVersion, input.formData);

    const updated = await requestRepository.updateDraft(input.requestId, {
      title: input.title,
      summary: input.summary,
      templateId: input.templateId,
      templateVersionId: input.templateVersionId,
      subjectUserId: input.subjectUserId,
      formData: normalizedFormData,
    });

    await auditLogService.record({
      entityType: "REQUEST",
      entityId: updated.id,
      action: "request.draft_updated",
      actorId: session.userId,
      requestId: updated.id,
      metadata: { templateVersionId: updated.templateVersionId },
    });

    return { requestId: updated.id };
  },

  async submitRequest(session: SessionUser, requestId: string) {
    const request = await requestRepository.findById(requestId);

    if (!request) {
      throw new NotFoundError("Request not found.");
    }

    if (!canEditDraft(session, request.submitterId, request.status)) {
      throw new ConflictError("Only the submitter can submit a draft request.");
    }

    const submitter = await userRepository.findById(request.submitterId);

    if (!submitter) {
      throw new NotFoundError("Submitter not found.");
    }

    const parsedFormDefinition = formDefinitionSchema.parse(request.templateVersion.formDefinition);
    const parsedWorkflowDefinition = workflowDefinitionSchema.parse(request.templateVersion.workflowDefinition);
    const normalizedFormData = buildFormDataSchema(parsedFormDefinition).parse(request.formData as Record<string, unknown>);

    const materializedStages = buildWorkflowStages({
      workflowDefinition: parsedWorkflowDefinition,
      formDefinition: parsedFormDefinition,
      formData: normalizedFormData,
      managerId: submitter.managerId,
    });

    return prisma.$transaction(async (tx) => {
      // ⚠️ SENIOR NOTE: Stage materialization happens from the stored template version on the request,
      // not from the latest published template, so later admin changes cannot rewrite approval history.
      await approvalRepository.createStages(request.id, materializedStages, tx);
      await requestRepository.submitRequest(request.id, 0, tx);
      await auditLogService.record(
        {
          entityType: "REQUEST",
          entityId: request.id,
          action: "request.submitted",
          actorId: session.userId,
          requestId: request.id,
          metadata: { stageNames: materializedStages.map((stage) => stage.name) },
        },
        tx,
      );
      await notificationService.enqueueSubmission(
        request.id,
        materializedStages.map((stage) => stage.name),
        session.userId,
        tx,
      );

      return {
        requestId: request.id,
        stageCount: materializedStages.length,
      };
    });
  },
};

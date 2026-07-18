import type { RequestCategory, RequestStatus, Role, TemplateVersionStatus } from "@prisma/client";

import type { FormDefinition, WorkflowDefinition } from "@/lib/validation/workflow-schemas";

export type SessionDto = {
  userId: string;
  email: string;
  name: string;
  role: Role;
};

export type DashboardSummaryDto = {
  openRequests: number;
  myDrafts: number;
  pendingApprovals: number;
  recentlyApproved: number;
};

export type RequestListItemDto = {
  id: string;
  requestNumber: number;
  title: string;
  category: RequestCategory;
  status: RequestStatus;
  submitterName: string;
  templateName: string;
  currentStageName: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AuditLogDto = {
  id: string;
  action: string;
  actorName: string | null;
  createdAt: string;
  metadata: unknown;
};

export type RequestStageDto = {
  id: string;
  sequence: number;
  name: string;
  actorKind: "MANAGER" | "ROLE";
  requiredRole: Role | null;
  resolvedApproverId: string | null;
  resolvedApproverName: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SKIPPED";
  conditionSummary: string | null;
  decidedAt: string | null;
  decisions: Array<{
    id: string;
    action: "APPROVE" | "REJECT";
    comment: string | null;
    actorName: string;
    createdAt: string;
  }>;
};

export type RequestDetailDto = {
  id: string;
  requestNumber: number;
  title: string;
  summary: string | null;
  category: RequestCategory;
  status: RequestStatus;
  templateId: string;
  templateName: string;
  templateVersionId: string;
  submitterId: string;
  submitterName: string;
  subjectUserId: string | null;
  subjectUserName: string | null;
  formDefinition: FormDefinition;
  formData: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  currentStageName: string | null;
  stages: RequestStageDto[];
  auditLogs: AuditLogDto[];
};

export type TemplateSummaryDto = {
  id: string;
  key: string;
  name: string;
  category: RequestCategory;
  description: string;
  isActive: boolean;
  latestVersionId: string | null;
  latestVersionNumber: number | null;
  latestVersionStatus: TemplateVersionStatus | null;
  publishedVersionId: string | null;
  publishedVersionNumber: number | null;
  formDefinition: FormDefinition | null;
  workflowDefinition: WorkflowDefinition | null;
};

export type ApprovalQueueItemDto = {
  requestId: string;
  requestNumber: number;
  title: string;
  category: RequestCategory;
  submitterName: string;
  currentStageId: string;
  currentStageName: string;
  actorKind: "MANAGER" | "ROLE";
  createdAt: string;
};

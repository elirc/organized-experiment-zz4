/**
 * What this file does:
 * Owns template/version creation and publication, including validation of dynamic forms and workflow definitions.
 * What calls it:
 * src/app/api/request-templates/route.ts and src/app/api/request-templates/[templateId]/publish/route.ts.
 * What it calls:
 * Template repositories, permission guards, audit logging, and workflow validation schemas.
 * One thing a junior engineer would likely get wrong:
 * Publishing a new version without archiving the previous one, which makes "latest published version" queries ambiguous.
 */
import { prisma } from "@/lib/db";
import { assertPermission } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import type { SessionUser } from "@/lib/auth/session";
import { formDefinitionSchema, workflowDefinitionSchema } from "@/lib/validation/workflow-schemas";
import { requestTemplateRepository } from "@/repositories/requestTemplateRepository";
import { auditLogService } from "@/services/auditLogService";
import type { TemplateSummaryDto } from "@/types/api";

function mapTemplateSummary(template: Awaited<ReturnType<typeof requestTemplateRepository.listTemplates>>[number]): TemplateSummaryDto {
  const latestVersion = template.versions[0] ?? null;
  const publishedVersion = template.versions.find((version) => version.status === "PUBLISHED") ?? null;

  return {
    id: template.id,
    key: template.key,
    name: template.name,
    category: template.category,
    description: template.description,
    isActive: template.isActive,
    latestVersionId: latestVersion?.id ?? null,
    latestVersionNumber: latestVersion?.versionNumber ?? null,
    latestVersionStatus: latestVersion?.status ?? null,
    publishedVersionId: publishedVersion?.id ?? null,
    publishedVersionNumber: publishedVersion?.versionNumber ?? null,
    formDefinition: publishedVersion ? formDefinitionSchema.parse(publishedVersion.formDefinition) : null,
    workflowDefinition: publishedVersion ? workflowDefinitionSchema.parse(publishedVersion.workflowDefinition) : null,
  };
}

export const requestTemplateService = {
  async listTemplates(session: SessionUser) {
    const templates = await requestTemplateRepository.listTemplates();
    const canManage = session.role === "ADMIN";

    return templates.filter((template) => (canManage ? true : template.isActive)).map(mapTemplateSummary);
  },

  async createTemplateVersion(
    session: SessionUser,
    input: {
      templateId?: string;
      key?: string;
      name: string;
      category: "ACCESS" | "PURCHASE" | "ONBOARDING" | "POLICY_EXCEPTION";
      description: string;
      formDefinition: unknown;
      workflowDefinition: unknown;
    },
  ) {
    assertPermission(session, PERMISSIONS.MANAGE_TEMPLATES);

    const parsedFormDefinition = formDefinitionSchema.parse(input.formDefinition);
    const parsedWorkflowDefinition = workflowDefinitionSchema.parse(input.workflowDefinition);

    return prisma.$transaction(async (tx) => {
      let templateId = input.templateId;
      let templateKey = input.key;
      let nextVersionNumber = 1;

      if (templateId) {
        const existingTemplate = await requestTemplateRepository.findTemplateWithVersions(templateId, tx);

        if (!existingTemplate) {
          throw new NotFoundError("Template not found.");
        }

        nextVersionNumber = (existingTemplate.versions[0]?.versionNumber ?? 0) + 1;
      } else {
        if (!templateKey) {
          throw new ConflictError("New templates require a key.");
        }

        const createdTemplate = await requestTemplateRepository.createTemplate(
          {
            key: templateKey,
            name: input.name,
            category: input.category,
            description: input.description,
            createdById: session.userId,
          },
          tx,
        );

        templateId = createdTemplate.id;
        templateKey = createdTemplate.key;
      }

      const version = await requestTemplateRepository.createVersion(
        {
          templateId,
          versionNumber: nextVersionNumber,
          createdById: session.userId,
          formDefinition: parsedFormDefinition,
          workflowDefinition: parsedWorkflowDefinition,
        },
        tx,
      );

      // ⚠️ SENIOR NOTE: The form and workflow are validated before entering the transaction,
      // which keeps the transaction short and avoids partial writes around malformed config payloads.
      await auditLogService.record(
        {
          entityType: "TEMPLATE",
          entityId: templateId,
          action: "template.version_created",
          actorId: session.userId,
          metadata: { versionId: version.id, versionNumber: version.versionNumber, key: templateKey },
        },
        tx,
      );

      return { templateId, versionId: version.id, versionNumber: version.versionNumber };
    });
  },

  async publishVersion(session: SessionUser, versionId: string) {
    assertPermission(session, PERMISSIONS.MANAGE_TEMPLATES);

    return prisma.$transaction(async (tx) => {
      const version = await requestTemplateRepository.findTemplateVersion(versionId, tx);

      if (!version) {
        throw new NotFoundError("Template version not found.");
      }

      await requestTemplateRepository.archivePublishedVersions(version.templateId, tx);
      const publishedVersion = await requestTemplateRepository.publishVersion(versionId, tx);

      await auditLogService.record(
        {
          entityType: "TEMPLATE",
          entityId: version.templateId,
          action: "template.version_published",
          actorId: session.userId,
          metadata: { versionId, versionNumber: publishedVersion.versionNumber },
        },
        tx,
      );

      return {
        templateId: version.templateId,
        versionId: publishedVersion.id,
        versionNumber: publishedVersion.versionNumber,
      };
    });
  },
};

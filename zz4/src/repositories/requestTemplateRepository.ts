/**
 * What this file does:
 * Owns all database reads and writes for request templates and their versioned workflow/form definitions.
 * What calls it:
 * src/services/requestTemplateService.ts and src/services/requestService.ts.
 * What it calls:
 * Prisma through src/lib/db.ts.
 * One thing a junior engineer would likely get wrong:
 * Overwriting a published template version instead of creating a new version, which destroys auditability for past requests.
 */
import { Prisma, TemplateVersionStatus } from "@prisma/client";

import { prisma, type DbClient } from "@/lib/db";

export const requestTemplateRepository = {
  listTemplates(db: DbClient = prisma) {
    return db.requestTemplate.findMany({
      orderBy: { name: "asc" },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
        },
      },
    });
  },

  findTemplateWithVersions(templateId: string, db: DbClient = prisma) {
    return db.requestTemplate.findUnique({
      where: { id: templateId },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
        },
      },
    });
  },

  findTemplateVersion(versionId: string, db: DbClient = prisma) {
    return db.templateVersion.findUnique({
      where: { id: versionId },
      include: {
        template: true,
      },
    });
  },

  findPublishedTemplateVersion(templateId: string, db: DbClient = prisma) {
    return db.templateVersion.findFirst({
      where: {
        templateId,
        status: TemplateVersionStatus.PUBLISHED,
      },
      orderBy: { versionNumber: "desc" },
      include: {
        template: true,
      },
    });
  },

  createTemplate(
    input: {
      key: string;
      name: string;
      category: "ACCESS" | "PURCHASE" | "ONBOARDING" | "POLICY_EXCEPTION";
      description: string;
      createdById: string;
    },
    db: DbClient = prisma,
  ) {
    return db.requestTemplate.create({
      data: input,
    });
  },

  createVersion(
    input: {
      templateId: string;
      versionNumber: number;
      createdById: string;
      formDefinition: unknown;
      workflowDefinition: unknown;
    },
    db: DbClient = prisma,
  ) {
    return db.templateVersion.create({
      data: {
        ...input,
        status: TemplateVersionStatus.DRAFT,
        formDefinition: input.formDefinition as Prisma.InputJsonValue,
        workflowDefinition: input.workflowDefinition as Prisma.InputJsonValue,
      },
    });
  },

  archivePublishedVersions(templateId: string, db: DbClient = prisma) {
    return db.templateVersion.updateMany({
      where: {
        templateId,
        status: TemplateVersionStatus.PUBLISHED,
      },
      data: {
        // ⚠️ SENIOR NOTE: We archive instead of mutating in place so historical requests can still point at the exact version they were submitted under.
        status: TemplateVersionStatus.ARCHIVED,
      },
    });
  },

  publishVersion(versionId: string, db: DbClient = prisma) {
    return db.templateVersion.update({
      where: { id: versionId },
      data: {
        status: TemplateVersionStatus.PUBLISHED,
        publishedAt: new Date(),
      },
      include: {
        template: true,
      },
    });
  },
};

/**
 * What this file does:
 * Writes durable audit records for request, template, session, and worker actions.
 * What calls it:
 * src/services/auditLogService.ts and transaction flows in src/services/*.
 * What it calls:
 * The shared Prisma client in src/lib/db.ts.
 * One thing a junior engineer would likely get wrong:
 * Logging only human-readable strings without entity ids or structured metadata, which makes audits impossible to query later.
 */
import { Prisma, type AuditEntityType } from "@prisma/client";

import { prisma, type DbClient } from "@/lib/db";

export const auditLogRepository = {
  create(
    input: {
      entityType: AuditEntityType;
      entityId: string;
      action: string;
      actorId?: string | null;
      requestId?: string | null;
      metadata?: unknown;
    },
    db: DbClient = prisma,
  ) {
    return db.auditLog.create({
      data: {
        entityType: input.entityType,
        entityId: input.entityId,
        action: input.action,
        actorId: input.actorId ?? null,
        requestId: input.requestId ?? null,
        // ⚠️ SENIOR NOTE: Structured JSON keeps audit records queryable when reviewers later need to answer "who changed what under which condition".
        metadata: input.metadata === undefined ? undefined : (input.metadata as Prisma.InputJsonValue),
      },
    });
  },
};

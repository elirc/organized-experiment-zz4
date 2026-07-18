/**
 * What this file does:
 * Provides a small semantic wrapper around audit log writes so services record business events consistently.
 * What calls it:
 * src/services/authService.ts, src/services/requestService.ts, src/services/requestTemplateService.ts, and src/services/notificationService.ts.
 * What it calls:
 * src/repositories/auditLogRepository.ts.
 * One thing a junior engineer would likely get wrong:
 * Writing audit logs after a transaction commits instead of inside it, which lets the business change succeed without its audit trail.
 */
import type { AuditEntityType } from "@prisma/client";

import { auditLogRepository } from "@/repositories/auditLogRepository";
import type { DbClient } from "@/lib/db";

export const auditLogService = {
  record(
    input: {
      entityType: AuditEntityType;
      entityId: string;
      action: string;
      actorId?: string | null;
      requestId?: string | null;
      metadata?: unknown;
    },
    db?: DbClient,
  ) {
    return auditLogRepository.create(input, db);
  },
};

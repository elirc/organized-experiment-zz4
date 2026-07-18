/**
 * What this file does:
 * Defines the external request payload contracts for creating drafts, updating drafts, submitting decisions, and filtering lists.
 * What calls it:
 * API route handlers under src/app/api/requests/* parse incoming JSON with these schemas before calling services.
 * What it calls:
 * Zod plus the dynamic form validation helper in src/lib/validation/workflow-schemas.ts.
 * One thing a junior engineer would likely get wrong:
 * Re-using the UI form type as the API boundary, which silently accepts malformed JSON once another client hits the endpoint.
 */
import { RequestCategory, Role } from "@prisma/client";
import { z } from "zod";

export const requestListQuerySchema = z.object({
  status: z.enum(["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "CANCELLED"]).optional(),
  category: z.nativeEnum(RequestCategory).optional(),
});

export const draftRequestSchema = z.object({
  title: z.string().min(5).max(120),
  summary: z.string().max(500).optional().or(z.literal("")),
  templateId: z.string().cuid(),
  templateVersionId: z.string().cuid(),
  subjectUserId: z.string().cuid().optional().nullable(),
  formData: z.record(z.string(), z.unknown()),
});

export const updateDraftRequestSchema = draftRequestSchema.extend({
  requestId: z.string().cuid(),
});

export const decisionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  comment: z.string().max(500).optional(),
});

export const createTemplateSchema = z.object({
  templateId: z.string().cuid().optional(),
  key: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Keys must be lowercase kebab-case.")
    .optional(),
  name: z.string().min(3).max(80),
  category: z.nativeEnum(RequestCategory),
  description: z.string().min(10).max(300),
  formDefinition: z.unknown(),
  workflowDefinition: z.unknown(),
});

export const publishTemplateVersionSchema = z.object({
  versionId: z.string().cuid(),
});

export const processNotificationsSchema = z.object({
  limit: z.number().int().positive().max(50).default(20),
});

export const workflowRoleSchema = z.nativeEnum(Role);

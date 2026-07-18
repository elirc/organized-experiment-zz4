/**
 * What this file does:
 * Validates admin-authored form definitions and workflow definitions before they ever reach the database or workflow engine.
 * What calls it:
 * src/services/requestTemplateService.ts validates template versions, and src/lib/workflows/engine.ts uses the inferred types.
 * What it calls:
 * Zod schemas and refinements that enforce field-level and stage-level invariants.
 * One thing a junior engineer would likely get wrong:
 * Accepting arbitrary JSON for forms and approvals, then discovering at runtime that required keys or stage actors are missing.
 */
import { Role } from "@prisma/client";
import { z } from "zod";

const fieldTypeSchema = z.enum([
  "SHORT_TEXT",
  "LONG_TEXT",
  "NUMBER",
  "CURRENCY",
  "BOOLEAN",
  "SELECT",
  "DATE",
  "USER",
]);

const comparisonOperatorSchema = z.enum(["eq", "neq", "gte", "lte", "contains"]);

export const fieldDefinitionSchema = z
  .object({
    key: z
      .string()
      .min(2)
      .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "Field keys must be camelCase-friendly identifiers."),
    label: z.string().min(1),
    type: fieldTypeSchema,
    required: z.boolean().default(false),
    helperText: z.string().optional(),
    options: z.array(z.string().min(1)).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    minLength: z.number().int().nonnegative().optional(),
    maxLength: z.number().int().positive().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type === "SELECT" && (!value.options || value.options.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "SELECT fields require at least one option.",
        path: ["options"],
      });
    }
  });

export const fieldConditionSchema = z.object({
  field: z.string().min(1),
  operator: comparisonOperatorSchema,
  value: z.union([z.string(), z.number(), z.boolean()]),
});

export const workflowStageDefinitionSchema = z
  .object({
    name: z.string().min(1),
    actorKind: z.enum(["MANAGER", "ROLE"]),
    role: z.nativeEnum(Role).optional(),
    minApprovals: z.number().int().positive().default(1),
    conditions: z.array(fieldConditionSchema).default([]),
  })
  .superRefine((value, ctx) => {
    if (value.actorKind === "ROLE" && !value.role) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "ROLE stages must declare a role.",
        path: ["role"],
      });
    }

    if (value.actorKind === "MANAGER" && value.role) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "MANAGER stages do not accept a role override.",
        path: ["role"],
      });
    }
  });

export const formDefinitionSchema = z
  .object({
    fields: z.array(fieldDefinitionSchema).min(1),
  })
  .superRefine((value, ctx) => {
    const keys = new Set<string>();

    for (const field of value.fields) {
      if (keys.has(field.key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate field key "${field.key}".`,
          path: ["fields"],
        });
      }

      keys.add(field.key);
    }
  });

export const workflowDefinitionSchema = z.object({
  stages: z.array(workflowStageDefinitionSchema).min(1),
});

export type FieldDefinition = z.infer<typeof fieldDefinitionSchema>;
export type FieldCondition = z.infer<typeof fieldConditionSchema>;
export type FormDefinition = z.infer<typeof formDefinitionSchema>;
export type WorkflowStageDefinition = z.infer<typeof workflowStageDefinitionSchema>;
export type WorkflowDefinition = z.infer<typeof workflowDefinitionSchema>;

export function buildFormDataSchema(formDefinition: FormDefinition) {
  const shape = Object.fromEntries(
    formDefinition.fields.map((field) => {
      let schema: z.ZodTypeAny;

      switch (field.type) {
        case "SHORT_TEXT":
        case "LONG_TEXT":
        case "DATE":
        case "USER": {
          let stringSchema = z.string();

          if (field.minLength) {
            stringSchema = stringSchema.min(field.minLength);
          }

          if (field.maxLength) {
            stringSchema = stringSchema.max(field.maxLength);
          }

          schema = stringSchema;
          break;
        }
        case "NUMBER":
        case "CURRENCY": {
          let numberSchema = z.number();

          if (typeof field.min === "number") {
            numberSchema = numberSchema.min(field.min);
          }

          if (typeof field.max === "number") {
            numberSchema = numberSchema.max(field.max);
          }

          schema = numberSchema;
          break;
        }
        case "BOOLEAN":
          schema = z.boolean();
          break;
        case "SELECT": {
          const firstOption = field.options?.[0];

          if (!firstOption || !field.options) {
            throw new Error(`SELECT field ${field.key} is missing options.`);
          }

          schema = z.enum([firstOption, ...field.options.slice(1)] as [string, ...string[]]);
          break;
        }
      }

      return [field.key, field.required ? schema : schema.optional()];
    }),
  );

  // ⚠️ SENIOR NOTE: The form builder must derive the schema from stored config instead of trusting the client payload shape,
  // or the API becomes vulnerable to hidden fields and missing required answers whenever the UI falls out of sync.
  return z.object(shape);
}

/**
 * What this file does:
 * Materializes configured workflow stages into concrete request-stage rows by evaluating conditions and resolving actors.
 * What calls it:
 * src/services/requestService.ts calls buildWorkflowStages() during request submission.
 * What it calls:
 * Validation types from src/lib/validation/workflow-schemas.ts and the manager/role resolution inputs provided by the service layer.
 * One thing a junior engineer would likely get wrong:
 * Resolving approvers in the UI instead of on the server, which makes audit trails nondeterministic and easy to bypass.
 */
import { type Role } from "@prisma/client";

import type {
  FieldCondition,
  FormDefinition,
  WorkflowDefinition,
  WorkflowStageDefinition,
} from "@/lib/validation/workflow-schemas";
import { ConflictError } from "@/lib/http/errors";

type BuildWorkflowContext = {
  workflowDefinition: WorkflowDefinition;
  formDefinition: FormDefinition;
  formData: Record<string, unknown>;
  managerId: string | null;
};

export type MaterializedStage = {
  sequence: number;
  name: string;
  actorKind: "MANAGER" | "ROLE";
  requiredRole: Role | null;
  resolvedApproverId: string | null;
  minApprovals: number;
  conditionSummary: string | null;
};

function evaluateCondition(condition: FieldCondition, formData: Record<string, unknown>) {
  const actual = formData[condition.field];

  switch (condition.operator) {
    case "eq":
      return actual === condition.value;
    case "neq":
      return actual !== condition.value;
    case "gte":
      return typeof actual === "number" && typeof condition.value === "number" && actual >= condition.value;
    case "lte":
      return typeof actual === "number" && typeof condition.value === "number" && actual <= condition.value;
    case "contains":
      return typeof actual === "string" && typeof condition.value === "string" && actual.includes(condition.value);
  }
}

function summarizeConditions(stage: WorkflowStageDefinition) {
  if (stage.conditions.length === 0) {
    return null;
  }

  return stage.conditions
    .map((condition) => `${condition.field} ${condition.operator} ${String(condition.value)}`)
    .join(" AND ");
}

function applies(stage: WorkflowStageDefinition, formData: Record<string, unknown>) {
  return stage.conditions.every((condition) => evaluateCondition(condition, formData));
}

export function buildWorkflowStages(context: BuildWorkflowContext) {
  const definedFields = new Set(context.formDefinition.fields.map((field) => field.key));

  for (const stage of context.workflowDefinition.stages) {
    for (const condition of stage.conditions) {
      if (!definedFields.has(condition.field)) {
        throw new ConflictError(`Workflow references unknown field "${condition.field}".`);
      }
    }
  }

  const stages = context.workflowDefinition.stages
    .filter((stage) => applies(stage, context.formData))
    .map<MaterializedStage>((stage, index) => {
      if (stage.actorKind === "MANAGER" && !context.managerId) {
        throw new ConflictError("Cannot submit this request because the submitter has no manager assigned.");
      }

      return {
        sequence: index,
        name: stage.name,
        actorKind: stage.actorKind,
        requiredRole: stage.actorKind === "ROLE" ? (stage.role ?? null) : null,
        resolvedApproverId: stage.actorKind === "MANAGER" ? context.managerId : null,
        minApprovals: stage.minApprovals,
        conditionSummary: summarizeConditions(stage),
      };
    });

  // ⚠️ SENIOR NOTE: Materializing stages at submission time freezes the approval path for auditability.
  // If we re-read the latest workflow config on every approval, historical requests mutate under our feet.
  if (stages.length === 0) {
    throw new ConflictError("At least one approval stage must apply before a request can be submitted.");
  }

  return stages;
}

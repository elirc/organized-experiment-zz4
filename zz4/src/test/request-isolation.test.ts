import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: vi.fn(),
  },
}));

vi.mock("@/repositories/requestRepository", () => ({
  requestRepository: {
    findById: vi.fn(),
  },
}));

describe("requestService.getRequestById", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not return another employee's request without an ownership or approval path", async () => {
    // This test matters because ownership scoping bugs are some of the highest-severity failures in internal workflow apps.
    // It catches data leaks where an unrelated employee could open someone else's request detail directly by guessing an id.
    const { requestRepository } = await import("@/repositories/requestRepository");
    const { requestService } = await import("@/services/requestService");

    vi.mocked(requestRepository.findById).mockResolvedValue({
      id: "request_2",
      requestNumber: 87,
      title: "Privileged access",
      status: "SUBMITTED",
      submitterId: "user_submitter",
      submitter: { id: "user_submitter", name: "Submitter", managerId: "manager_1" },
      subjectUserId: null,
      subjectUser: null,
      templateId: "template_1",
      template: { id: "template_1", name: "Access Request" },
      templateVersionId: "version_1",
      templateVersion: {
        formDefinition: {
          fields: [{ key: "systemName", label: "System name", type: "SHORT_TEXT", required: true }],
        },
        workflowDefinition: { stages: [{ name: "Manager approval", actorKind: "MANAGER", conditions: [] }] },
      },
      formData: { systemName: "Finance ERP" },
      stages: [
        {
          id: "stage_1",
          actorKind: "MANAGER",
          requiredRole: null,
          resolvedApproverId: "manager_1",
          resolvedApprover: { id: "manager_1", name: "Manager" },
          status: "PENDING",
          sequence: 0,
          name: "Manager approval",
          conditionSummary: null,
          decidedAt: null,
          decisions: [],
        },
      ],
      auditLogs: [],
      submittedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      category: "ACCESS",
      currentStageIndex: 0,
      summary: null,
    } as never);

    await expect(
      requestService.getRequestById(
        {
          userId: "other_employee",
          email: "other@corp.local",
          name: "Other Employee",
          role: "EMPLOYEE",
        },
        "request_2",
      ),
    ).rejects.toThrowError(/cannot view this request/i);
  });
});

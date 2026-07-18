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

describe("approvalService.decideRequest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects deciding a request that is still in DRAFT status", async () => {
    // This test matters because invalid state transitions are easy to introduce when someone adds a new button or retries a failed request.
    // It catches bugs where approval code accidentally mutates drafts and creates audit records for work that was never submitted.
    const { requestRepository } = await import("@/repositories/requestRepository");
    const { approvalService } = await import("@/services/approvalService");

    vi.mocked(requestRepository.findById).mockResolvedValue({
      id: "request_1",
      requestNumber: 42,
      title: "Draft purchase",
      status: "DRAFT",
      submitterId: "user_submitter",
      submitter: { id: "user_submitter", name: "Submitter", managerId: "manager_1" },
      subjectUserId: null,
      subjectUser: null,
      templateId: "template_1",
      template: { id: "template_1", name: "Purchase Request" },
      templateVersionId: "version_1",
      templateVersion: { formDefinition: { fields: [] }, workflowDefinition: { stages: [] } },
      formData: {},
      stages: [],
      auditLogs: [],
      submittedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: "PURCHASE",
      currentStageIndex: 0,
      finalizedAt: null,
      notificationJobs: [],
    } as never);

    await expect(
      approvalService.decideRequest(
        {
          userId: "manager_1",
          email: "manager@corp.local",
          name: "Manager",
          role: "MANAGER",
        },
        "request_1",
        { action: "APPROVE" },
      ),
    ).rejects.toThrowError(/only submitted requests/i);
  });
});

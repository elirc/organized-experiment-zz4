import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {},
}));

vi.mock("@/lib/auth/session", () => ({
  requireServerSession: vi.fn(),
}));

describe("GET /api/approvals/queue", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("rejects employees from the protected approval queue endpoint", async () => {
    // This test matters because route-level permission failures are a common regression when UI navigation hides a page
    // but the endpoint remains callable directly. It catches unauthorized access that would leak pending approvals.
    const { requireServerSession } = await import("@/lib/auth/session");
    vi.mocked(requireServerSession).mockResolvedValue({
      userId: "user_employee",
      email: "employee@corp.local",
      name: "Employee",
      role: "EMPLOYEE",
    });

    const { GET } = await import("@/app/api/approvals/queue/route");
    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe("FORBIDDEN");
  });
});

/**
 * What this file does:
 * Aggregates dashboard counts so the page can render one compact operational summary instead of scattering count queries.
 * What calls it:
 * src/app/dashboard/page.tsx.
 * What it calls:
 * Permission helpers and src/repositories/requestRepository.ts.
 * One thing a junior engineer would likely get wrong:
 * Duplicating the same counting logic in multiple components, which drifts from the actual access rules.
 */
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session";
import { requestRepository } from "@/repositories/requestRepository";
import type { DashboardSummaryDto } from "@/types/api";

export const dashboardService = {
  async getSummary(session: SessionUser): Promise<DashboardSummaryDto> {
    const [openRequests, myDrafts, pendingApprovals, recentlyApproved] = await requestRepository.countForDashboard(
      session.userId,
      session.role,
      hasPermission(session.role, PERMISSIONS.VIEW_ALL_REQUESTS),
    );

    return {
      openRequests,
      myDrafts,
      pendingApprovals,
      recentlyApproved,
    };
  },
};

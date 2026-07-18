"use client";

import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/client";
import type { ApprovalQueueItemDto } from "@/types/api";

export function useApprovalQueue() {
  return useQuery({
    queryKey: ["approval-queue"],
    queryFn: () => apiFetch<{ approvals: ApprovalQueueItemDto[] }>("/api/approvals/queue"),
    select: (data) => data.approvals,
  });
}

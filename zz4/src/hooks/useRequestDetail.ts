"use client";

import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/client";
import type { RequestDetailDto } from "@/types/api";

export function useRequestDetail(requestId: string) {
  return useQuery({
    queryKey: ["request", requestId],
    queryFn: () => apiFetch<{ request: RequestDetailDto }>(`/api/requests/${requestId}`),
    select: (data) => data.request,
  });
}

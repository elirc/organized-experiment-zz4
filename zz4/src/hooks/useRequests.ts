"use client";

import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/client";
import type { RequestListItemDto } from "@/types/api";

type Filters = {
  status?: string;
  category?: string;
};

export function useRequests(filters: Filters) {
  const searchParams = new URLSearchParams();

  if (filters.status) {
    searchParams.set("status", filters.status);
  }

  if (filters.category) {
    searchParams.set("category", filters.category);
  }

  const queryString = searchParams.toString();
  const url = queryString ? `/api/requests?${queryString}` : "/api/requests";

  return useQuery({
    queryKey: ["requests", filters],
    queryFn: () => apiFetch<{ requests: RequestListItemDto[] }>(url),
    select: (data) => data.requests,
  });
}

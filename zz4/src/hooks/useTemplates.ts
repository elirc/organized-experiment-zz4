"use client";

import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/client";
import type { TemplateSummaryDto } from "@/types/api";

export function useTemplates() {
  return useQuery({
    queryKey: ["templates"],
    queryFn: () => apiFetch<{ templates: TemplateSummaryDto[] }>("/api/request-templates"),
    select: (data) => data.templates,
  });
}

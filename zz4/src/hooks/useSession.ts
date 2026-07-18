"use client";

import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/client";
import type { SessionDto } from "@/types/api";

export function useSession() {
  return useQuery({
    queryKey: ["session"],
    queryFn: () => apiFetch<{ session: SessionDto | null }>("/api/session"),
    select: (data) => data.session,
  });
}

"use client";

/**
 * What this file does:
 * Displays the current user's approval queue and lets them post approve/reject decisions against assigned requests.
 * What calls it:
 * src/app/approvals/page.tsx.
 * What it calls:
 * src/hooks/useApprovalQueue.ts and POST /api/requests/[requestId]/decisions.
 * One thing a junior engineer would likely get wrong:
 * Assuming the presence of a queue item is enough authorization and skipping server-side decision checks.
 */
import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/client";
import { useApprovalQueue } from "@/hooks/useApprovalQueue";

export function ApprovalQueuePanel() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useApprovalQueue();
  const [commentByRequest, setCommentByRequest] = useState<Record<string, string>>({});

  const decisionMutation = useMutation({
    mutationFn: ({ requestId, action }: { requestId: string; action: "APPROVE" | "REJECT" }) =>
      // ⚠️ SENIOR NOTE: The UI only hints at assignment; the decisive authorization check still happens in approvalService.decideRequest().
      apiFetch(`/api/requests/${requestId}/decisions`, {
        method: "POST",
        body: JSON.stringify({
          action,
          comment: commentByRequest[requestId] ?? "",
        }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["approval-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["requests"] }),
      ]);
    },
  });

  return (
    <section className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Approval queue</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Work the current stage only, with the server enforcing assignment and state.</h2>
      </div>

      {isLoading ? <div className="rounded-[28px] border border-slate-200 p-6 text-sm text-slate-500">Loading approval queue...</div> : null}
      {error ? <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error.message}</div> : null}
      <div className="grid gap-4">
        {data?.map((item) => (
          <div key={item.currentStageId} className="rounded-[28px] border border-slate-200 p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-950">#{item.requestNumber} {item.title}</p>
                <p className="mt-1 text-sm text-slate-500">{item.submitterName} · {item.category}</p>
                <p className="mt-3 inline-flex rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-sky-700">
                  {item.currentStageName}
                </p>
              </div>
              <div className="flex gap-3">
                <Link href={`/requests/${item.requestId}`} className="inline-flex h-11 items-center rounded-full border border-slate-200 px-4 text-sm font-medium text-slate-700">
                  Open request
                </Link>
                <button
                  type="button"
                  onClick={() => decisionMutation.mutate({ requestId: item.requestId, action: "APPROVE" })}
                  className="inline-flex h-11 items-center rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => decisionMutation.mutate({ requestId: item.requestId, action: "REJECT" })}
                  className="inline-flex h-11 items-center rounded-full bg-rose-600 px-4 text-sm font-semibold text-white"
                >
                  Reject
                </button>
              </div>
            </div>
            <label className="mt-4 block">
              <span className="mb-2 block text-sm font-medium text-slate-700">Comment</span>
              <textarea
                rows={3}
                value={commentByRequest[item.requestId] ?? ""}
                onChange={(event) => setCommentByRequest((current) => ({ ...current, [item.requestId]: event.target.value }))}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm"
              />
            </label>
          </div>
        ))}
        {!isLoading && data?.length === 0 ? (
          <div className="rounded-[28px] border border-slate-200 p-6 text-sm text-slate-500">No approvals are currently assigned to you.</div>
        ) : null}
      </div>
    </section>
  );
}

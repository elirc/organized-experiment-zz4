"use client";

/**
 * What this file does:
 * Shows a request's frozen form data, approval path, audit log, and the allowed actions for the current viewer.
 * What calls it:
 * src/app/requests/[requestId]/page.tsx.
 * What it calls:
 * src/hooks/useRequestDetail.ts, src/hooks/useSession.ts, src/components/forms/dynamic-form-fields.tsx, and request decision/update APIs.
 * One thing a junior engineer would likely get wrong:
 * Deriving editability from UI state alone instead of aligning it to the request status and submitter identity returned by the API.
 */
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { DynamicFormFields } from "@/components/forms/dynamic-form-fields";
import { RequestStatusBadge } from "@/components/requests/request-status-badge";
import { useRequestDetail } from "@/hooks/useRequestDetail";
import { useSession } from "@/hooks/useSession";
import { apiFetch } from "@/lib/http/client";

export function RequestDetailPanel({ requestId }: { requestId: string }) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { data: request, isLoading, error } = useRequestDetail(requestId);
  const [draftOverride, setDraftOverride] = useState<{
    requestId: string;
    title: string;
    summary: string;
    formData: Record<string, unknown>;
  } | null>(null);
  const [comment, setComment] = useState("");

  const currentStage = useMemo(() => request?.stages.find((stage) => stage.status === "PENDING") ?? null, [request]);
  const canEditDraft = request?.status === "DRAFT" && session?.userId === request.submitterId;
  const canActOnCurrentStage =
    request?.status === "SUBMITTED" &&
    currentStage &&
    session &&
    ((currentStage.actorKind === "MANAGER" && currentStage.resolvedApproverId === session.userId) ||
      (currentStage.actorKind === "ROLE" && currentStage.requiredRole === session.role));
  // ⚠️ SENIOR NOTE: This UI check is only for affordance.
  // The actual enforcement lives in approvalService.decideRequest(), because client state can always be tampered with.

  const editableDraft =
    request && draftOverride?.requestId === request.id
      ? draftOverride
      : request
        ? {
            requestId: request.id,
            title: request.title,
            summary: request.summary ?? "",
            formData: request.formData,
          }
        : null;

  function updateDraftState(partial: Partial<NonNullable<typeof editableDraft>>) {
    if (!request || !editableDraft) {
      return;
    }

    setDraftOverride({
      ...editableDraft,
      ...partial,
      requestId: request.id,
    });
  }

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/requests/${requestId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editableDraft?.title,
          summary: editableDraft?.summary,
          templateId: request?.templateId,
          templateVersionId: request?.templateVersionId,
          formData: editableDraft?.formData,
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["request", requestId] });
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
    },
  });

  const submitMutation = useMutation({
    mutationFn: () => apiFetch(`/api/requests/${requestId}/submit`, { method: "POST" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["request", requestId] });
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
      await queryClient.invalidateQueries({ queryKey: ["approval-queue"] });
    },
  });

  const decisionMutation = useMutation({
    mutationFn: (action: "APPROVE" | "REJECT") =>
      apiFetch(`/api/requests/${requestId}/decisions`, {
        method: "POST",
        body: JSON.stringify({ action, comment }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["request", requestId] });
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
      await queryClient.invalidateQueries({ queryKey: ["approval-queue"] });
      setComment("");
    },
  });

  if (isLoading) {
    return <div className="rounded-[28px] border border-slate-200 p-6 text-sm text-slate-500">Loading request...</div>;
  }

  if (error || !request) {
    return <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error?.message ?? "Request not found."}</div>;
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Request detail</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">#{request.requestNumber} {request.title}</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            {request.templateName} · submitted by {request.submitterName}
          </p>
        </div>
        <RequestStatusBadge status={request.status} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr,0.9fr]">
        <div className="space-y-6">
          <div className="rounded-[28px] border border-slate-200 p-5">
            <div className="grid gap-4">
              <label>
                <span className="mb-2 block text-sm font-medium text-slate-700">Title</span>
                <input
                  value={editableDraft?.title ?? ""}
                  onChange={(event) => updateDraftState({ title: event.target.value })}
                  disabled={!canEditDraft}
                  className="h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm disabled:bg-slate-50"
                />
              </label>
              <label>
                <span className="mb-2 block text-sm font-medium text-slate-700">Summary</span>
                <textarea
                  value={editableDraft?.summary ?? ""}
                  onChange={(event) => updateDraftState({ summary: event.target.value })}
                  disabled={!canEditDraft}
                  rows={4}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm disabled:bg-slate-50"
                />
              </label>
            </div>
          </div>

          <div className="rounded-[28px] border border-slate-200 p-5">
            <h3 className="text-lg font-semibold text-slate-950">Form data</h3>
            <div className="mt-5">
              <DynamicFormFields
                fields={request.formDefinition.fields}
                values={editableDraft?.formData ?? request.formData}
                disabled={!canEditDraft}
                onChange={(key, value) =>
                  updateDraftState({
                    formData: {
                      ...(editableDraft?.formData ?? request.formData),
                      [key]: value,
                    },
                  })
                }
              />
            </div>
            {canEditDraft ? (
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => saveMutation.mutate()} className="rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700">
                  Save draft
                </button>
                <button type="button" onClick={() => submitMutation.mutate()} className="rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white">
                  Submit for approval
                </button>
              </div>
            ) : null}
          </div>

          {canActOnCurrentStage ? (
            <div className="rounded-[28px] border border-slate-200 p-5">
              <h3 className="text-lg font-semibold text-slate-950">Current approval action</h3>
              <p className="mt-2 text-sm text-slate-600">{currentStage?.name}</p>
              <label className="mt-4 block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Comment</span>
                <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={4} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm" />
              </label>
              <div className="mt-5 flex gap-3">
                <button type="button" onClick={() => decisionMutation.mutate("APPROVE")} className="rounded-full bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
                  Approve
                </button>
                <button type="button" onClick={() => decisionMutation.mutate("REJECT")} className="rounded-full bg-rose-600 px-5 py-3 text-sm font-semibold text-white">
                  Reject
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-6">
          <div className="rounded-[28px] border border-slate-200 p-5">
            <h3 className="text-lg font-semibold text-slate-950">Approval path</h3>
            <div className="mt-5 space-y-4">
              {request.stages.map((stage) => (
                <div key={stage.id} className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-950">{stage.sequence + 1}. {stage.name}</p>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{stage.status}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">
                    {stage.actorKind === "MANAGER" ? `Manager approver: ${stage.resolvedApproverName ?? "Unresolved"}` : `Role approver: ${stage.requiredRole}`}
                  </p>
                  {stage.conditionSummary ? <p className="mt-2 text-xs text-slate-500">Condition: {stage.conditionSummary}</p> : null}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[28px] border border-slate-200 p-5">
            <h3 className="text-lg font-semibold text-slate-950">Audit log</h3>
            <div className="mt-5 space-y-4">
              {request.auditLogs.map((log) => (
                <div key={log.id} className="border-l-2 border-slate-200 pl-4">
                  <p className="text-sm font-semibold text-slate-900">{log.action}</p>
                  <p className="mt-1 text-sm text-slate-500">{log.actorName ?? "System"} · {new Date(log.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

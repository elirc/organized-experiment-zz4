"use client";

import Link from "next/link";
import { useState } from "react";

import { useRequests } from "@/hooks/useRequests";
import { RequestStatusBadge } from "@/components/requests/request-status-badge";

export function RequestListPanel() {
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const { data, isLoading, error } = useRequests({ status, category });

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Requests</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Submission history and in-flight workflow states.</h2>
        </div>
        <Link href="/requests/new" className="inline-flex h-11 items-center justify-center rounded-full bg-slate-950 px-5 text-sm font-semibold text-white">
          New request
        </Link>
      </div>

      <div className="grid gap-4 rounded-[28px] border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
        <label>
          <span className="mb-2 block text-sm font-medium text-slate-700">Status</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm">
            <option value="">All statuses</option>
            {["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "CANCELLED"].map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-2 block text-sm font-medium text-slate-700">Category</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm">
            <option value="">All categories</option>
            {["ACCESS", "PURCHASE", "ONBOARDING", "POLICY_EXCEPTION"].map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-hidden rounded-[28px] border border-slate-200">
        <div className="grid grid-cols-[1.2fr,0.8fr,0.8fr,0.7fr] gap-4 bg-slate-50 px-5 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          <span>Request</span>
          <span>Template</span>
          <span>Current stage</span>
          <span>Status</span>
        </div>
        {isLoading ? <div className="px-5 py-8 text-sm text-slate-500">Loading requests...</div> : null}
        {error ? <div className="px-5 py-8 text-sm text-rose-700">{error.message}</div> : null}
        {data?.map((request) => (
          <Link
            key={request.id}
            href={`/requests/${request.id}`}
            className="grid grid-cols-1 gap-3 border-t border-slate-100 px-5 py-5 transition hover:bg-slate-50 md:grid-cols-[1.2fr,0.8fr,0.8fr,0.7fr]"
          >
            <div>
              <p className="text-sm font-semibold text-slate-950">#{request.requestNumber} {request.title}</p>
              <p className="mt-1 text-sm text-slate-500">{request.submitterName} · {request.category}</p>
            </div>
            <p className="text-sm text-slate-700">{request.templateName}</p>
            <p className="text-sm text-slate-700">{request.currentStageName ?? "No active stage"}</p>
            <div>
              <RequestStatusBadge status={request.status} />
            </div>
          </Link>
        ))}
        {!isLoading && data?.length === 0 ? <div className="px-5 py-8 text-sm text-slate-500">No requests match the current filters.</div> : null}
      </div>
    </section>
  );
}

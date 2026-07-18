"use client";

/**
 * What this file does:
 * Gives admins a JSON-driven surface for creating and publishing versioned request templates.
 * What calls it:
 * src/app/admin/templates/page.tsx.
 * What it calls:
 * src/hooks/useTemplates.ts and the request-template admin APIs.
 * One thing a junior engineer would likely get wrong:
 * Editing the live published version in place instead of drafting and publishing a new version.
 */
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useTemplates } from "@/hooks/useTemplates";
import { apiFetch } from "@/lib/http/client";

const defaultFormDefinition = {
  fields: [
    { key: "requestReason", label: "Request reason", type: "LONG_TEXT", required: true, minLength: 20 },
  ],
};

const defaultWorkflowDefinition = {
  stages: [{ name: "Manager approval", actorKind: "MANAGER", conditions: [] }],
};

export function TemplateAdminPanel() {
  const queryClient = useQueryClient();
  const { data: templates, isLoading, error } = useTemplates();
  const [templateId, setTemplateId] = useState("");
  const [key, setKey] = useState("new-template-key");
  const [name, setName] = useState("New Template");
  const [category, setCategory] = useState("ACCESS");
  const [description, setDescription] = useState("Describe what this request is for and which teams should review it.");
  const [formJson, setFormJson] = useState(JSON.stringify(defaultFormDefinition, null, 2));
  const [workflowJson, setWorkflowJson] = useState(JSON.stringify(defaultWorkflowDefinition, null, 2));

  const createMutation = useMutation({
    mutationFn: () =>
      // ⚠️ SENIOR NOTE: The backend re-validates this JSON with Zod before persisting it.
      // Admin tooling should still be treated as an untrusted client at the API boundary.
      apiFetch("/api/request-templates", {
        method: "POST",
        body: JSON.stringify({
          templateId: templateId || undefined,
          key: templateId ? undefined : key,
          name,
          category,
          description,
          formDefinition: JSON.parse(formJson),
          workflowDefinition: JSON.parse(workflowJson),
        }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
  });

  const publishMutation = useMutation({
    mutationFn: ({ templateId, versionId }: { templateId: string; versionId: string }) =>
      apiFetch(`/api/request-templates/${templateId}/publish`, {
        method: "POST",
        body: JSON.stringify({ versionId }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["templates"] });
    },
  });

  return (
    <section className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Template admin</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Version forms and approval chains without mutating historical requests.</h2>
      </div>

      {isLoading ? <div className="rounded-[28px] border border-slate-200 p-6 text-sm text-slate-500">Loading templates...</div> : null}
      {error ? <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error.message}</div> : null}

      <div className="grid gap-6 xl:grid-cols-[1.2fr,1fr]">
        <div className="rounded-[28px] border border-slate-200 p-5">
          <h3 className="text-lg font-semibold text-slate-950">Create draft template version</h3>
          <div className="mt-5 grid gap-4">
            <label>
              <span className="mb-2 block text-sm font-medium text-slate-700">Existing template</span>
              <select value={templateId} onChange={(event) => setTemplateId(event.target.value)} className="h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm">
                <option value="">Create a brand new template</option>
                {templates?.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium text-slate-700">Key</span>
              <input value={key} onChange={(event) => setKey(event.target.value)} disabled={Boolean(templateId)} className="h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm disabled:bg-slate-50" />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium text-slate-700">Name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} className="h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm" />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium text-slate-700">Category</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-12 w-full rounded-2xl border border-slate-200 px-4 text-sm">
                {["ACCESS", "PURCHASE", "ONBOARDING", "POLICY_EXCEPTION"].map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium text-slate-700">Description</span>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm" />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium text-slate-700">Form definition JSON</span>
              <textarea value={formJson} onChange={(event) => setFormJson(event.target.value)} rows={12} className="w-full rounded-3xl border border-slate-200 bg-slate-950 px-4 py-3 font-mono text-sm text-slate-100" />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium text-slate-700">Workflow definition JSON</span>
              <textarea value={workflowJson} onChange={(event) => setWorkflowJson(event.target.value)} rows={12} className="w-full rounded-3xl border border-slate-200 bg-slate-950 px-4 py-3 font-mono text-sm text-slate-100" />
            </label>
            <button type="button" onClick={() => createMutation.mutate()} className="rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white">
              Save draft version
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {templates?.map((template) => {
            const hasUnpublishedLatest = template.latestVersionId && template.latestVersionId !== template.publishedVersionId;

            return (
              <div key={template.id} className="rounded-[28px] border border-slate-200 p-5">
                <p className="text-lg font-semibold text-slate-950">{template.name}</p>
                <p className="mt-1 text-sm text-slate-500">{template.category} · {template.key}</p>
                <p className="mt-3 text-sm text-slate-600">{template.description}</p>
                <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                  <p>Published version: {template.publishedVersionNumber ?? "None"}</p>
                  <p>Latest version: {template.latestVersionNumber ?? "None"} ({template.latestVersionStatus ?? "N/A"})</p>
                </div>
                {hasUnpublishedLatest ? (
                  <button
                    type="button"
                    onClick={() => publishMutation.mutate({ templateId: template.id, versionId: template.latestVersionId! })}
                    className="mt-4 rounded-full bg-sky-600 px-5 py-3 text-sm font-semibold text-white"
                  >
                    Publish latest version
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

"use client";

/**
 * What this file does:
 * Lets a submitter select a published template, fill the dynamic fields, and save a new draft request through the API.
 * What calls it:
 * src/app/requests/new/page.tsx.
 * What it calls:
 * src/hooks/useTemplates.ts, src/components/forms/dynamic-form-fields.tsx, and POST /api/requests.
 * One thing a junior engineer would likely get wrong:
 * Rendering the latest template config but posting an older version id, which creates draft data that cannot be validated later.
 */
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { apiFetch } from "@/lib/http/client";
import { useTemplates } from "@/hooks/useTemplates";
import { buildInitialFieldValues, DynamicFormFields } from "@/components/forms/dynamic-form-fields";

export function RequestCreateForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: templates, isLoading, error } = useTemplates();
  const [manualTemplateId, setManualTemplateId] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const selectedTemplateId = manualTemplateId || templates?.[0]?.id || "";
  const selectedTemplate = useMemo(
    () => templates?.find((template) => template.id === selectedTemplateId) ?? templates?.[0] ?? null,
    [selectedTemplateId, templates],
  );

  const effectiveFormData =
    Object.keys(formData).length > 0
      ? formData
      : selectedTemplate?.formDefinition
        ? buildInitialFieldValues(selectedTemplate.formDefinition.fields)
        : {};

  const createMutation = useMutation({
    mutationFn: () => {
      if (!selectedTemplate?.publishedVersionId) {
        throw new Error("This template does not have a published version yet.");
      }

      // ⚠️ SENIOR NOTE: The API receives the concrete published version id, not just the template id,
      // so future template publications cannot invalidate drafts that were already started.
      return apiFetch<{ requestId: string }>("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          title,
          summary,
          templateId: selectedTemplate.id,
          templateVersionId: selectedTemplate.publishedVersionId,
          formData: effectiveFormData,
        }),
      });
    },
    onSuccess: async ({ requestId }) => {
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
      router.push(`/requests/${requestId}`);
    },
    onError: (error) => {
      setLocalError(error instanceof Error ? error.message : "Unable to create request draft.");
    },
  });

  if (isLoading) {
    return <div className="rounded-[28px] border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading templates...</div>;
  }

  if (error) {
    return <div className="rounded-[28px] border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error.message}</div>;
  }

  if (!templates?.length || !selectedTemplate?.formDefinition) {
    return <div className="rounded-[28px] border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">No published templates are available yet.</div>;
  }

  return (
    <section className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">New request</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Create a draft from a versioned request template.</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
          The draft stores the exact published template version so later admin changes do not mutate this request underneath the submitter.
        </p>
      </div>

      <div className="grid gap-4 rounded-[28px] border border-slate-200 bg-slate-50 p-5 lg:grid-cols-2">
        <label>
          <span className="mb-2 block text-sm font-medium text-slate-700">Template</span>
          <select
            value={selectedTemplate.id}
            onChange={(event) => {
              const nextTemplateId = event.target.value;
              const nextTemplate = templates.find((template) => template.id === nextTemplateId);

              setManualTemplateId(nextTemplateId);
              setFormData(nextTemplate?.formDefinition ? buildInitialFieldValues(nextTemplate.formDefinition.fields) : {});
            }}
            className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
          >
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name} · {template.category}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-2 block text-sm font-medium text-slate-700">Title</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm" />
        </label>
        <label className="lg:col-span-2">
          <span className="mb-2 block text-sm font-medium text-slate-700">Summary</span>
          <textarea value={summary} onChange={(event) => setSummary(event.target.value)} rows={4} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" />
        </label>
      </div>

      <div className="rounded-[28px] border border-slate-200 p-5">
        <div className="mb-5">
          <h3 className="text-lg font-semibold text-slate-950">{selectedTemplate.name}</h3>
          <p className="mt-2 text-sm text-slate-600">{selectedTemplate.description}</p>
        </div>
        <DynamicFormFields
          fields={selectedTemplate.formDefinition.fields}
          values={effectiveFormData}
          onChange={(key, value) => setFormData((current) => ({ ...current, [key]: value }))}
        />
      </div>

      {localError ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{localError}</p> : null}
      <button
        type="button"
        onClick={() => {
          setLocalError(null);
          createMutation.mutate();
        }}
        disabled={createMutation.isPending}
        className="inline-flex h-12 items-center justify-center rounded-full bg-slate-950 px-6 text-sm font-semibold text-white disabled:opacity-60"
      >
        {createMutation.isPending ? "Saving draft..." : "Save draft"}
      </button>
    </section>
  );
}

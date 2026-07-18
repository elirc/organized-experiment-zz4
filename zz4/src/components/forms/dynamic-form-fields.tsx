"use client";

/**
 * What this file does:
 * Renders input controls from the stored field-definition schema used by request templates.
 * What calls it:
 * src/components/requests/request-create-form.tsx and src/components/requests/request-detail-panel.tsx.
 * What it calls:
 * Field definitions inferred from src/lib/validation/workflow-schemas.ts.
 * One thing a junior engineer would likely get wrong:
 * Hardcoding per-template forms here, which would duplicate the very configuration system the backend is built around.
 */
import type { FieldDefinition } from "@/lib/validation/workflow-schemas";

type DynamicFormFieldsProps = {
  fields: FieldDefinition[];
  values: Record<string, unknown>;
  disabled?: boolean;
  onChange: (key: string, value: unknown) => void;
};

export function buildInitialFieldValues(fields: FieldDefinition[]) {
  return Object.fromEntries(
    fields.map((field) => [
      field.key,
      // ⚠️ SENIOR NOTE: Defaults live at the renderer edge so new template versions start from a predictable empty shape.
      // If the API invented defaults instead, the UI and backend could disagree on what the submitter actually entered.
      field.type === "BOOLEAN" ? false : field.type === "NUMBER" || field.type === "CURRENCY" ? 0 : "",
    ]),
  );
}

export function DynamicFormFields({ fields, values, disabled, onChange }: DynamicFormFieldsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {fields.map((field) => (
        <label key={field.key} className={field.type === "LONG_TEXT" ? "md:col-span-2" : ""}>
          <span className="mb-2 block text-sm font-medium text-slate-700">
            {field.label}
            {field.required ? " *" : ""}
          </span>
          {field.type === "LONG_TEXT" ? (
            <textarea
              value={String(values[field.key] ?? "")}
              onChange={(event) => onChange(field.key, event.target.value)}
              disabled={disabled}
              rows={5}
              className="min-h-32 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100 disabled:bg-slate-50"
            />
          ) : field.type === "BOOLEAN" ? (
            <div className="flex h-[52px] items-center rounded-2xl border border-slate-200 px-4">
              <input
                type="checkbox"
                checked={Boolean(values[field.key])}
                onChange={(event) => onChange(field.key, event.target.checked)}
                disabled={disabled}
                className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
            </div>
          ) : field.type === "SELECT" ? (
            <select
              value={String(values[field.key] ?? "")}
              onChange={(event) => onChange(field.key, event.target.value)}
              disabled={disabled}
              className="h-[52px] w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100 disabled:bg-slate-50"
            >
              <option value="">Select an option</option>
              {field.options?.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={field.type === "DATE" ? "date" : field.type === "NUMBER" || field.type === "CURRENCY" ? "number" : "text"}
              value={String(values[field.key] ?? "")}
              onChange={(event) =>
                onChange(
                  field.key,
                  field.type === "NUMBER" || field.type === "CURRENCY" ? Number(event.target.value) : event.target.value,
                )
              }
              disabled={disabled}
              className="h-[52px] w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100 disabled:bg-slate-50"
            />
          )}
          {field.helperText ? <span className="mt-2 block text-xs text-slate-500">{field.helperText}</span> : null}
        </label>
      ))}
    </div>
  );
}

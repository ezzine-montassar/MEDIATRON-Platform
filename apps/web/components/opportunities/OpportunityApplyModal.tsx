"use client";

import { useState } from "react";
import { X, Loader2, CheckCircle2 } from "lucide-react";
import type { Opportunity, OpportunityFormField } from "@/lib/data/types";
import { Button } from "@/components/ui/Button";
import { opportunitiesApi, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const inputClasses =
  "w-full rounded-md border border-border bg-background px-4 py-3 text-body text-foreground focus-ring placeholder:text-muted-foreground";

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: OpportunityFormField;
  value: string | string[] | File | undefined;
  onChange: (value: string | string[] | File) => void;
}) {
  switch (field.type) {
    case "textarea":
      return (
        <textarea
          required={field.required}
          rows={4}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputClasses, "mt-2 resize-none")}
        />
      );
    case "select":
      return (
        <select
          required={field.required}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputClasses, "mt-2")}
        >
          <option value="" disabled>
            Select…
          </option>
          {field.options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    case "radio":
      return (
        <div className="mt-2 space-y-2">
          {field.options.map((opt) => (
            <label key={opt} className="flex items-center gap-2 text-body text-foreground">
              <input
                type="radio"
                name={field.id}
                required={field.required}
                checked={value === opt}
                onChange={() => onChange(opt)}
                className="focus-ring"
              />
              {opt}
            </label>
          ))}
        </div>
      );
    case "checkbox": {
      const selected = Array.isArray(value) ? value : [];
      return (
        <div className="mt-2 space-y-2">
          {field.options.map((opt) => (
            <label key={opt} className="flex items-center gap-2 text-body text-foreground">
              <input
                type="checkbox"
                checked={selected.includes(opt)}
                onChange={(e) =>
                  onChange(e.target.checked ? [...selected, opt] : selected.filter((v) => v !== opt))
                }
                className="focus-ring"
              />
              {opt}
            </label>
          ))}
        </div>
      );
    }
    case "file":
      return (
        <input
          type="file"
          required={field.required}
          accept=".pdf,.doc,.docx,image/jpeg,image/png"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onChange(file);
          }}
          className={cn(inputClasses, "mt-2 file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5")}
        />
      );
    default:
      return (
        <input
          type={field.type === "phone" ? "tel" : field.type}
          required={field.required}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputClasses, "mt-2")}
        />
      );
  }
}

export function OpportunityApplyModal({ opportunity, onClose }: { opportunity: Opportunity; onClose: () => void }) {
  const [values, setValues] = useState<Record<string, string | string[] | File>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const formData = new FormData();
      for (const field of opportunity.applicationForm) {
        const value = values[field.id];
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          for (const v of value) formData.append(field.id, v);
        } else {
          formData.append(field.id, value);
        }
      }
      await opportunitiesApi.apply(opportunity.id, formData);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-abyss-950/60 p-4" onClick={onClose}>
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Apply</p>
            <h2 className="mt-1 font-display text-heading-3 text-card-foreground">{opportunity.title}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="focus-ring shrink-0 rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {submitted ? (
          <div className="mt-8 flex flex-col items-center gap-3 py-8 text-center">
            <CheckCircle2 className="h-10 w-10 text-primary" />
            <p className="font-display text-heading-3 text-card-foreground">Application submitted</p>
            <p className="text-body-sm text-muted-foreground">We&apos;ll be in touch if there&apos;s a match.</p>
            <Button onClick={onClose} variant="outline" className="mt-2">
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {opportunity.applicationForm.map((field) => (
              <div key={field.id}>
                <label className="font-mono text-label uppercase tracking-widest text-muted-foreground">
                  {field.label}
                  {field.required && <span className="text-signal-600 dark:text-signal-400"> *</span>}
                </label>
                <FieldInput
                  field={field}
                  value={values[field.id]}
                  onChange={(value) => setValues((prev) => ({ ...prev, [field.id]: value }))}
                />
              </div>
            ))}

            {error && <p className="text-body-sm text-red-600 dark:text-red-400">{error}</p>}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Submitting…
                </>
              ) : (
                "Submit application"
              )}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

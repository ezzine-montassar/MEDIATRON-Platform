"use client";

import { useState } from "react";
import { Loader2, CheckCircle2, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { contactApi, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const inputClasses =
  "w-full rounded-md border border-border bg-background px-4 py-3 text-body text-foreground focus-ring placeholder:text-muted-foreground";

const labelClasses = "font-mono text-label uppercase tracking-widest text-muted-foreground";

export function ContactForm() {
  const [values, setValues] = useState({ name: "", email: "", subject: "", message: "", website: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof typeof values>(key: K, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await contactApi.send({
        name: values.name.trim(),
        email: values.email.trim(),
        subject: values.subject.trim() || undefined,
        message: values.message.trim(),
        website: values.website,
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-10 text-center">
        <CheckCircle2 className="h-10 w-10 text-primary" />
        <p className="font-display text-heading-3 text-card-foreground">Message sent</p>
        <p className="max-w-sm text-body-sm text-muted-foreground">
          Thanks for reaching out. A member of the laboratory will get back to you shortly — check
          your inbox for a confirmation.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
    >
      <h2 className="font-display text-heading-3 text-card-foreground">Send us a message</h2>
      <p className="mt-1.5 text-body-sm text-muted-foreground">
        Questions about the lab, collaborations, or joining the team — write to us directly.
      </p>

      <div className="mt-6 space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className={labelClasses}>
              Name <span className="text-signal-600 dark:text-signal-400">*</span>
            </span>
            <input
              type="text"
              required
              autoComplete="name"
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              className={cn(inputClasses, "mt-2")}
            />
          </label>
          <label className="block">
            <span className={labelClasses}>
              Email <span className="text-signal-600 dark:text-signal-400">*</span>
            </span>
            <input
              type="email"
              required
              autoComplete="email"
              value={values.email}
              onChange={(e) => set("email", e.target.value)}
              className={cn(inputClasses, "mt-2")}
            />
          </label>
        </div>

        <label className="block">
          <span className={labelClasses}>Subject</span>
          <input
            type="text"
            value={values.subject}
            onChange={(e) => set("subject", e.target.value)}
            className={cn(inputClasses, "mt-2")}
          />
        </label>

        <label className="block">
          <span className={labelClasses}>
            Message <span className="text-signal-600 dark:text-signal-400">*</span>
          </span>
          <textarea
            required
            rows={6}
            value={values.message}
            onChange={(e) => set("message", e.target.value)}
            className={cn(inputClasses, "mt-2 resize-none")}
          />
        </label>

        {/* Honeypot: hidden from people, tempting to bots. */}
        <div aria-hidden className="hidden">
          <label>
            Website
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={values.website}
              onChange={(e) => set("website", e.target.value)}
            />
          </label>
        </div>

        {error && <p className="text-body-sm text-red-600 dark:text-red-400">{error}</p>}

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Sending…
            </>
          ) : (
            <>
              <Send className="h-4 w-4" /> Send message
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

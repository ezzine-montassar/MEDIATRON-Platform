"use client";

import { useState } from "react";
import { Loader2, CheckCircle2, Mail } from "lucide-react";
import { Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { fadeUp } from "@/lib/motion";
import { newsletterApi, ApiError } from "@/lib/api";

export function NewsletterSignup() {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setMessage(null);
    try {
      const res = await newsletterApi.subscribe(email.trim(), website);
      setStatus("done");
      setMessage(res.message);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <Section variant="mist" id="newsletter">
      <div className="mx-auto max-w-2xl text-center">
        <Reveal variants={fadeUp}>
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 font-mono text-label uppercase tracking-widest text-muted-foreground">
            <Mail className="h-3.5 w-3.5" /> Newsletter
          </span>
        </Reveal>
        <Reveal variants={fadeUp} delay={0.1}>
          <h2 className="mt-6 font-display text-heading-1">Stay in the loop</h2>
        </Reveal>
        <Reveal variants={fadeUp} delay={0.15}>
          <p className="mt-4 text-body-lg text-muted-foreground">
            A short email once a week when we publish new research papers, post news, or start
            new projects. No noise — nothing goes out on a quiet week, and you can unsubscribe in
            one click.
          </p>
        </Reveal>

        <Reveal variants={fadeUp} delay={0.2}>
          {status === "done" ? (
            <div className="mt-8 flex flex-col items-center gap-2">
              <CheckCircle2 className="h-8 w-8 text-primary" />
              <p className="text-body text-foreground">{message}</p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="mx-auto mt-8 flex w-full max-w-md flex-col gap-3 sm:flex-row"
            >
              <label className="sr-only" htmlFor="newsletter-email">
                Email address
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 w-full flex-1 rounded-md border border-border bg-background px-4 text-body text-foreground focus-ring placeholder:text-muted-foreground"
              />
              {/* Honeypot */}
              <input
                type="text"
                aria-hidden
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="hidden"
              />
              <Button type="submit" size="lg" disabled={status === "loading"} className="shrink-0">
                {status === "loading" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Subscribing…
                  </>
                ) : (
                  "Subscribe"
                )}
              </Button>
            </form>
          )}
          {status === "error" && message && (
            <p className="mt-3 text-body-sm text-red-600 dark:text-red-400">{message}</p>
          )}
        </Reveal>
      </div>
    </Section>
  );
}

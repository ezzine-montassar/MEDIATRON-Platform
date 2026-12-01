"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, CheckCircle2, MailX } from "lucide-react";
import { Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { newsletterApi, ApiError } from "@/lib/api";

function UnsubscribePanel() {
  const token = useSearchParams().get("token") ?? "";
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function handleUnsubscribe() {
    setStatus("loading");
    setMessage(null);
    try {
      const res = await newsletterApi.unsubscribe(token);
      setStatus("done");
      setMessage(res.message);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (!token) {
    return (
      <p className="mt-6 text-body text-red-600 dark:text-red-400">
        This unsubscribe link is missing its token. Please use the link from one of our emails.
      </p>
    );
  }

  if (status === "done") {
    return (
      <div className="mt-8 flex flex-col items-center gap-3 text-center">
        <CheckCircle2 className="h-10 w-10 text-primary" />
        <p className="text-body text-foreground">{message}</p>
        <Button href="/" variant="outline" className="mt-2">
          Back to home
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-8 flex flex-col items-center gap-4 text-center">
      <MailX className="h-10 w-10 text-muted-foreground" />
      <p className="max-w-md text-body text-muted-foreground">
        Click below to unsubscribe from the MEDIATRON newsletter. Your email address will be
        removed from our list straight away.
      </p>
      <Button onClick={handleUnsubscribe} disabled={status === "loading"}>
        {status === "loading" ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Unsubscribing…
          </>
        ) : (
          "Unsubscribe"
        )}
      </Button>
      {status === "error" && message && (
        <p className="text-body-sm text-red-600 dark:text-red-400">{message}</p>
      )}
    </div>
  );
}

export default function NewsletterUnsubscribePage() {
  return (
    <Section variant="paper" className="pt-40">
      <div className="mx-auto max-w-xl text-center">
        <h1 className="font-display text-display-2">Unsubscribe</h1>
        <Suspense fallback={null}>
          <UnsubscribePanel />
        </Suspense>
      </div>
    </Section>
  );
}

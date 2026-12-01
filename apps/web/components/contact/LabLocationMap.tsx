import { MapPin, ArrowUpRight } from "lucide-react";
import { site } from "@/lib/data/site";

export function LabLocationMap() {
  const { campus } = site;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <iframe
        title={`Map showing ${campus.label}`}
        src={campus.osmEmbedUrl}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="h-64 w-full border-0"
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
        <p className="flex items-start gap-2 text-body-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-signal-600 dark:text-signal-400" />
          {site.address.street}, {site.address.postalCode} {site.address.city}
        </p>
        <a
          href={campus.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-label uppercase tracking-wider text-foreground transition-colors hover:text-signal-700 dark:hover:text-signal-300"
        >
          Open in Google Maps
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

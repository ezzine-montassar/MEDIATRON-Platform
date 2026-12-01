'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PdfPageViewer } from './PdfPageViewer';

// Full-screen overlay that reads a hosted PDF one page at a time. Opened from
// the "preview" button in PublicationContentPanel — the "Content" box itself
// is far too narrow to read a document in, so the reader gets its own large
// surface here. The header echoes the page currently shown; the reader's own
// footer field jumps straight to a typed page. Escape or a click on the
// backdrop closes it.
export function PdfPreviewModal({
  pdfUrl,
  pageCount,
  title,
  onClose,
}: {
  pdfUrl: string;
  pageCount?: number;
  title?: string;
  onClose: () => void;
}) {
  const [{ pageNumber, numPages }, setPdfState] = useState({
    pageNumber: 1,
    numPages: pageCount ?? 0,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex bg-abyss-950/80 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="PDF preview"
      onClick={onClose}
    >
      <div
        className="mx-auto flex min-h-0 w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-6">
          <p className="min-w-0 truncate font-mono text-label uppercase tracking-wider text-muted-foreground">
            {title ?? 'Preview'}
          </p>
          <div className="flex shrink-0 items-center gap-3">
            <span
              aria-live="polite"
              className="font-mono text-label uppercase tracking-wider text-muted-foreground"
            >
              Page {pageNumber} / {numPages || '…'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="focus-ring rounded-full p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 p-3 sm:p-4">
          <PdfPageViewer
            pdfUrl={pdfUrl}
            initialPageCount={pageCount}
            fit="contain"
            className="h-full"
            onStateChange={setPdfState}
          />
        </div>
      </div>
    </div>
  );
}

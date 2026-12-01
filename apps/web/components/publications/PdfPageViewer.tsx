'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// Single-page PDF reader: pdf.js renders one page at a time onto a <canvas>,
// the two circular arrow buttons on either side page through the document, and
// the number field below jumps straight to a typed page. There is no vertical
// scrolling — the page is always shown whole.
//
// `fit="width"` (default) scales the page to the container width and lets the
// column grow as tall as the page needs — used for an inline panel.
// `fit="contain"` scales the page to fit the container's width *and* height, so
// a whole page is visible at once with no scroll — used inside PdfPreviewModal.
//
// pdf.js is loaded from copies vendored under /public/pdfjs rather than through
// the bundler: Next's webpack build mangles pdfjs-dist's ESM entry (the worker
// bootstrap breaks at runtime), whereas the browser loading the prebuilt
// pdf.min.mjs directly works exactly as shipped. Keep both files in sync with
// the pdfjs-dist version in package.json — re-copy build/pdf.min.mjs and
// build/pdf.worker.min.mjs on upgrade.
const PDF_LIB_SRC = '/pdfjs/pdf.min.mjs';
const PDF_WORKER_SRC = '/pdfjs/pdf.worker.min.mjs';

interface PdfJsModule {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (opts: { url: string }) => { promise: Promise<PdfDocumentProxy> };
}

// Minimal structural types — enough to render without pulling pdfjs-dist's
// full type surface into a client bundle boundary.
interface PdfViewport {
  width: number;
  height: number;
}
interface PdfRenderTask {
  promise: Promise<void>;
  cancel: () => void;
}
interface PdfPageProxy {
  getViewport: (opts: { scale: number }) => PdfViewport;
  render: (opts: { canvas: HTMLCanvasElement; viewport: PdfViewport }) => PdfRenderTask;
  cleanup: () => void;
}
interface PdfDocumentProxy {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPageProxy>;
  destroy: () => Promise<void>;
}

type Status = 'loading' | 'ready' | 'error';

export function PdfPageViewer({
  pdfUrl,
  initialPageCount,
  fit = 'width',
  className,
  onStateChange,
}: {
  pdfUrl: string;
  initialPageCount?: number;
  fit?: 'width' | 'contain';
  className?: string;
  // Lets a parent (the preview modal header) mirror the page currently shown.
  onStateChange?: (state: { pageNumber: number; numPages: number }) => void;
}) {
  const pageInputId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const docRef = useRef<PdfDocumentProxy | null>(null);
  const renderTaskRef = useRef<PdfRenderTask | null>(null);

  const [numPages, setNumPages] = useState(initialPageCount ?? 0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [status, setStatus] = useState<Status>('loading');

  // Load the document once per URL.
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setPageNumber(1);

    (async () => {
      try {
        // `as string` keeps TS from trying to resolve the runtime-only path;
        // the webpackIgnore hint keeps the bundler from touching it too.
        const pdfjs: PdfJsModule = await import(/* webpackIgnore: true */ PDF_LIB_SRC as string);
        pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;
        const doc = await pdfjs.getDocument({ url: pdfUrl }).promise;
        if (cancelled) {
          void doc.destroy();
          return;
        }
        docRef.current = doc;
        setNumPages(doc.numPages);
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      void docRef.current?.destroy();
      docRef.current = null;
    };
  }, [pdfUrl]);

  // Keep the visible number field in step with the page actually shown.
  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  // Report the current page / total up to an optional parent.
  useEffect(() => {
    onStateChange?.({ pageNumber, numPages });
  }, [pageNumber, numPages, onStateChange]);

  // Draw the current page. A newer call cancels the render still in flight so
  // pages never paint out of order.
  const renderPage = useCallback(async () => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!doc || !canvas || !container) return;

    renderTaskRef.current?.cancel();

    let page: PdfPageProxy;
    try {
      page = await doc.getPage(pageNumber);
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const unscaled = page.getViewport({ scale: 1 });
    const availWidth = container.clientWidth || unscaled.width;
    // In "contain" mode the page must also fit the container's height; in
    // "width" mode the column is free to grow, so only width constrains it.
    const cssScale =
      fit === 'contain' && container.clientHeight
        ? Math.min(availWidth / unscaled.width, container.clientHeight / unscaled.height)
        : availWidth / unscaled.width;
    const viewport = page.getViewport({ scale: cssScale * dpr });

    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.style.width = `${Math.floor(cssScale * unscaled.width)}px`;
    canvas.style.height = `${Math.floor(cssScale * unscaled.height)}px`;

    const task = page.render({ canvas, viewport });
    renderTaskRef.current = task;
    try {
      await task.promise;
    } catch {
      // Superseded by a newer render (page changed or resized) — ignore.
    }
  }, [pageNumber, fit]);

  useEffect(() => {
    if (status === 'ready') void renderPage();
  }, [status, renderPage]);

  // Keep the page sized to the container as the layout changes.
  useEffect(() => {
    if (status !== 'ready') return;
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => void renderPage());
    });
    observer.observe(container);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [status, renderPage]);

  const goTo = useCallback(
    (next: number) => setPageNumber((current) => Math.min(Math.max(next, 1), numPages || current)),
    [numPages],
  );

  const commitPageInput = useCallback(() => {
    const parsed = Number.parseInt(pageInput, 10);
    const target = Number.isFinite(parsed)
      ? Math.min(Math.max(parsed, 1), numPages || parsed)
      : pageNumber;
    setPageInput(String(target));
    goTo(target);
  }, [pageInput, pageNumber, numPages, goTo]);

  if (status === 'error') {
    return (
      <div className={cn('rounded-xl border border-border bg-card p-6 text-center', className)}>
        <p className="text-body-sm text-muted-foreground">
          The inline reader couldn&apos;t load this document.{' '}
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring underline underline-offset-4 hover:text-foreground"
          >
            Open the PDF in a new tab ↗
          </a>
        </p>
      </div>
    );
  }

  const atStart = status !== 'ready' || pageNumber <= 1;
  const atEnd = status !== 'ready' || pageNumber >= numPages;

  return (
    <div
      className={cn('flex flex-col', fit === 'contain' ? 'min-h-0 h-full' : 'mt-4', className)}
      role="group"
      aria-roledescription="PDF pager"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goTo(pageNumber - 1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          goTo(pageNumber + 1);
        }
      }}
    >
      <div className={cn('flex items-center gap-3 sm:gap-4', fit === 'contain' && 'min-h-0 flex-1')}>
        <ArrowButton direction="prev" onClick={() => goTo(pageNumber - 1)} disabled={atStart} />

        <div
          ref={containerRef}
          className={cn(
            'relative flex flex-1 justify-center overflow-hidden rounded-xl border border-border bg-muted/40',
            fit === 'contain' ? 'h-full items-center' : 'min-h-[320px] items-start',
          )}
        >
          {status === 'loading' && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}
          <canvas
            ref={canvasRef}
            className="block max-w-full"
            aria-label={numPages ? `Page ${pageNumber} of ${numPages}` : 'PDF page'}
          />
        </div>

        <ArrowButton direction="next" onClick={() => goTo(pageNumber + 1)} disabled={atEnd} />
      </div>

      <div className="mt-3 flex items-center justify-center gap-2 font-mono text-label uppercase tracking-wider text-muted-foreground">
        <label htmlFor={pageInputId} className="sr-only">
          Go to page
        </label>
        <span>Page</span>
        <input
          id={pageInputId}
          type="number"
          min={1}
          max={numPages || 1}
          inputMode="numeric"
          value={pageInput}
          disabled={status !== 'ready'}
          onChange={(e) => setPageInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitPageInput();
              (e.target as HTMLInputElement).blur();
            }
          }}
          onBlur={commitPageInput}
          className="focus-ring w-14 rounded-md border border-border bg-background px-2 py-1 text-center text-foreground disabled:opacity-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <span>/ {status === 'ready' ? numPages : '…'}</span>
      </div>
    </div>
  );
}

function ArrowButton({
  direction,
  onClick,
  disabled,
}: {
  direction: 'prev' | 'next';
  onClick: () => void;
  disabled: boolean;
}) {
  const Icon = direction === 'prev' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={direction === 'prev' ? 'Previous page' : 'Next page'}
      className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:border-primary/50 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 sm:h-12 sm:w-12"
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

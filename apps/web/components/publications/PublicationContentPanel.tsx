'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowUpRight, Download, Eye, FileText } from 'lucide-react';

// The reader pulls in pdf.js — load it only in the browser, and only once a
// visitor actually opens the preview.
const PdfPreviewModal = dynamic(
  () => import('./PdfPreviewModal').then((m) => m.PdfPreviewModal),
  { ssr: false },
);

function formatSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Body of the dark "Content" box on the publication detail page:
//  - every external platform a copy of the paper is known to live on, as
//    outbound buttons (DOI, Scopus, publisher, discovery sources…);
//  - whether a PDF is hosted here and, when one is, "Download" (a forced save
//    via the presigned download url) and "preview" (the page-by-page
//    reader in PdfPreviewModal, which shows the current page and takes a
//    typed page number to jump to).
export function PublicationContentPanel({
  platforms,
  pdfUrl,
  pdfDownloadUrl,
  pdfPageCount,
  pdfSizeBytes,
  searchUrl,
  title,
}: {
  platforms: { label: string; url: string }[];
  pdfUrl?: string;
  pdfDownloadUrl?: string;
  pdfPageCount?: number;
  pdfSizeBytes?: number;
  searchUrl: string;
  title: string;
}) {
  const [showPreview, setShowPreview] = useState(false);
  const hasPdf = Boolean(pdfUrl && pdfDownloadUrl);

  const links = platforms.length > 0 ? platforms : [{ label: 'Google Scholar', url: searchUrl }];
  const meta = [
    pdfPageCount ? `${pdfPageCount} page${pdfPageCount === 1 ? '' : 's'}` : null,
    pdfSizeBytes ? formatSize(pdfSizeBytes) : null,
  ].filter(Boolean);

  return (
    <div className="text-center">
      <p className="font-mono text-label uppercase tracking-wider text-mist-400">
        {platforms.length > 0 ? 'Published on' : 'Find it'}
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {links.map((platform) => (
          <a
            key={platform.url}
            href={platform.url}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring inline-flex items-center gap-1.5 rounded-md border border-mist-50/20 px-3 py-2 text-body-sm text-mist-100 transition-colors hover:border-mist-50/40 hover:bg-mist-50/10"
          >
            {platform.label}
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
          </a>
        ))}
      </div>

      <div className="mt-6 border-t border-mist-50/10 pt-5">
        <p className="font-mono text-label uppercase tracking-wider text-mist-400">Document</p>

        {hasPdf ? (
          <>
            <p className="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-body-sm text-mist-100">
              <FileText className="h-4 w-4 shrink-0" />
              <span>PDF available</span>
              {meta.length > 0 && <span className="text-mist-400">· {meta.join(' · ')}</span>}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <a
                href={pdfDownloadUrl}
                className="focus-ring inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 font-medium text-primary-foreground transition-colors hover:bg-brand-300"
              >
                <Download className="h-4 w-4 shrink-0" />
                Download
              </a>
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="focus-ring inline-flex items-center justify-center gap-2 rounded-md border border-mist-50/20 px-4 py-2.5 font-medium text-mist-50 transition-colors hover:bg-mist-50/10"
              >
                <Eye className="h-4 w-4 shrink-0" />
                preview
              </button>
            </div>
          </>
        ) : (
          <p className="mt-2 text-body-sm text-mist-400">
            No document is hosted here — open one of the links above to read it at the source.
          </p>
        )}
      </div>

      {showPreview && hasPdf && (
        <PdfPreviewModal
          pdfUrl={pdfUrl!}
          pageCount={pdfPageCount}
          title={title}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
}

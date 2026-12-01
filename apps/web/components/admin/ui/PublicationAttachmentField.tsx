'use client';

import { useRef, useState } from 'react';
import { FileText, Loader2, Upload, X } from 'lucide-react';
import { publicationsApi, ApiError, type PublicationApiOut, type PublicationAttachmentApiOut } from '@/lib/api';
import { formSurface, type FormSurface } from './FormChrome';

export type PublicationAttachment = {
  file_media_id: string;
  cover_image_media_id: string | null;
  pdf_url: string;
  cover_image_url: string | null;
  original_filename: string;
  page_count: number;
  size_bytes: number;
};

export type PublicationAttachmentSuggestion = { title: string | null; authors: string[] };

/** Rebuilds a PublicationAttachment from an already-fetched publication —
 * used to preload the current attachment when opening an edit form. */
export function publicationAttachmentFromApi(item: PublicationApiOut): PublicationAttachment | null {
  if (!item.file_media_id || !item.pdf_url) return null;
  return {
    file_media_id: item.file_media_id,
    cover_image_media_id: item.cover_image_media_id,
    pdf_url: item.pdf_url,
    cover_image_url: item.cover_image_url,
    original_filename: item.pdf_original_filename ?? 'document.pdf',
    page_count: item.pdf_page_count ?? 0,
    size_bytes: item.pdf_size_bytes ?? 0,
  };
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Shared by AddPublicationPage/EditPublicationPage (via PublicationFields)
// and the member dashboard's own add/edit modal — uploads a PDF/Word file to
// POST /publications/attachments, previews the result, and surfaces the
// backend's extracted title/authors as one-click "apply to form" actions.
export function PublicationAttachmentField({
  attachment,
  onAttach,
  onRemove,
  onApplyTitle,
  onApplyAuthor,
  surface = 'admin',
}: {
  attachment: PublicationAttachment | null;
  onAttach: (attachment: PublicationAttachment, suggestion: PublicationAttachmentSuggestion) => void;
  onRemove: () => void;
  onApplyTitle?: (title: string) => void;
  onApplyAuthor?: (name: string) => void;
  surface?: FormSurface;
}) {
  const s = formSurface(surface);
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<PublicationAttachmentSuggestion | null>(null);
  // Uploading only stores the file — it isn't attached to the publication
  // until the surrounding form is actually submitted. Shown right after a
  // local change so that step isn't easy to miss.
  const [justChanged, setJustChanged] = useState(false);

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    try {
      const result: PublicationAttachmentApiOut = await publicationsApi.uploadAttachment(file);
      const nextSuggestion = { title: result.suggested_title, authors: result.suggested_authors };
      onAttach(
        {
          file_media_id: result.file_media_id,
          cover_image_media_id: result.cover_image_media_id,
          pdf_url: result.pdf_url,
          cover_image_url: result.cover_image_url,
          original_filename: result.original_filename,
          page_count: result.page_count,
          size_bytes: result.size_bytes,
        },
        nextSuggestion,
      );
      setSuggestion(nextSuggestion);
      setJustChanged(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className={s.panel}>
      <label className={`mb-3 block ${s.panelLabel}`}>Document (PDF or Word)</label>

      {!attachment ? (
        <label className={`${s.dropzone} ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
          {uploading ? (
            <Loader2 size={22} className={`animate-spin ${s.dropzoneIcon}`} />
          ) : (
            <Upload size={22} className={s.dropzoneIcon} />
          )}
          <span className={s.dropzoneText}>
            {uploading ? 'Uploading and extracting…' : 'Click to attach a PDF or Word document'}
          </span>
          <span className={s.dropzoneHint}>Word files are converted to PDF automatically</span>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.doc,.docx"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </label>
      ) : (
        <div className={s.filePill}>
          {attachment.cover_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={attachment.cover_image_url}
              alt=""
              className={`h-24 w-20 shrink-0 rounded-lg border object-cover ${
                surface === 'member' ? 'border-border' : 'border-gray-100'
              }`}
            />
          ) : (
            <div
              className={`flex h-24 w-20 shrink-0 items-center justify-center rounded-lg border ${
                surface === 'member' ? 'border-border bg-muted/50' : 'border-gray-100 bg-gray-50'
              }`}
            >
              <FileText size={22} className={s.placeholderIcon} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className={s.fileName}>{attachment.original_filename}</p>
            <p className={s.fileMeta}>
              {attachment.page_count} page{attachment.page_count === 1 ? '' : 's'} · {formatSize(attachment.size_bytes)}
            </p>
            <a
              href={attachment.pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-2 inline-block ${s.quietLink}`}
            >
              Preview
            </a>
          </div>
          <button
            type="button"
            onClick={() => {
              onRemove();
              setSuggestion(null);
              setJustChanged(true);
            }}
            className={s.removeButton}
          >
            <X size={18} />
          </button>
        </div>
      )}

      {justChanged && !error && (
        <p className={s.successText}>
          {attachment ? 'Document attached.' : 'Document removed.'} Click Save below to apply it to the publication.
        </p>
      )}
      {error && <p className={s.errorText}>{error}</p>}

      {suggestion && (suggestion.title || suggestion.authors.length > 0) && (
        <div className={s.suggestionBox}>
          <p className={s.suggestionHeading}>Extracted from the document</p>
          {suggestion.title && (
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className={`min-w-0 truncate ${s.suggestionText}`}>Title: "{suggestion.title}"</span>
              {onApplyTitle && (
                <button
                  type="button"
                  onClick={() => onApplyTitle(suggestion.title!)}
                  className={`shrink-0 ${s.quietLink}`}
                >
                  Use as title
                </button>
              )}
            </div>
          )}
          {suggestion.authors.length > 0 && onApplyAuthor && (
            <div className="mt-2">
              <span className={s.suggestionText}>Authors:</span>
              <div className="mt-1 flex flex-wrap gap-2">
                {suggestion.authors.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onApplyAuthor(name)}
                    className={s.chipButton}
                  >
                    + {name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

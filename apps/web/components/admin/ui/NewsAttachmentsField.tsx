'use client';

import { useRef, useState } from 'react';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { adminNewsApi, type NewsAttachmentApiOut } from '@/lib/adminApi';
import { ApiError } from '@/lib/api';

// Unlike NewsImageField/NewsLinkPreviewField, attachments are their own
// news_id-scoped resource (POST/DELETE /news/{id}/attachments) — uploads and
// removals apply immediately rather than waiting for the surrounding form's
// Save button, since there's no single field on News to stage them into.
export function NewsAttachmentsField({
  newsId,
  attachments,
  onChange,
}: {
  newsId: string;
  attachments: NewsAttachmentApiOut[];
  onChange: (attachments: NewsAttachmentApiOut[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    try {
      const attachment = await adminNewsApi.uploadAttachment(newsId, file);
      onChange([...attachments, attachment]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove(id: string) {
    try {
      await adminNewsApi.removeAttachment(id);
      onChange(attachments.filter((a) => a.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  return (
    <div className="rounded-2xl bg-gray-50 p-6">
      <label className="mb-3 block text-xs font-semibold uppercase tracking-wide text-gray-500">
        Attachments ({attachments.length})
      </label>

      {attachments.length > 0 && (
        <ul className="mb-3 space-y-2">
          {attachments.map((attachment) => (
            <li
              key={attachment.id}
              className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-2.5"
            >
              <FileText size={16} className="shrink-0 text-gray-400" />
              <span className="min-w-0 flex-1 truncate text-sm text-gray-700">
                {attachment.label || attachment.original_filename}
              </span>
              <button
                type="button"
                onClick={() => handleRemove(attachment.id)}
                className="shrink-0 text-gray-400 hover:text-red-600"
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <label
        className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-white px-6 py-4 text-center transition hover:border-gray-400 ${
          uploading ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        {uploading ? <Loader2 size={18} className="animate-spin text-gray-400" /> : <Upload size={18} className="text-gray-400" />}
        <span className="text-sm text-gray-600">{uploading ? 'Uploading…' : 'Add an attachment (PDF, DOC, DOCX, image)'}</span>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.doc,.docx,image/jpeg,image/png"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
      </label>

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}

'use client';

import { useRef, useState } from 'react';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { adminProjectsApi, type ProjectDeliverableApiOut } from '@/lib/adminApi';
import { ApiError } from '@/lib/api';

const DOC_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'report', label: 'Report' },
  { value: 'poster', label: 'Poster' },
  { value: 'presentation', label: 'Presentation' },
  { value: 'other', label: 'Other' },
];

// Like NewsAttachmentsField, this is its own project-scoped resource (POST/
// DELETE /projects/{id}/deliverables) that applies immediately rather than
// waiting for the surrounding form's Save button. Unlike news attachments,
// each deliverable needs a title + type up front — spec's Research Projects
// detail page lists every deliverable by title, type, and upload date.
export function ProjectDeliverablesField({
  projectId,
  deliverables,
  onChange,
}: {
  projectId: string;
  deliverables: ProjectDeliverableApiOut[];
  onChange: (deliverables: ProjectDeliverableApiOut[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState('report');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    if (!title.trim()) {
      setError('Give the document a title before uploading.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const deliverable = await adminProjectsApi.uploadDeliverable(projectId, file, title.trim(), docType);
      onChange([...deliverables, deliverable]);
      setTitle('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleRemove(id: string) {
    try {
      await adminProjectsApi.removeDeliverable(id);
      onChange(deliverables.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    }
  }

  return (
    <div className="rounded-2xl bg-gray-50 p-6">
      <label className="mb-3 block text-xs font-semibold uppercase tracking-wide text-gray-500">
        Deliverables ({deliverables.length})
      </label>

      {deliverables.length > 0 && (
        <ul className="mb-3 space-y-2">
          {deliverables.map((d) => (
            <li key={d.id} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-2.5">
              <FileText size={16} className="shrink-0 text-gray-400" />
              <span className="min-w-0 flex-1 truncate text-sm text-gray-700">{d.title}</span>
              <span className="shrink-0 text-xs uppercase tracking-wide text-gray-400">{d.doc_type}</span>
              <button type="button" onClick={() => handleRemove(d.id)} className="shrink-0 text-gray-400 hover:text-red-600">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          placeholder="Document title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm"
        />
        <select
          value={docType}
          onChange={(e) => setDocType(e.target.value)}
          className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
        >
          {DOC_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <label
        className={`mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-white px-6 py-4 text-center transition hover:border-gray-400 ${
          uploading ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        {uploading ? <Loader2 size={18} className="animate-spin text-gray-400" /> : <Upload size={18} className="text-gray-400" />}
        <span className="text-sm text-gray-600">{uploading ? 'Uploading…' : 'Add a PDF deliverable'}</span>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf"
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

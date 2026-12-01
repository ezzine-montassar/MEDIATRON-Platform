'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { publicationsApi, projectsApi, ApiError, type PublicationApiOut } from '@/lib/api';
import type { LinkedPublicationApiOut } from '@/lib/adminApi';

// Table 12: "Associated Publications ... linked manually by Users or Head of
// Lab." This is the Head-of-Lab side of that (the member side lives on their
// own publication row in /dashboard/publications) — search any publication,
// link/unlink it, applied immediately via POST/DELETE
// /projects/{id}/publications rather than the surrounding form's Save button.
export function ProjectPublicationsField({
  projectId,
  publications,
  onChange,
}: {
  projectId: string;
  publications: LinkedPublicationApiOut[];
  onChange: (publications: LinkedPublicationApiOut[]) => void;
}) {
  const [allPublications, setAllPublications] = useState<PublicationApiOut[]>([]);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Load the whole catalogue so the search below can reach every
    // publication, not just the most recent page of them.
    publicationsApi.list({ limit: 10000 }).then(setAllPublications);
  }, []);

  const linkedIds = useMemo(() => new Set(publications.map((p) => p.id)), [publications]);
  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return allPublications.filter((p) => !linkedIds.has(p.id) && p.title.toLowerCase().includes(q)).slice(0, 8);
  }, [allPublications, linkedIds, search]);

  async function link(publicationId: string) {
    setBusy(true);
    setError(null);
    try {
      const updated = await projectsApi.linkPublication(projectId, publicationId);
      onChange(updated.publications);
      setSearch('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    } finally {
      setBusy(false);
    }
  }

  async function unlink(publicationId: string) {
    setBusy(true);
    setError(null);
    try {
      const updated = await projectsApi.unlinkPublication(projectId, publicationId);
      onChange(updated.publications);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-gray-50 p-6">
      <label className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
        Associated publications ({publications.length})
        {busy && <Loader2 size={12} className="animate-spin" />}
      </label>

      {publications.length > 0 && (
        <ul className="mb-3 space-y-2">
          {publications.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-2.5">
              <span className="min-w-0 flex-1 truncate text-sm text-gray-700">{p.title}</span>
              <button type="button" onClick={() => unlink(p.id)} className="shrink-0 text-gray-400 hover:text-red-600">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        type="text"
        placeholder="Search a publication to link..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
      />
      {results.length > 0 && (
        <ul className="mt-2 space-y-1 rounded-xl border border-gray-200 bg-white p-1">
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => link(p.id)}
                className="block w-full truncate rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"
              >
                {p.title}
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { adminProjectsApi } from '@/lib/adminApi';
import { ApiError } from '@/lib/api';

// Table 13: "Add/remove any team member" is Head-of-Lab-only — this is a
// direct write (PUT /projects/{id}/members, whole-list replace) applied
// immediately per toggle, same immediacy as ProjectDeliverablesField.
export function ProjectMembersField({
  projectId,
  memberIds,
  memberOptions,
  onChange,
}: {
  projectId: string;
  memberIds: string[];
  memberOptions: { id: string; name: string }[];
  onChange: (memberIds: string[]) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(memberId: string) {
    const next = memberIds.includes(memberId) ? memberIds.filter((id) => id !== memberId) : [...memberIds, memberId];
    setSaving(true);
    setError(null);
    try {
      const updated = await adminProjectsApi.setMembers(projectId, next);
      onChange(updated.members.map((m) => m.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl bg-gray-50 p-6">
      <label className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
        Team members ({memberIds.length})
        {saving && <Loader2 size={12} className="animate-spin" />}
      </label>
      {memberOptions.length === 0 ? (
        <p className="text-sm text-gray-500">Loading members…</p>
      ) : (
        <div className="grid max-h-56 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
          {memberOptions.map((m) => (
            <label
              key={m.id}
              className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700"
            >
              <input
                type="checkbox"
                checked={memberIds.includes(m.id)}
                onChange={() => toggle(m.id)}
                className="h-4 w-4 rounded border-gray-300"
              />
              {m.name}
            </label>
          ))}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}

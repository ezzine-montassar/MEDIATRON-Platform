'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { SOCIAL_PLATFORMS, socialPlatformMeta } from '@/lib/socialPlatforms';

type SocialRow = { platformId: string; customLabel: string; url: string };

function linksToRows(links: Record<string, string>): SocialRow[] {
  return Object.entries(links).map(([key, url]) => {
    const isKnown = SOCIAL_PLATFORMS.some((p) => p.id === key);
    return isKnown ? { platformId: key, customLabel: '', url } : { platformId: 'other', customLabel: key, url };
  });
}

function rowsToLinks(rows: SocialRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of rows) {
    const url = row.url.trim();
    const key = (row.platformId === 'other' ? row.customLabel : row.platformId).trim();
    if (url && key) out[key] = url;
  }
  return out;
}

// Used on both the Partner Institutions Add and Edit admin forms. Mirrors
// the member profile page's own social-links editor (app/dashboard/profile)
// but keeps the row/platform bookkeeping internal — the parent form only
// ever sees the flat { platform: url } map, in and out. Relies on the
// parent only rendering this once its `links` prop already holds the
// loaded value (true for both Add — starts empty — and Edit, which gates
// the whole form behind its own "loading" state), since the row state is
// only derived from `links` on mount.
export function PartnerSocialLinksField({
  links,
  onChange,
}: {
  links: Record<string, string>;
  onChange: (links: Record<string, string>) => void;
}) {
  const [rows, setRows] = useState<SocialRow[]>(() => linksToRows(links));
  const [newPlatform, setNewPlatform] = useState<string>(SOCIAL_PLATFORMS[0].id);

  function commit(next: SocialRow[]) {
    setRows(next);
    onChange(rowsToLinks(next));
  }

  const availablePlatforms = SOCIAL_PLATFORMS.filter((p) => !rows.some((r) => r.platformId === p.id));
  const fieldInputClass = 'rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400';

  return (
    <div className="rounded-2xl bg-gray-50 p-6">
      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">
        Social &amp; web links
      </label>
      <p className="mb-3 text-xs text-gray-400">Shown as icon links on the partner&apos;s About page card.</p>

      {rows.length > 0 && (
        <div className="space-y-3">
          {rows.map((row, i) => {
            const meta = row.platformId === 'other' ? null : socialPlatformMeta(row.platformId);
            const Icon = meta?.icon;
            return (
              <div key={i} className="flex items-center gap-2">
                {row.platformId === 'other' ? (
                  <input
                    className={`${fieldInputClass} w-36 shrink-0`}
                    placeholder="Platform name"
                    value={row.customLabel}
                    onChange={(e) => commit(rows.map((r, idx) => (idx === i ? { ...r, customLabel: e.target.value } : r)))}
                  />
                ) : (
                  <span className="flex h-[42px] w-36 shrink-0 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-500">
                    {Icon && <Icon size={15} />}
                    {meta?.label}
                  </span>
                )}
                <input
                  className={`${fieldInputClass} flex-1`}
                  placeholder={SOCIAL_PLATFORMS.find((p) => p.id === row.platformId)?.placeholder ?? 'https://...'}
                  value={row.url}
                  onChange={(e) => commit(rows.map((r, idx) => (idx === i ? { ...r, url: e.target.value } : r)))}
                />
                <button
                  type="button"
                  onClick={() => commit(rows.filter((_, idx) => idx !== i))}
                  className="shrink-0 text-gray-400 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <select
          className={fieldInputClass}
          value={newPlatform}
          onChange={(e) => setNewPlatform(e.target.value)}
        >
          {availablePlatforms.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
          <option value="other">Other...</option>
        </select>
        <button
          type="button"
          onClick={() => commit([...rows, { platformId: newPlatform, customLabel: '', url: '' }])}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-gray-200 px-3 text-sm text-gray-500 transition hover:border-gray-300 hover:text-gray-900"
        >
          <Plus size={15} /> Add link
        </button>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import { StaggerList, StaggerItem } from '@/components/motion/StaggerList';
import { publicationsApi, projectsApi, membersApi, ApiError, type PublicationApiOut, type ProjectApiOut } from '@/lib/api';
import { toDisplayPublication } from '@/lib/adapters';
import { PublicationRow } from '@/components/publications/PublicationRow';
import { Badge } from '@/components/ui/Badge';

// Members manage their own publications directly now — no Lab Head review —
// so every status a member can see is editable/removable in place. The only
// pending_* rows that still reach this list are unreviewed publication-
// discovery finds a member co-authors (see routers/publications.py).
const EDITABLE_STATUSES = new Set(['confirmed', 'pending_add', 'rejected']);

// Reuses the same three-variant Badge as the public site (lime/cyan/neutral)
// for visual consistency — pending_* states all read as "in review" (cyan).
const STATUS_VARIANT: Record<string, 'lime' | 'cyan' | 'neutral'> = {
  confirmed: 'lime',
  pending_add: 'cyan',
  pending_update: 'cyan',
  pending_delete: 'cyan',
  rejected: 'neutral',
};
const STATUS_LABELS: Record<string, string> = {
  confirmed: 'Published',
  pending_add: 'Pending review',
  pending_update: 'Edit pending review',
  pending_delete: 'Deletion pending review',
  rejected: 'Rejected',
};

export default function DashboardPublicationsPage() {
  const [publications, setPublications] = useState<PublicationApiOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Projects this member coordinates or is a team member of — the only ones
  // they're allowed to link their own publications to (Table 12: "linked
  // manually by Users or Head of Lab").
  const [myProjects, setMyProjects] = useState<ProjectApiOut[]>([]);

  async function refresh() {
    const pubs = await publicationsApi.mine();
    setPublications(pubs);
  }

  useEffect(() => {
    refresh().finally(() => setLoading(false));
    membersApi.me().then((me) => projectsApi.list({ memberId: me.id }).then(setMyProjects));
  }, []);

  async function handleLinkToProject(publicationId: string, projectId: string) {
    if (!projectId) return;
    setError(null);
    try {
      await projectsApi.linkPublication(projectId, publicationId);
      const project = myProjects.find((p) => p.id === projectId);
      setNotice(`Linked to project "${project?.title ?? ''}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'An error occurred.');
    }
  }

  async function handleDelete(pub: PublicationApiOut) {
    setError(null);
    try {
      await publicationsApi.remove(pub.id);
      setNotice('Publication removed.');
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'An error occurred.');
    }
  }

  return (
    <div className="space-y-8">
      <Reveal>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-heading-2">My publications</h2>
            <p className="mt-1 text-body-sm text-muted-foreground">
              Add, edit or remove your publications — your changes are published immediately.
            </p>
          </div>
          <Link
            href="/dashboard/publications/new"
            className="focus-ring inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-brand-300"
          >
            <Plus className="h-4 w-4" /> Add
          </Link>
        </div>
      </Reveal>

      {notice && (
        <p className="rounded-md border border-border bg-card px-4 py-3 text-body-sm text-muted-foreground">
          {notice}
        </p>
      )}
      {error && <p className="text-body-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="text-body-sm text-muted-foreground">Loading...</p>
      ) : publications.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
          <BookOpen className="h-7 w-7 text-muted-foreground" />
          <p className="text-body-sm text-muted-foreground">No publications yet.</p>
        </div>
      ) : (
        <ul>
          <StaggerList className="space-y-4">
            {publications.map((p) => (
              <StaggerItem key={p.id} as="li">
                <PublicationRow
                  publication={toDisplayPublication(p)}
                  href={p.status === 'confirmed' ? undefined : null}
                  statusBadge={<Badge variant={STATUS_VARIANT[p.status] ?? 'neutral'}>{STATUS_LABELS[p.status] ?? p.status}</Badge>}
                  actions={
                    EDITABLE_STATUSES.has(p.status) || myProjects.length > 0 ? (
                    <>
                      {EDITABLE_STATUSES.has(p.status) && (
                        <>
                          <Link
                            href={`/dashboard/publications/${p.id}/edit`}
                            className="focus-ring inline-flex items-center gap-1.5 text-body-sm font-medium text-muted-foreground hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </Link>
                          <button
                            onClick={() => handleDelete(p)}
                            className="focus-ring inline-flex items-center gap-1.5 text-body-sm font-medium text-muted-foreground hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </>
                      )}
                      {myProjects.length > 0 && (
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            handleLinkToProject(p.id, e.target.value);
                            e.target.value = '';
                          }}
                          className="focus-ring rounded-md border border-border bg-background px-2 py-1 text-body-sm text-muted-foreground"
                        >
                          <option value="" disabled>
                            Link to project...
                          </option>
                          {myProjects.map((project) => (
                            <option key={project.id} value={project.id}>
                              {project.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </>
                    ) : undefined
                  }
                />
              </StaggerItem>
            ))}
          </StaggerList>
        </ul>
      )}
    </div>
  );
}

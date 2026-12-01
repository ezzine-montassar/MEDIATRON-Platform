'use client';

import { useEffect, useState } from 'react';
import { BookOpen, FolderKanban, Sparkles } from 'lucide-react';
import { StatWidget } from '@/components/dashboard/StatWidget';
import { Reveal } from '@/components/motion/Reveal';
import { useCurrentUser } from '@/components/auth/AuthContext';
import { membersApi, publicationsApi, projectsApi } from '@/lib/api';

type Stats = { publications: number; projects: number; interests: number };

export default function DashboardHomePage() {
  const user = useCurrentUser();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([membersApi.me(), publicationsApi.mine(), projectsApi.list()])
      .then(([member, publications, projects]) => {
        if (cancelled) return;
        const projectCount = projects.filter(
          (p) => p.coordinator_member_id === member.id || p.members.some((m) => m.id === member.id),
        ).length;
        setStats({
          publications: publications.length,
          projects: projectCount,
          interests: member.research_interests.length,
        });
      })
      .catch(() => {
        if (!cancelled) setStats({ publications: 0, projects: 0, interests: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-10">
      <Reveal>
        <p className="font-mono text-label uppercase tracking-wider text-muted-foreground">Welcome</p>
        <h2 className="mt-2 font-display text-heading-2">{user.first_name ?? user.email}</h2>
      </Reveal>

      <Reveal delay={0.05} className="grid gap-5 sm:grid-cols-3">
        <StatWidget label="My publications" value={stats?.publications ?? '—'} icon={BookOpen} />
        <StatWidget label="My projects" value={stats?.projects ?? '—'} icon={FolderKanban} />
        <StatWidget label="Interests" value={stats?.interests ?? '—'} icon={Sparkles} />
      </Reveal>

      <Reveal delay={0.1}>
        <p className="rounded-xl border border-dashed border-border bg-card px-4 py-3 text-body-sm text-muted-foreground">
          Recent activity will show up here as publications, projects, and other updates come in.
        </p>
      </Reveal>
    </div>
  );
}

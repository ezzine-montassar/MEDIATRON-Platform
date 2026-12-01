'use client';

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Search,
  Trash2,
  TriangleAlert,
  XCircle,
} from 'lucide-react';
import {
  publicationDiscoveryApi,
  type PublicationDiscoveryLogEntryApiOut,
  type PublicationDiscoveryRunApiOut,
  type PublicationDiscoveryScheduleApiOut,
} from '@/lib/adminApi';
import { ApiError } from '@/lib/api';
import { ACCENT_THEMES } from '@/lib/adminTheme';
import { primaryButtonClass } from './ui/FormChrome';

const ACCENT = 'cyan' as const;
const RUNNING_POLL_MS = 2000;

/* --------------------------------- time helpers -------------------------------- */

function formatDateTime(value: string | null): string {
  if (!value) return '';
  return new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

function formatClock(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-GB', { hour12: false });
}

/** "In 5 months" / "In 12 days" / "In 3d 4h" / "In 2h 07m 12s" / "Due now". */
function formatCountdown(diffMs: number): string {
  if (diffMs <= 0) return 'Due now';
  const sec = Math.floor(diffMs / 1000);
  const min = Math.floor(sec / 60);
  const hr = Math.floor(min / 60);
  const day = Math.floor(hr / 24);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (day >= 60) {
    const months = Math.round(day / 30.44);
    return `In ${months} month${months === 1 ? '' : 's'}`;
  }
  if (day >= 2) {
    const remHr = hr % 24;
    return remHr > 0 ? `In ${day}d ${remHr}h` : `In ${day} days`;
  }
  if (hr >= 1) return `In ${hr}h ${pad(min % 60)}m ${pad(sec % 60)}s`;
  if (min >= 1) return `In ${min}m ${pad(sec % 60)}s`;
  return `In ${sec}s`;
}

/** "6 days ago" / "in 5 months" / "just now". */
function formatRelative(iso: string, nowMs: number): string {
  const diff = nowMs - new Date(iso).getTime();
  const future = diff < 0;
  let val = Math.abs(diff) / 1000;
  const steps: [number, string][] = [
    [60, 'second'],
    [60, 'minute'],
    [24, 'hour'],
    [30, 'day'],
    [12, 'month'],
    [Number.POSITIVE_INFINITY, 'year'],
  ];
  let unit = 'second';
  for (const [size, name] of steps) {
    if (val < size) {
      unit = name;
      break;
    }
    val /= size;
  }
  const n = Math.floor(val);
  if (n <= 0 && unit === 'second') return future ? 'in a moment' : 'just now';
  const label = `${n} ${unit}${n === 1 ? '' : 's'}`;
  return future ? `in ${label}` : `${label} ago`;
}

function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return sec % 60 ? `${min}m ${sec % 60}s` : `${min}m`;
  const hr = Math.floor(min / 60);
  return `${hr}h ${min % 60}m`;
}

function runSummary(run: PublicationDiscoveryRunApiOut): string {
  const parts = [`${run.publications_created} new publication${run.publications_created === 1 ? '' : 's'}`];
  if (run.duplicates_skipped > 0) parts.push(`${run.duplicates_skipped} already known`);
  if (run.errors.length > 0) parts.push(`${run.errors.length} member${run.errors.length === 1 ? '' : 's'} errored`);
  return parts.join(' · ');
}

/* --------------------------------- feed pieces -------------------------------- */

function Pill({ tone, children }: { tone: 'emerald' | 'amber' | 'gray'; children: ReactNode }) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    gray: 'bg-gray-100 text-gray-500',
  };
  return <span className={`ml-1 rounded px-1 py-px text-[10px] font-medium ${tones[tone]}`}>{children}</span>;
}

function FeedRow({ entry }: { entry: PublicationDiscoveryLogEntryApiOut }) {
  const time = formatClock(entry.ts);
  const kind = entry.kind ?? 'member';

  if (kind === 'phase') {
    return (
      <li className="flex items-center gap-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
        <span className="h-px flex-1 bg-gray-200" />
        <ChevronRight size={11} className="shrink-0" />
        <span className="normal-case tracking-normal">{entry.message}</span>
        <span className="h-px flex-1 bg-gray-200" />
      </li>
    );
  }

  if (kind === 'publication') {
    return (
      <li className="flex items-start gap-2">
        <span className="mt-px shrink-0 font-mono text-[10px] text-gray-300">{time}</span>
        <FileText size={13} className="mt-0.5 shrink-0 text-cyan-600" />
        <span className="min-w-0 flex-1 text-gray-600">
          <span className="font-medium text-gray-900">New pending:</span>{' '}
          <span className="italic text-gray-800">&ldquo;{entry.title}&rdquo;</span>
          {entry.year ? <span className="text-gray-400"> · {entry.year}</span> : null}
          {entry.members.length > 0 && <span className="text-gray-500"> — {entry.members.join(', ')}</span>}
          {entry.matched_by === 'name' && <Pill tone="amber">name match</Pill>}
          {entry.crossref_verified && <Pill tone="emerald">Crossref ✓</Pill>}
          {entry.url && (
            <a
              href={entry.url}
              target="_blank"
              rel="noreferrer"
              className="ml-1 inline-flex items-center align-text-bottom text-cyan-600 hover:text-cyan-700"
              aria-label="Open source"
            >
              <ExternalLink size={11} />
            </a>
          )}
        </span>
      </li>
    );
  }

  // kind === 'member'
  return (
    <li className="flex items-start gap-2">
      <span className="mt-px shrink-0 font-mono text-[10px] text-gray-300">{time}</span>
      <Search size={13} className="mt-0.5 shrink-0 text-gray-400" />
      <span className="min-w-0 flex-1 text-gray-600">
        {entry.source && <span className="text-gray-400">[{entry.source}] </span>}
        <span className="text-gray-800">{entry.member}</span>
        {entry.note ? (
          <span className="text-gray-400"> — {entry.note}</span>
        ) : (
          <>
            {' — '}
            {entry.found ?? 0} work{entry.found === 1 ? '' : 's'}
            {entry.confidence === 'orcid' && <Pill tone="emerald">ORCID</Pill>}
            {entry.confidence === 'name' && <Pill tone="amber">name</Pill>}
          </>
        )}
      </span>
    </li>
  );
}

function RunActivity({ run, live }: { run: PublicationDiscoveryRunApiOut; live: boolean }) {
  const endRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (live) endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [run.log.length, live]);

  return (
    <>
      {run.errors.length > 0 && (
        <ul className="mb-2 space-y-1 text-xs text-red-600">
          {run.errors.map((e, i) => (
            <li key={i} className="flex gap-1.5">
              <TriangleAlert size={12} className="mt-0.5 shrink-0" />
              <span>{e.message}</span>
            </li>
          ))}
        </ul>
      )}
      {run.log.length === 0 ? (
        <p className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs text-gray-400">No activity recorded.</p>
      ) : (
        <ul className="max-h-80 space-y-1.5 overflow-y-auto rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs leading-relaxed">
          {run.log.map((entry, i) => (
            <FeedRow key={i} entry={entry} />
          ))}
          <div ref={endRef} />
        </ul>
      )}
    </>
  );
}

/* --------------------------------- run history ------------------------------- */

const STATUS_TILE: Record<string, { bg: string; fg: string; label: string; spin?: boolean }> = {
  completed: { bg: 'bg-emerald-50', fg: 'text-emerald-600', label: 'Completed' },
  failed: { bg: 'bg-red-50', fg: 'text-red-600', label: 'Failed' },
  running: { bg: 'bg-cyan-50', fg: 'text-cyan-600', label: 'In progress', spin: true },
};

function MetricChip({
  icon: Icon,
  tone,
  children,
}: {
  icon: ComponentType<{ size?: number | string; className?: string }>;
  tone: 'cyan' | 'gray' | 'red';
  children: ReactNode;
}) {
  const tones = {
    cyan: 'bg-cyan-50 text-cyan-700',
    gray: 'bg-gray-100 text-gray-600',
    red: 'bg-red-50 text-red-700',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${tones[tone]}`}>
      <Icon size={11} className="shrink-0" />
      {children}
    </span>
  );
}

function HistoryRow({
  run,
  open,
  deleting,
  now,
  onToggle,
  onDelete,
}: {
  run: PublicationDiscoveryRunApiOut;
  open: boolean;
  deleting: boolean;
  now: number;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const tile = STATUS_TILE[run.status] ?? STATUS_TILE.completed;
  const StatusIcon = run.status === 'completed' ? CheckCircle2 : run.status === 'failed' ? XCircle : Loader2;
  const when = run.finished_at ?? run.started_at;
  const durationMs = run.finished_at
    ? new Date(run.finished_at).getTime() - new Date(run.started_at).getTime()
    : null;

  return (
    <li className="overflow-hidden rounded-xl border border-gray-200 bg-white transition-colors hover:border-gray-300">
      <div className="flex items-start gap-3 p-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tile.bg}`}>
          <StatusIcon size={16} className={`${tile.fg} ${tile.spin ? 'animate-spin' : ''}`} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold text-gray-900">{tile.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                run.triggered_by ? 'bg-violet-50 text-violet-700' : 'bg-sky-50 text-sky-700'
              }`}
            >
              {run.triggered_by ? 'Manual' : 'Automatic'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-gray-400">
            {formatDateTime(when)} · {formatRelative(when, now)}
            {durationMs !== null && ` · ran in ${formatDuration(durationMs)}`}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <MetricChip icon={FileText} tone="cyan">
              {run.publications_created} new
            </MetricChip>
            <MetricChip icon={Copy} tone="gray">
              {run.duplicates_skipped} already known
            </MetricChip>
            {run.errors.length > 0 && (
              <MetricChip icon={TriangleAlert} tone="red">
                {run.errors.length} error{run.errors.length === 1 ? '' : 's'}
              </MetricChip>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={open ? 'Hide activity log' : 'Show activity log'}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            Details
            {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            aria-label="Delete this run from the history"
            title="Delete this run from the history"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-gray-100 bg-gray-50/60 p-3">
          <RunActivity run={run} live={false} />
        </div>
      )}
    </li>
  );
}

/* --------------------------------- main panel -------------------------------- */

export function PublicationDiscoveryPanel() {
  const theme = ACCENT_THEMES[ACCENT];
  const [runs, setRuns] = useState<PublicationDiscoveryRunApiOut[]>([]);
  const [schedule, setSchedule] = useState<PublicationDiscoveryScheduleApiOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function refresh() {
    try {
      const [runsRes, scheduleRes] = await Promise.all([
        publicationDiscoveryApi.listRuns(5),
        publicationDiscoveryApi.schedule(),
      ]);
      setRuns(runsRes);
      setSchedule(scheduleRes);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Loading error.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(tick);
      if (pollRef.current) clearInterval(pollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lastRun = runs[0] ?? null;
  const isRunning = lastRun?.status === 'running';

  useEffect(() => {
    if (isRunning && !pollRef.current) {
      pollRef.current = setInterval(refresh, RUNNING_POLL_MS);
    } else if (!isRunning && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
      refresh(); // pick up the freshly-rescheduled next_run_at once the run ends
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning]);

  async function handleRun() {
    setError(null);
    try {
      await publicationDiscoveryApi.run();
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start the discovery run.');
    }
  }

  async function handleDelete(id: string) {
    if (
      !window.confirm(
        'Remove this run from the history? Only its log and stats are deleted — any publications it already added stay in Pending Approvals.',
      )
    ) {
      return;
    }
    setDeletingId(id);
    setError(null);
    try {
      await publicationDiscoveryApi.deleteRun(id);
      setRuns((prev) => prev.filter((r) => r.id !== id));
      setExpandedId((cur) => (cur === id ? null : cur));
      void refresh(); // reconcile with the server + pull in the next older run
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete the run.');
    } finally {
      setDeletingId(null);
    }
  }

  const nextRunMs = schedule?.next_run_at ? new Date(schedule.next_run_at).getTime() : null;
  const nextRunLabel = !schedule ? '—' : nextRunMs === null ? 'Not scheduled' : formatCountdown(nextRunMs - now);

  let intervalPct: number | null = null;
  if (nextRunMs !== null && schedule?.last_completed_at) {
    const start = new Date(schedule.last_completed_at).getTime();
    if (nextRunMs > start) intervalPct = Math.min(100, Math.max(0, ((now - start) / (nextRunMs - start)) * 100));
  }

  const memberPct =
    lastRun && lastRun.members_total > 0
      ? Math.min(100, (lastRun.members_scanned / lastRun.members_total) * 100)
      : lastRun && lastRun.members_scanned > 0
        ? 6
        : 0;

  return (
    <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${theme.iconBg}`}>
            <Search size={20} className={theme.iconText} />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">Automatic publication discovery</h2>
            <p className="mt-0.5 max-w-xl text-sm text-gray-500">
              Looks up each member&apos;s publications on OpenAlex (free, no scraping) by ORCID, skips anything
              already in the database, and adds new ones as pending — review them in Pending Approvals, with a
              link back to the source to verify each one. Runs automatically every{' '}
              {schedule?.interval_months ?? 6} months, or on demand.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRun}
          disabled={isRunning || loading}
          className={primaryButtonClass(ACCENT)}
        >
          {isRunning ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Searching...
            </>
          ) : (
            'Run discovery now'
          )}
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="mt-4 border-t border-gray-100 pt-4 text-sm text-gray-500">Loading…</p>
      ) : isRunning && lastRun ? (
        /* ---------------------------- live run console ---------------------------- */
        <div className="mt-4 border-t border-gray-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-700">
              <Loader2 size={15} className="animate-spin" /> Discovery run in progress
            </span>
            <span className="text-xs text-gray-400">started {formatRelative(lastRun.started_at, now)}</span>
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>Members scanned</span>
              <span>
                {lastRun.members_scanned}
                {lastRun.members_total > 0 ? ` / ${lastRun.members_total}` : ''}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-full rounded-full bg-cyan-500 transition-all duration-500"
                style={{ width: `${memberPct}%` }}
              />
            </div>
          </div>

          {lastRun.current_step && (
            <p className="mt-2 flex items-center gap-2 text-xs text-cyan-700">
              <Loader2 size={12} className="shrink-0 animate-spin" /> {lastRun.current_step}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2 py-0.5 text-cyan-700">
              <span className="font-semibold">{lastRun.publications_created}</span> new
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-gray-600">
              <span className="font-semibold">{lastRun.duplicates_skipped}</span> already known
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                lastRun.errors.length ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-500'
              }`}
            >
              <span className="font-semibold">{lastRun.errors.length}</span> errors
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-gray-500">
              <Globe size={11} /> OpenAlex · Crossref
            </span>
          </div>

          <div className="mt-3">
            <RunActivity run={lastRun} live />
          </div>
        </div>
      ) : (
        /* ---------------------- idle: schedule strip + history ---------------------- */
        <>
          <div className="mt-4 grid gap-3 border-t border-gray-100 pt-4 sm:grid-cols-2">
            <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
                <Clock size={13} /> Next automatic run
              </div>
              <p className="mt-1 text-lg font-semibold text-gray-900">{nextRunLabel}</p>
              {schedule?.next_run_at && (
                <p className="text-xs text-gray-400">{formatDateTime(schedule.next_run_at)}</p>
              )}
              {intervalPct !== null && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200">
                  <div
                    className="h-full rounded-full bg-cyan-500 transition-all"
                    style={{ width: `${intervalPct}%` }}
                  />
                </div>
              )}
            </div>

            <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
                <CheckCircle2 size={13} /> Last run
              </div>
              {lastRun ? (
                <>
                  <p className="mt-1 text-lg font-semibold text-gray-900">
                    {formatRelative(lastRun.finished_at ?? lastRun.started_at, now)}
                  </p>
                  <p className="text-xs text-gray-400">
                    {formatDateTime(lastRun.finished_at ?? lastRun.started_at)}
                    {lastRun.status === 'completed' && ` · ${runSummary(lastRun)}`}
                    {lastRun.status === 'failed' && ' · failed'}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-sm text-gray-400">No run yet.</p>
              )}
            </div>
          </div>

          {runs.length > 0 && (
            <div className="mt-4 border-t border-gray-100 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">Run history</h3>
                <span className="text-xs text-gray-400">
                  {runs.length} recent run{runs.length === 1 ? '' : 's'}
                </span>
              </div>
              <ul className="mt-3 space-y-2">
                {runs.map((run) => (
                  <HistoryRow
                    key={run.id}
                    run={run}
                    open={expandedId === run.id}
                    deleting={deletingId === run.id}
                    now={now}
                    onToggle={() => setExpandedId(expandedId === run.id ? null : run.id)}
                    onDelete={() => handleDelete(run.id)}
                  />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

import Link from 'next/link';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { ACCENT_THEMES, type AccentColor } from '@/lib/adminTheme';
import { cn } from '@/lib/utils';

// The Add/Edit forms are shared by two visually distinct areas:
//  - 'admin'  — the Admin / Lab Head workspace, a hard light theme
//               (bg-gray-50 shell, no dark mode).
//  - 'member' — the Member dashboard, which is fully theme-token driven
//               and follows the viewer's light/dark preference.
// Every colour choice below is keyed on this so the member-facing publication
// pages match the rest of their dashboard. 'admin' is the default everywhere,
// so existing callers are untouched.
export type FormSurface = 'admin' | 'member';

// Page shell for Add/Edit forms — centered on the page instead of hugging
// the left edge of the content area, with room to breathe on wide screens.
export const FORM_PAGE_CLASS = 'mx-auto w-full max-w-6xl pb-16';

export const FORM_CARD_CLASS = 'mt-8 space-y-8 rounded-3xl border border-gray-100 bg-white p-8 shadow-xl shadow-gray-200/60 md:p-12';

// Fields sit side by side to fill the wider card instead of stacking
// one-per-row; FormField spans long-form fields (textarea) across the row.
export const FIELDS_GRID_CLASS = 'grid grid-cols-1 gap-x-8 gap-y-7 sm:grid-cols-2 xl:grid-cols-3';

export const GHOST_BUTTON_CLASS =
  'rounded-xl px-4 py-3 text-sm font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900';

export const BASE_INPUT_CLASS =
  'w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 transition focus:border-transparent focus:outline-none focus:ring-2';

// ---------------------------------------------------------------------------
// Surface-aware class sets. 'admin' reproduces the literal classes used
// before this prop existed; 'member' is the token-driven equivalent.
// ---------------------------------------------------------------------------
interface SurfaceClasses {
  page: string;
  card: string;
  /** nested sub-panel: type-specific fields, attachment, authors, cover */
  panel: string;
  /** small uppercase field label */
  label: string;
  /** heading label inside a panel ("Authors", dropzone title) */
  panelLabel: string;
  divider: string;
  ghostButton: string;
  /** dashed upload dropzone, empty state */
  dropzone: string;
  dropzoneText: string;
  dropzoneHint: string;
  /** the upload / spinner glyph inside the dropzone */
  dropzoneIcon: string;
  /** filled card once a file/image is attached */
  filePill: string;
  fileName: string;
  fileMeta: string;
  placeholderIcon: string;
  quietLink: string;
  removeButton: string;
  successText: string;
  errorText: string;
  errorBanner: string;
  /** "extracted from the document" suggestion box */
  suggestionBox: string;
  suggestionHeading: string;
  suggestionText: string;
  chipButton: string;
}

const SURFACES: Record<FormSurface, SurfaceClasses> = {
  admin: {
    page: FORM_PAGE_CLASS,
    card: FORM_CARD_CLASS,
    panel: 'rounded-2xl bg-gray-50 p-6',
    label: 'mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-500',
    panelLabel: 'text-xs font-semibold uppercase tracking-wide text-gray-500',
    divider: 'border-t border-gray-100',
    ghostButton: GHOST_BUTTON_CLASS,
    dropzone:
      'flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-white px-6 py-8 text-center transition hover:border-gray-400',
    dropzoneText: 'text-sm text-gray-600',
    dropzoneHint: 'text-xs text-gray-400',
    dropzoneIcon: 'text-gray-400',
    filePill: 'flex items-start gap-4 rounded-xl border border-gray-200 bg-white p-4',
    fileName: 'truncate text-sm font-medium text-gray-900',
    fileMeta: 'mt-1 text-xs text-gray-500',
    placeholderIcon: 'text-gray-300',
    quietLink: 'text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-800',
    removeButton: 'shrink-0 text-gray-400 hover:text-red-600',
    successText: 'mt-2 text-xs font-medium text-emerald-600',
    errorText: 'mt-2 text-xs text-red-600',
    errorBanner: 'mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700',
    suggestionBox: 'mt-3 rounded-xl border border-dashed border-gray-300 bg-white p-4 text-sm',
    suggestionHeading: 'text-xs font-semibold uppercase tracking-wide text-gray-500',
    suggestionText: 'text-gray-700',
    chipButton:
      'rounded-full border border-gray-200 px-2.5 py-1 text-xs text-gray-600 hover:border-gray-400 hover:text-gray-900',
  },
  member: {
    page: 'mx-auto w-full max-w-5xl pb-16',
    card: 'mt-8 space-y-8 rounded-2xl border border-border bg-card p-6 sm:p-8',
    panel: 'rounded-2xl border border-border bg-muted/50 p-6',
    label: 'mb-2 block font-mono text-label uppercase tracking-wider text-muted-foreground',
    panelLabel: 'font-mono text-label uppercase tracking-wider text-muted-foreground',
    divider: 'border-t border-border',
    ghostButton:
      'rounded-md px-4 py-3 text-body-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground',
    dropzone:
      'flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border bg-card px-6 py-8 text-center transition hover:border-muted-foreground/40',
    dropzoneText: 'text-body-sm text-muted-foreground',
    dropzoneHint: 'text-label text-muted-foreground/70',
    dropzoneIcon: 'text-muted-foreground/60',
    filePill: 'flex items-start gap-4 rounded-xl border border-border bg-card p-4',
    fileName: 'truncate text-body-sm font-medium text-foreground',
    fileMeta: 'mt-1 text-label text-muted-foreground',
    placeholderIcon: 'text-muted-foreground/50',
    quietLink: 'text-label font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground',
    removeButton: 'shrink-0 text-muted-foreground hover:text-red-600',
    successText: 'mt-2 text-label font-medium text-primary',
    errorText: 'mt-2 text-label text-red-600',
    errorBanner:
      'mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-body-sm text-red-600 dark:text-red-400',
    suggestionBox: 'mt-3 rounded-xl border border-dashed border-border bg-background p-4 text-body-sm',
    suggestionHeading: 'font-mono text-label uppercase tracking-wider text-muted-foreground',
    suggestionText: 'text-foreground',
    chipButton:
      'rounded-full border border-border px-2.5 py-1 text-label text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground',
  },
};

export function formSurface(surface: FormSurface = 'admin'): SurfaceClasses {
  return SURFACES[surface];
}

export function primaryButtonClass(accent: AccentColor, surface: FormSurface = 'admin') {
  if (surface === 'member') {
    return 'focus-ring inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-body-sm font-medium text-primary-foreground transition hover:bg-brand-300 disabled:cursor-not-allowed disabled:opacity-60';
  }
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60',
    ACCENT_THEMES[accent].solid,
  );
}

export function inputClass(accent: AccentColor, surface: FormSurface = 'admin') {
  if (surface === 'member') {
    return 'focus-ring w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-body-sm text-foreground placeholder:text-muted-foreground';
  }
  return cn(BASE_INPUT_CLASS, ACCENT_THEMES[accent].ring);
}

export function FormHero({
  accent,
  icon: Icon,
  title,
  subtitle,
  backHref,
  backLabel,
  surface = 'admin',
}: {
  accent: AccentColor;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  backHref: string;
  backLabel: string;
  surface?: FormSurface;
}) {
  if (surface === 'member') {
    return (
      <>
        <Link
          href={backHref}
          className="focus-ring mb-6 inline-flex items-center gap-1.5 text-body-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft size={16} />
          {backLabel}
        </Link>

        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-muted text-foreground">
            <Icon size={24} />
          </span>
          <div>
            <h1 className="font-display text-heading-2 text-foreground">{title}</h1>
            <p className="mt-1 text-body-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>
      </>
    );
  }

  const theme = ACCENT_THEMES[accent];
  return (
    <>
      <Link
        href={backHref}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 transition hover:text-gray-800"
      >
        <ArrowLeft size={16} />
        {backLabel}
      </Link>

      <div className={cn('relative overflow-hidden rounded-3xl bg-gradient-to-br p-8 shadow-lg md:p-10', theme.gradient)}>
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute -bottom-12 right-20 h-28 w-28 rounded-full bg-white/10" />
        <div className="relative flex items-center gap-5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
            <Icon size={26} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-white md:text-4xl">{title}</h1>
            <p className="mt-1.5 text-base text-white/80">{subtitle}</p>
          </div>
        </div>
      </div>
    </>
  );
}

export function DraftBanner({
  accent,
  onDiscard,
  surface = 'admin',
}: {
  accent: AccentColor;
  onDiscard: () => void;
  surface?: FormSurface;
}) {
  const className =
    surface === 'member'
      ? 'mt-4 flex items-center justify-between gap-3 rounded-xl border border-secondary/30 bg-secondary/10 px-4 py-3 text-body-sm text-foreground'
      : cn(
          'mt-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm',
          ACCENT_THEMES[accent].softBorder,
          ACCENT_THEMES[accent].soft,
        );
  return (
    <div className={className}>
      <span>We restored the draft you left off last time.</span>
      <button type="button" onClick={onDiscard} className="shrink-0 font-medium underline underline-offset-2 hover:opacity-80">
        Discard draft
      </button>
    </div>
  );
}

export function ErrorBanner({ message, surface = 'admin' }: { message: string; surface?: FormSurface }) {
  return <p className={formSurface(surface).errorBanner}>{message}</p>;
}

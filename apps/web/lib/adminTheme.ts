export type AccentColor =
  | 'indigo'
  | 'cyan'
  | 'violet'
  | 'amber'
  | 'teal'
  | 'emerald'
  | 'rose'
  | 'orange'
  | 'sky'
  | 'slate';

interface AccentTheme {
  /** Hero header background (Add/Edit page banner). */
  gradient: string;
  /** Input focus ring. */
  ring: string;
  /** Primary button (solid). */
  solid: string;
  /** Icon badge background (soft). */
  iconBg: string;
  /** Icon badge icon/text color. */
  iconText: string;
  /** Draft-restored banner background + text. */
  soft: string;
  /** Draft-restored banner border. */
  softBorder: string;
  /** List card / stat tile hover border. */
  cardHover: string;
  /** Text-link hover color (e.g. row action icons). */
  linkHover: string;
}

// Every value below is written as a literal string, never built with a
// template (e.g. `` `bg-${name}-500` ``) — Tailwind's content scanner only
// picks up class names it can see as literal text, so a dynamically-built
// string here would silently produce no CSS.
export const ACCENT_THEMES: Record<AccentColor, AccentTheme> = {
  indigo: {
    gradient: 'from-indigo-500 to-indigo-700',
    ring: 'focus:ring-indigo-500',
    solid: 'bg-indigo-600 hover:bg-indigo-700',
    iconBg: 'bg-indigo-100',
    iconText: 'text-indigo-600',
    soft: 'bg-indigo-50 text-indigo-800',
    softBorder: 'border-indigo-200',
    cardHover: 'hover:border-indigo-300',
    linkHover: 'hover:text-indigo-600',
  },
  cyan: {
    gradient: 'from-cyan-500 to-cyan-700',
    ring: 'focus:ring-cyan-500',
    solid: 'bg-cyan-600 hover:bg-cyan-700',
    iconBg: 'bg-cyan-100',
    iconText: 'text-cyan-600',
    soft: 'bg-cyan-50 text-cyan-800',
    softBorder: 'border-cyan-200',
    cardHover: 'hover:border-cyan-300',
    linkHover: 'hover:text-cyan-600',
  },
  violet: {
    gradient: 'from-violet-500 to-violet-700',
    ring: 'focus:ring-violet-500',
    solid: 'bg-violet-600 hover:bg-violet-700',
    iconBg: 'bg-violet-100',
    iconText: 'text-violet-600',
    soft: 'bg-violet-50 text-violet-800',
    softBorder: 'border-violet-200',
    cardHover: 'hover:border-violet-300',
    linkHover: 'hover:text-violet-600',
  },
  amber: {
    gradient: 'from-amber-500 to-amber-700',
    ring: 'focus:ring-amber-500',
    solid: 'bg-amber-600 hover:bg-amber-700',
    iconBg: 'bg-amber-100',
    iconText: 'text-amber-600',
    soft: 'bg-amber-50 text-amber-800',
    softBorder: 'border-amber-200',
    cardHover: 'hover:border-amber-300',
    linkHover: 'hover:text-amber-600',
  },
  teal: {
    gradient: 'from-teal-500 to-teal-700',
    ring: 'focus:ring-teal-500',
    solid: 'bg-teal-600 hover:bg-teal-700',
    iconBg: 'bg-teal-100',
    iconText: 'text-teal-600',
    soft: 'bg-teal-50 text-teal-800',
    softBorder: 'border-teal-200',
    cardHover: 'hover:border-teal-300',
    linkHover: 'hover:text-teal-600',
  },
  emerald: {
    gradient: 'from-emerald-500 to-emerald-700',
    ring: 'focus:ring-emerald-500',
    solid: 'bg-emerald-600 hover:bg-emerald-700',
    iconBg: 'bg-emerald-100',
    iconText: 'text-emerald-600',
    soft: 'bg-emerald-50 text-emerald-800',
    softBorder: 'border-emerald-200',
    cardHover: 'hover:border-emerald-300',
    linkHover: 'hover:text-emerald-600',
  },
  rose: {
    gradient: 'from-rose-500 to-rose-700',
    ring: 'focus:ring-rose-500',
    solid: 'bg-rose-600 hover:bg-rose-700',
    iconBg: 'bg-rose-100',
    iconText: 'text-rose-600',
    soft: 'bg-rose-50 text-rose-800',
    softBorder: 'border-rose-200',
    cardHover: 'hover:border-rose-300',
    linkHover: 'hover:text-rose-600',
  },
  orange: {
    gradient: 'from-orange-500 to-orange-700',
    ring: 'focus:ring-orange-500',
    solid: 'bg-orange-600 hover:bg-orange-700',
    iconBg: 'bg-orange-100',
    iconText: 'text-orange-600',
    soft: 'bg-orange-50 text-orange-800',
    softBorder: 'border-orange-200',
    cardHover: 'hover:border-orange-300',
    linkHover: 'hover:text-orange-600',
  },
  sky: {
    gradient: 'from-sky-500 to-sky-700',
    ring: 'focus:ring-sky-500',
    solid: 'bg-sky-600 hover:bg-sky-700',
    iconBg: 'bg-sky-100',
    iconText: 'text-sky-600',
    soft: 'bg-sky-50 text-sky-800',
    softBorder: 'border-sky-200',
    cardHover: 'hover:border-sky-300',
    linkHover: 'hover:text-sky-600',
  },
  slate: {
    gradient: 'from-slate-500 to-slate-700',
    ring: 'focus:ring-slate-500',
    solid: 'bg-slate-600 hover:bg-slate-700',
    iconBg: 'bg-slate-100',
    iconText: 'text-slate-600',
    soft: 'bg-slate-50 text-slate-800',
    softBorder: 'border-slate-200',
    cardHover: 'hover:border-slate-300',
    linkHover: 'hover:text-slate-600',
  },
};

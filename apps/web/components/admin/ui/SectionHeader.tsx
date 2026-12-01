import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ACCENT_THEMES, type AccentColor } from '@/lib/adminTheme';
import { cn } from '@/lib/utils';

export function SectionHeader({
  accent,
  icon: Icon,
  title,
  subtitle,
  actions,
}: {
  accent: AccentColor;
  icon: LucideIcon;
  title: string;
  subtitle: ReactNode;
  actions?: ReactNode;
}) {
  const theme = ACCENT_THEMES[accent];
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', theme.iconBg)}>
          <Icon size={22} className={theme.iconText} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
          <p className="mt-1 text-sm text-gray-500">{subtitle}</p>
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

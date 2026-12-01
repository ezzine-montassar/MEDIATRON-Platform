'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ConfirmTone = 'primary' | 'danger' | 'purple' | 'emerald';

const TONES: Record<ConfirmTone, { iconWrap: string; confirmBtn: string }> = {
  primary: {
    iconWrap: 'bg-cyan-100 text-cyan-700',
    confirmBtn: 'bg-cyan-600 hover:bg-cyan-500',
  },
  danger: {
    iconWrap: 'bg-red-100 text-red-700',
    confirmBtn: 'bg-red-600 hover:bg-red-500',
  },
  purple: {
    iconWrap: 'bg-purple-100 text-purple-700',
    confirmBtn: 'bg-purple-600 hover:bg-purple-500',
  },
  emerald: {
    iconWrap: 'bg-emerald-100 text-emerald-700',
    confirmBtn: 'bg-emerald-600 hover:bg-emerald-500',
  },
};

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  icon?: LucideIcon;
  /** Keeps the dialog open with a spinner on the confirm button while the
   *  action runs; also blocks Escape / backdrop dismissal. */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Centered, animated confirmation modal for the Admin / Lab Head workspace —
 *  a styled replacement for window.confirm(). Rendered through a portal on
 *  document.body so it stays perfectly centered regardless of where it is
 *  mounted in the tree. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  icon: Icon,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();
  const t = TONES[tone];

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) {
      setShown(false);
      return;
    }
    const raf = requestAnimationFrame(() => setShown(true));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => confirmRef.current?.focus(), 60);

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busy) onCancel();
    }
    document.addEventListener('keydown', onKey);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, busy, onCancel]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[80] flex items-center justify-center p-4 transition-opacity duration-200',
        shown ? 'opacity-100' : 'opacity-0',
      )}
    >
      <div
        aria-hidden
        onClick={() => !busy && onCancel()}
        className="absolute inset-0 bg-gray-900/50 backdrop-blur-[3px]"
      />

      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cn(
          'relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl shadow-gray-900/20 ring-1 ring-gray-900/5',
          'transition-all duration-200 ease-out',
          shown ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-3 scale-95 opacity-0',
        )}
      >
        <button
          type="button"
          onClick={() => !busy && onCancel()}
          aria-label={cancelLabel}
          className="absolute right-3.5 top-3.5 rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
        >
          <X size={18} />
        </button>

        <div className="p-6">
          <div className="flex gap-4">
            {Icon && (
              <span
                className={cn(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
                  t.iconWrap,
                )}
              >
                <Icon size={20} />
              </span>
            )}
            <div className="min-w-0 pt-0.5">
              <h2 id={titleId} className="text-base font-semibold text-gray-900">
                {title}
              </h2>
              {description && (
                <p id={descId} className="mt-1.5 text-sm leading-relaxed text-gray-500">
                  {description}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
          <button
            type="button"
            onClick={() => !busy && onCancel()}
            disabled={busy}
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-600 transition hover:bg-gray-200/70 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-gray-400',
              'disabled:cursor-not-allowed disabled:opacity-70',
              t.confirmBtn,
            )}
          >
            {busy && <Loader2 size={15} className="animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

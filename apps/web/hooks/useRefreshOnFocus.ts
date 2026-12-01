import { useEffect, useRef } from 'react';

/**
 * Re-runs `onRefresh` whenever the tab comes back to the foreground (window
 * `focus` or the tab becoming visible again).
 *
 * The admin/lab-head dashboards fetch once on mount and never again. Without
 * this, an item that another role changed while the Lab Head was on a
 * different tab lingers on screen until a manual reload — e.g. an Admin
 * withdraws an event they submitted (it is hard-deleted server-side, see
 * approval_workflow.py's delete route) but it stays painted in the Lab Head's
 * "Pending Approvals" / Events list.
 *
 * Debounced so `focus` and `visibilitychange` firing together only trigger
 * one refetch, and skipped entirely while the tab is hidden.
 */
export function useRefreshOnFocus(onRefresh: () => void) {
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    let lastRun = 0;
    const run = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastRun < 1000) return;
      lastRun = now;
      onRefreshRef.current();
    };
    window.addEventListener('focus', run);
    document.addEventListener('visibilitychange', run);
    return () => {
      window.removeEventListener('focus', run);
      document.removeEventListener('visibilitychange', run);
    };
  }, []);
}

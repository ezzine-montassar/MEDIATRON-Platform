'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Move, RotateCcw, X, ZoomIn } from 'lucide-react';
import { photoFrameStyle } from './InitialsAvatar';

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round2 = (n: number) => Math.round(n * 100) / 100;

export type PhotoFrame = { positionX: number; positionY: number; zoom: number };

/**
 * Facebook-style, non-destructive photo repositioner. Drag the photo inside a
 * square frame to pick the focal point, slide (or wheel) to zoom about it.
 * Nothing is uploaded or re-cropped — Save just lifts the three numbers back
 * to the parent form, which sends them alongside the profile update. The
 * live frame is drawn with photoFrameStyle(), the exact style InitialsAvatar
 * uses everywhere the photo is shown, so what you see here is what ships.
 */
export function MemberPhotoAdjuster({
  photoUrl,
  positionX,
  positionY,
  zoom,
  onCancel,
  onSave,
}: {
  photoUrl: string;
  positionX: number;
  positionY: number;
  zoom: number;
  onCancel: () => void;
  onSave: (frame: PhotoFrame) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [x, setX] = useState(positionX);
  const [y, setY] = useState(positionY);
  const [z, setZ] = useState(zoom);
  const viewportRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerId: number; clientX: number; clientY: number; x: number; y: number; size: number } | null>(
    null,
  );

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel();
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [onCancel]);

  // Non-passive so preventDefault() actually stops the page scrolling while
  // the pointer is zooming over the frame.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      setZ((prev) => clamp(prev - e.deltaY * 0.0015, MIN_ZOOM, MAX_ZOOM));
    }
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [mounted]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = viewportRef.current;
      if (!el) return;
      el.setPointerCapture(e.pointerId);
      drag.current = { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, x, y, size: el.clientWidth || 1 };
    },
    [x, y],
  );

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    // One frame-width of drag sweeps object-position across its full range;
    // dragging the photo right reveals more of its left side (x decreases).
    const dxPct = ((e.clientX - d.clientX) / d.size) * 100;
    const dyPct = ((e.clientY - d.clientY) / d.size) * 100;
    setX(clamp(d.x - dxPct, 0, 100));
    setY(clamp(d.y - dyPct, 0, 100));
  }, []);

  const endDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  }, []);

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div aria-hidden className="absolute inset-0 bg-abyss-950/60 backdrop-blur-[2px]" onClick={onCancel} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Adjust photo"
        className="relative w-full max-w-sm rounded-xl border border-border bg-background p-5 shadow-xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-heading-3 text-foreground">Adjust photo</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X size={18} />
          </button>
        </div>

        <div
          ref={viewportRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="relative mx-auto aspect-square w-full max-w-[280px] cursor-grab touch-none select-none overflow-hidden rounded-xl border border-border bg-muted active:cursor-grabbing"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl}
            alt=""
            draggable={false}
            className="pointer-events-none h-full w-full object-cover"
            style={photoFrameStyle(x, y, z)}
          />
          <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10" />
        </div>

        <p className="mt-2 flex items-center justify-center gap-1.5 text-body-sm text-muted-foreground">
          <Move size={13} /> Drag to reposition
        </p>

        <label className="mt-3 flex items-center gap-3">
          <ZoomIn size={16} className="shrink-0 text-muted-foreground" />
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={z}
            onChange={(e) => setZ(Number(e.target.value))}
            aria-label="Zoom"
            className="h-1.5 w-full cursor-pointer accent-primary"
          />
        </label>

        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setX(50);
              setY(50);
              setZ(1);
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-body-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw size={14} /> Reset
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-md border border-border px-3 py-2 text-body-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave({ positionX: round2(x), positionY: round2(y), zoom: round2(z) })}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-body-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Check size={14} /> Apply
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

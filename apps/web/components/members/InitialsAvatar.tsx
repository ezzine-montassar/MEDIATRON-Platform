import { cn } from "@/lib/utils";

const sizeClasses = {
  header: "h-12 w-12 text-base",
  sm: "h-10 w-10 text-sm",
  md: "h-14 w-14 text-lg",
  lg: "h-24 w-24 md:h-28 md:w-28 text-3xl",
  xl: "h-32 w-32 md:h-40 md:w-40 text-4xl md:text-5xl",
  "2xl": "h-40 w-40 md:h-52 md:w-52 text-5xl md:text-6xl",
} as const;

/** Simple deterministic string hash so the same name always maps to the same hue. */
function hashString(input: string) {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/**
 * Turns the member's stored photo framing into the CSS that renders it. The
 * uploaded image is never re-cropped: `positionX/Y` is the focal point (a
 * percentage, `object-position` semantics) and `zoom` scales the image about
 * that same point. Defaults 50/50/1 collapse to a plain `object-fit: cover`,
 * so photos uploaded before repositioning existed look exactly as before.
 * MemberPhotoAdjuster's live preview builds the same style from the same
 * numbers, which is what makes the editor WYSIWYG.
 */
export function photoFrameStyle(
  positionX = 50,
  positionY = 50,
  zoom = 1,
): React.CSSProperties {
  return {
    objectPosition: `${positionX}% ${positionY}%`,
    transform: zoom !== 1 ? `scale(${zoom})` : undefined,
    transformOrigin: `${positionX}% ${positionY}%`,
  };
}

/**
 * A member's real photo when they've uploaded one; otherwise a colored
 * initials avatar standing in for it — the lab intentionally avoids fake
 * team photography, so the color is derived deterministically from the
 * member's name.
 */
export function InitialsAvatar({
  name,
  photoUrl,
  photoPositionX = 50,
  photoPositionY = 50,
  photoZoom = 1,
  size = "md",
  className,
}: {
  name: string;
  photoUrl?: string;
  photoPositionX?: number;
  photoPositionY?: number;
  photoZoom?: number;
  size?: keyof typeof sizeClasses;
  className?: string;
}) {
  if (photoUrl) {
    return (
      <div className={cn("relative shrink-0 overflow-hidden rounded-xl", sizeClasses[size], className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photoUrl}
          alt={name}
          className="h-full w-full object-cover"
          style={photoFrameStyle(photoPositionX, photoPositionY, photoZoom)}
        />
      </div>
    );
  }

  const hue = hashString(name) % 360;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex shrink-0 select-none items-center justify-center rounded-xl font-display font-semibold text-white",
        sizeClasses[size],
        className,
      )}
      style={{ backgroundColor: `hsl(${hue}, 48%, 40%)` }}
    >
      {getInitials(name)}
    </div>
  );
}

import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your MEDIATRON member account.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-abyss-950 px-6 py-16">
      {/* object-cover always fills the viewport with no gaps, regardless of
          the window's aspect ratio — a plain CSS background-image can't
          guarantee that the way object-fit does. `unoptimized` bypasses
          Next's image resizing pipeline (no `sharp` in this environment,
          and it was serving a mismatched resolution that left a sliver of
          the page background exposed at the right edge) — we want the
          exact source file, not a generated variant. */}
      <Image src="/images/bg_login.png" alt="" fill priority unoptimized className="object-cover" />

      {/* Darkens the photo just enough to keep the glass card and its text
          readable, without hiding the artwork. */}
      <div aria-hidden className="absolute inset-0 bg-abyss-950/40" />

      <div className="relative z-10 w-full max-w-md">{children}</div>
    </div>
  );
}

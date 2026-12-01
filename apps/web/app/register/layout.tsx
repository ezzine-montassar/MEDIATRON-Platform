import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your MEDIATRON member account.",
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-abyss-950 px-6 py-16">
      {/* Same treatment as the login page for visual continuity between the
          two auth screens — see login/layout.tsx for why `unoptimized`. */}
      <Image src="/images/bg_login.png" alt="" fill priority unoptimized className="object-cover" />

      <div aria-hidden className="absolute inset-0 bg-abyss-950/40" />

      <div className="relative z-10 w-full max-w-md">{children}</div>
    </div>
  );
}

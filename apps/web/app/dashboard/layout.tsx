import type { Metadata } from "next";
import { Logo } from "@/components/ui/Logo";
import { SidebarNav } from "@/components/dashboard/SidebarNav";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { MemberProfileGuard } from "@/components/auth/RoleGuard";

export const metadata: Metadata = {
  title: "Member area",
  description: "MEDIATRON member dashboard.",
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <MemberProfileGuard>
      <div className="flex min-h-screen flex-col bg-background text-foreground md:flex-row">
        <aside className="border-b border-border md:w-60 md:shrink-0 md:border-b-0 md:border-r">
          <div className="hidden items-center gap-2 border-b border-border px-4 py-5 md:flex">
            <Logo />
          </div>
          <SidebarNav />
        </aside>

        <div className="flex min-h-screen flex-1 flex-col">
          <DashboardHeader />
          <main className="flex-1 px-6 py-8 md:px-8">{children}</main>
        </div>
      </div>
    </MemberProfileGuard>
  );
}

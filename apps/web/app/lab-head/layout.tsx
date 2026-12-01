import type { Metadata } from "next";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminHeader } from "@/components/admin/AdminHeader";

export const metadata: Metadata = {
  title: "Lab Head",
  description: "MEDIATRON lab head workspace.",
};

export default function LabHeadLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allow={["lab_head"]}>
      <div className="flex h-screen bg-gray-50">
        <AdminSidebar role="lab_head" />
        <div className="flex flex-1 flex-col overflow-hidden">
          <AdminHeader />
          <main className="flex-1 overflow-y-auto p-8">{children}</main>
        </div>
      </div>
    </RoleGuard>
  );
}

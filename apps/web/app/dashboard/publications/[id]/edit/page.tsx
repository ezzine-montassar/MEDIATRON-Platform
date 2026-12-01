import { EditPublicationPage } from "@/components/admin/EditPublicationPage";

export default function DashboardPublicationsEditPage({ params }: { params: { id: string } }) {
  return <EditPublicationPage role="member" itemId={params.id} />;
}

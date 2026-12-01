import { EditResourcePage } from "@/components/admin/EditResourcePage";

export default function AdminEventsEditPage({ params }: { params: { id: string } }) {
  return <EditResourcePage resourceKey="events" role="admin" itemId={params.id} />;
}

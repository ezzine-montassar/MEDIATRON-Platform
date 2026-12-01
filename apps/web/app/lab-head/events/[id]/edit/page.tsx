import { EditResourcePage } from "@/components/admin/EditResourcePage";

export default function LabHeadEventsEditPage({ params }: { params: { id: string } }) {
  return <EditResourcePage resourceKey="events" role="lab_head" itemId={params.id} />;
}

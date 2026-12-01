import { EditPublicationPage } from "@/components/admin/EditPublicationPage";

export default function LabHeadPublicationsEditPage({ params }: { params: { id: string } }) {
  return <EditPublicationPage role="lab_head" itemId={params.id} />;
}

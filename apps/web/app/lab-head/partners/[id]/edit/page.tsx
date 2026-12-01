import { EditResourcePage } from "@/components/admin/EditResourcePage";

export default function LabHeadPartnersEditPage({ params }: { params: { id: string } }) {
  return <EditResourcePage resourceKey="partners" role="lab_head" itemId={params.id} />;
}

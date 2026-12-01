import { EditResourcePage } from "@/components/admin/EditResourcePage";

export default function LabHeadProjectsEditPage({ params }: { params: { id: string } }) {
  return <EditResourcePage resourceKey="projects" role="lab_head" itemId={params.id} />;
}

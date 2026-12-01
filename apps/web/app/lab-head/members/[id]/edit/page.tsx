import { EditMemberPage } from "@/components/admin/EditMemberPage";

export default function LabHeadEditMemberPage({ params }: { params: { id: string } }) {
  return <EditMemberPage memberId={params.id} />;
}

import { DirectoryDetail } from "@/features/directory/DirectoryDetail";
export default async function Page({
  params,
}: {
  params: Promise<{ technicianId: string }>;
}) {
  const { technicianId } = await params;
  return <DirectoryDetail kind="technicians" id={technicianId} />;
}

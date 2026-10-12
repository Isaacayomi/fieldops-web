import { DirectoryDetail } from "@/features/directory/DirectoryDetail";
export default async function Page({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  return <DirectoryDetail kind="customers" id={customerId} />;
}

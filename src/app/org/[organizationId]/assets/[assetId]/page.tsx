import { DirectoryDetail } from "@/features/directory/DirectoryDetail";
export default async function Page({
  params,
}: {
  params: Promise<{ assetId: string }>;
}) {
  const { assetId } = await params;
  return <DirectoryDetail kind="assets" id={assetId} />;
}

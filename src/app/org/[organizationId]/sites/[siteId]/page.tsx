import { DirectoryDetail } from "@/features/directory/DirectoryDetail";
export default async function Page({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  return <DirectoryDetail kind="sites" id={siteId} />;
}

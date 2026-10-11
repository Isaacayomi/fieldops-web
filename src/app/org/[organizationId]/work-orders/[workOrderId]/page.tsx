import { WorkDetail } from "@/features/work-orders/WorkDetail";
export default async function Page({
  params,
}: {
  params: Promise<{ workOrderId: string }>;
}) {
  const { workOrderId } = await params;
  return <WorkDetail id={workOrderId} />;
}

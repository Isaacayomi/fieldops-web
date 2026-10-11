import { Suspense } from "react";
import { CreateWorkOrder } from "@/features/work-orders/CreateWorkOrder";
export default function Page() {
  return (
    <Suspense fallback={<p>Loading view…</p>}>
      <CreateWorkOrder />
    </Suspense>
  );
}

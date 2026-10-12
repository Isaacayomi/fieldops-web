import { Suspense } from "react";
import { Settings } from "@/features/settings/Settings";
export default function Page() {
  return (
    <Suspense fallback={<p>Loading view…</p>}>
      <Settings />
    </Suspense>
  );
}

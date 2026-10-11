import { WorkspaceProvider } from "@/features/session/WorkspaceProvider";
import { WorkspaceShell } from "@/shared/layouts/WorkspaceShell";
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  return (
    <WorkspaceProvider key={organizationId} organizationId={organizationId}>
      <WorkspaceShell>{children}</WorkspaceShell>
    </WorkspaceProvider>
  );
}

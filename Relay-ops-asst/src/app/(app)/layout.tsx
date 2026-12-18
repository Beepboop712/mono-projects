import { AppShell } from "@/components/shell/app-shell";
import { getNotifications, getSearchIndex, getWorkspace } from "@/lib/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [workspace, searchIndex, notifications] = await Promise.all([getWorkspace(), getSearchIndex(), getNotifications()]);
  return (
    <AppShell workspaceName={workspace.name} searchIndex={searchIndex} notifications={notifications}>
      {children}
    </AppShell>
  );
}

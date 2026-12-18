import { PageContainer, PageHeader } from "@/components/relay/page-header";
import { WorkList } from "@/components/work/work-list";
import { LiveRefresh } from "@/components/relay/live-refresh";
import { getMonitors, getSpaces, getTasks, getUsers } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Work" };

export default async function WorkPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [tasks, spaces, monitors, users, params] = await Promise.all([getTasks(), getSpaces(), getMonitors(), getUsers(), searchParams]);
  return (
    <PageContainer wide>
      <LiveRefresh active={tasks.some((t) => t.status === "active")} />
      <PageHeader title="Work" description="Everything Relay is doing, has done, or is waiting on. Approval gates are explicit." className="mb-4" />
      <WorkList
        tasks={tasks}
        spaces={spaces.map((s) => ({ id: s.id, name: s.name }))}
        monitors={monitors}
        users={users.filter((u) => u.role !== "relay").map((u) => ({ id: u.id, name: u.name }))}
        initialTab={params.tab}
      />
    </PageContainer>
  );
}

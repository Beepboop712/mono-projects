import { PageContainer, PageHeader } from "@/components/relay/page-header";
import { ActivityTable } from "@/components/activity/activity-table";
import { getActivity, getTasks } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity" };

export default async function ActivityPage() {
  const [events, tasks] = await Promise.all([getActivity(400), getTasks()]);
  return (
    <PageContainer wide>
      <PageHeader title="Activity" description="Auditable log of every read, draft, proposed write, approval, and completed action. Nothing Relay does is hidden from this view." className="mb-4" />
      <ActivityTable events={events} tasks={tasks.map((t) => ({ id: t.id, title: t.title }))} />
    </PageContainer>
  );
}

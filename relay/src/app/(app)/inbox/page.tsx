import { Conversation } from "@/components/inbox/conversation";
import { getIntegrations, getMessages, getPages, getTasks } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inbox" };

export default async function InboxPage() {
  const [messages, tasks, pages, connectors] = await Promise.all([getMessages(), getTasks(), getPages(), getIntegrations()]);
  return (
    <Conversation
      initialMessages={messages}
      taskIndex={tasks.map((t) => ({ id: t.id, title: t.title, status: t.status }))}
      pageIndex={pages.map((p) => ({ id: p.id, title: p.title, type: p.type, status: p.status }))}
      connectors={connectors}
    />
  );
}

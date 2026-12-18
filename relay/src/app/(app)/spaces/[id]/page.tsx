import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Brain, CalendarClock, FileText, ListChecks } from "lucide-react";
import { PageContainer, SectionLabel } from "@/components/relay/page-header";
import { SpaceIcon } from "@/components/spaces/space-icon";
import { CreateMonitorDialog } from "@/components/spaces/create-monitor-dialog";
import { MonitorCard } from "@/components/spaces/monitor-card";
import { AskRelay } from "@/components/spaces/ask-relay";
import { ToolIcon } from "@/components/relay/tool-icon";
import { StatusPill } from "@/components/relay/status-pill";
import { UserAvatar } from "@/components/relay/avatars";
import { EmptyState } from "@/components/relay/empty-state";
import { getMemories, getMonitors, getPagesForSpace, getSpace, getSpaceActivity, getTasksForSpace } from "@/lib/queries";
import { PAGE_TYPE_LABEL } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const space = await getSpace(id);
  return { title: space?.name ?? "Space" };
}

export default async function SpaceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const space = await getSpace(id);
  if (!space) notFound();
  const [monitors, pages, tasks, memories, activity] = await Promise.all([getMonitors(id), getPagesForSpace(id), getTasksForSpace(id), getMemories(id), getSpaceActivity(id)]);

  return (
    <PageContainer wide>
      <div className="mb-4 flex items-center gap-2 text-meta">
        <Link href="/spaces" className="inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Spaces
        </Link>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <SpaceIcon icon={space.icon} className="size-11" />
          <div>
            <h1 className="page-title">{space.name}</h1>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">{space.description}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AskRelay spaceId={space.id} spaceName={space.name} />
          <CreateMonitorDialog spaceId={space.id} spaceName={space.name} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          <section>
            <SectionLabel>Monitors</SectionLabel>
            {monitors.length === 0 ? (
              <EmptyState icon={CalendarClock} title="No monitors in this Space" description="Create one to check a source on a schedule. Relay files a Page and a notice on every match." />
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {monitors.map((m) => (
                  <li key={m.id}>
                    <MonitorCard monitor={m} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <SectionLabel
              action={
                <Link href="/pages" className="text-xs font-medium text-primary hover:underline">
                  All Pages
                </Link>
              }
            >
              Pages
            </SectionLabel>
            {pages.length === 0 ? (
              <EmptyState icon={FileText} title="No Pages yet" description="Ask Relay about this Space to generate the first one." />
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {pages.map((p) => (
                  <li key={p.id}>
                    <Link href={`/pages/${p.id}`} className="card-surface flex h-full flex-col p-3.5 hover:border-primary/40">
                      <div className="mb-1.5 flex items-center justify-between">
                        <StatusPill kind="custom" value={PAGE_TYPE_LABEL[p.type]} tone="neutral" />
                        <StatusPill kind="page" value={p.status} />
                      </div>
                      <p className="text-sm font-medium">{p.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.summary}</p>
                      <p className="mt-2 text-meta">updated {timeAgo(p.updatedAt)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <SectionLabel>Work in this Space</SectionLabel>
            {tasks.length === 0 ? (
              <EmptyState icon={ListChecks} title="No work yet" />
            ) : (
              <ul className="card-surface divide-y">
                {tasks.slice(0, 10).map((t) => (
                  <li key={t.id}>
                    <Link href={`/work/${t.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                      <StatusPill kind="task" value={t.status} />
                      <span className="min-w-0 flex-1 truncate text-sm">{t.title}</span>
                      <span className="flex -space-x-1">
                        {t.sources.map((s) => (
                          <ToolIcon key={s} tool={s} className="size-4 rounded-sm text-[8px] ring-1 ring-card" />
                        ))}
                      </span>
                      <span className="text-meta">{timeAgo(t.updatedAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <div className="card-surface p-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Activity</p>
            {activity.length === 0 ? (
              <p className="text-meta">No activity yet.</p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {activity.map((e) => (
                  <li key={e.id} className="flex items-start gap-2 text-xs">
                    <UserAvatar name={e.actorName} className="mt-0.5 size-5 text-[9px]" />
                    <span className="min-w-0 flex-1 leading-snug">
                      <span className="font-medium">{e.actorName}</span> <span className="text-muted-foreground">{e.action}</span>
                      <span className="block truncate text-muted-foreground">{e.result}</span>
                    </span>
                    <span className="shrink-0 text-muted-foreground">{timeAgo(e.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card-surface p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Brain className="size-3.5" /> Memory
            </p>
            {memories.length === 0 ? (
              <p className="text-meta">Relay saves durable facts here as it works.</p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {memories.map((m) => (
                  <li key={m.id} className="text-xs leading-relaxed">
                    <p>{m.content}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                      <span className="truncate">{m.sourceLabel}</span>
                      <span className="ml-auto tabular-nums">{m.confidence}%</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </PageContainer>
  );
}

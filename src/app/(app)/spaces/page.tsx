import Link from "next/link";
import { ArrowRight, CalendarClock, FileText, ListChecks } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/relay/page-header";
import { SpaceIcon } from "@/components/spaces/space-icon";
import { CreateSpaceDialog } from "@/components/spaces/create-space-dialog";
import { StatusPill } from "@/components/relay/status-pill";
import { getMonitors, getPages, getSpaces, getTasks } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Spaces" };

export default async function SpacesPage() {
  const [spaces, monitors, pages, tasks] = await Promise.all([getSpaces(), getMonitors(), getPages(), getTasks()]);
  return (
    <PageContainer wide>
      <PageHeader title="Spaces" description="Operational areas that keep their own Pages, monitors, work, and memory." actions={<CreateSpaceDialog />} className="mb-4" />
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {spaces.map((s) => {
          const spaceMonitors = monitors.filter((m) => m.spaceId === s.id);
          const spacePages = pages.filter((p) => p.spaceId === s.id);
          const spaceTasks = tasks.filter((t) => t.spaceId === s.id);
          return (
            <li key={s.id} className="card-surface flex flex-col p-4">
              <div className="flex items-start gap-3">
                <SpaceIcon icon={s.icon} />
                <div className="min-w-0 flex-1">
                  <Link href={`/spaces/${s.id}`} className="block text-base font-semibold hover:underline">
                    {s.name}
                  </Link>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{s.description}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Stat icon={ListChecks} label="Work" value={spaceTasks.length} />
                <Stat icon={FileText} label="Pages" value={spacePages.length} />
                <Stat icon={CalendarClock} label="Monitors" value={spaceMonitors.filter((m) => m.status === "active").length} />
              </div>
              <div className="mt-3 border-t pt-3">
                <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Recent Pages</p>
                {spacePages.length === 0 ? (
                  <p className="text-meta">No Pages yet.</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {spacePages.slice(0, 3).map((p) => (
                      <li key={p.id}>
                        <Link href={`/pages/${p.id}`} className="flex items-center gap-1.5 text-xs hover:underline">
                          <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                          <span className="truncate">{p.title}</span>
                          <StatusPill kind="page" value={p.status} className="ml-auto" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Link href={`/spaces/${s.id}`} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                Open Space <ArrowRight className="size-3" />
              </Link>
            </li>
          );
        })}
      </ul>
    </PageContainer>
  );
}

function Stat({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-background px-2.5 py-2">
      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <Icon className="size-3" /> {label}
      </p>
      <p className="text-base font-semibold tabular-nums">{value}</p>
    </div>
  );
}

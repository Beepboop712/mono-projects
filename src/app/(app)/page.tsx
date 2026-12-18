import Link from "next/link";
import { ArrowRight, CalendarClock, FileText, ListChecks, Plug, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, SectionLabel } from "@/components/relay/page-header";
import { TaskComposer } from "@/components/relay/task-composer";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon, toolLabel } from "@/components/relay/tool-icon";
import { EmptyState } from "@/components/relay/empty-state";
import { LiveRefresh } from "@/components/relay/live-refresh";
import { getHomeData, getWorkspace } from "@/lib/queries";
import { AUTH_HINT } from "@/lib/engine/live";
import { checkCliHealth } from "@/lib/engine/health";
import { DEMO_USER, PAGE_TYPE_LABEL } from "@/lib/constants";
import { cn, timeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ compose?: string }> }) {
  const [{ tasks, awaiting, approvals, active, recentPages, monitors, spaces, connectors, rules }, workspace, params, health] = await Promise.all([getHomeData(), getWorkspace(), searchParams, checkCliHealth()]);
  // Live CLI check first; fall back to the most recent failed task if the check itself was inconclusive.
  const latestFinished = tasks.find((t) => t.status === "completed" || t.status === "failed");
  const authProblem = !health.ok ? health.problem : latestFinished?.status === "failed" && latestFinished.error === AUTH_HINT ? AUTH_HINT : null;
  const retryTask = latestFinished?.status === "failed" ? latestFinished : null;
  const spaceName = (id: string | null) => spaces.find((s) => s.id === id)?.name;
  const connected = connectors.filter((c) => c.status === "connected");
  const needsAuth = connectors.filter((c) => c.status === "needs_auth");
  const firstName = DEMO_USER.name.split(" ")[0];

  return (
    <PageContainer>
      <LiveRefresh active={active.length > 0} />
      <div className="mb-5">
        <h1 className="page-title">
          {greeting()}, {firstName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {awaiting.length > 0 ? `${awaiting.length} ${awaiting.length === 1 ? "action needs" : "actions need"} your approval. ` : "Nothing is waiting on you. "}
          {active.length > 0 ? `Relay is working on ${active.length} ${active.length === 1 ? "task" : "tasks"}.` : "Assign something below."}
        </p>
      </div>

      {authProblem && (
        <div className="mb-4 flex items-start gap-3 rounded-[10px] border border-danger/40 bg-danger/8 px-4 py-3 text-sm">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-danger" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Relay can&apos;t reach Claude</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {authProblem}
              {retryTask && (
                <>
                  {" "}
                  Then retry the last task from{" "}
                  <Link href={`/work/${retryTask.id}`} className="text-primary hover:underline">
                    its work item
                  </Link>
                  .
                </>
              )}
            </p>
          </div>
        </div>
      )}
      <TaskComposer source="home" autoFocus={params.compose === "1"} className="mb-6" />

      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <Link href="/integrations" className={cn("card-surface group flex flex-col p-3.5 transition-colors hover:border-primary/40", connectors.length === 0 && "border-warning/50")}>
          <span className={cn("mb-2.5 flex size-8 items-center justify-center rounded-lg", connected.length > 0 ? "bg-success/12 text-success" : "bg-warning/12 text-warning")}>
            <Plug className="size-4" />
          </span>
          <p className="text-sm font-semibold">
            {connectors.length === 0 ? "No connectors discovered yet" : `${connected.length} of ${connectors.length} connectors ready`}
          </p>
          <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">
            {connectors.length === 0
              ? "Sync to discover the tools on your Claude account, then sign in to each one."
              : needsAuth.length > 0
                ? `${needsAuth.length} ${needsAuth.length === 1 ? "needs" : "need"} sign-in: ${needsAuth.map((c) => c.displayName).join(", ")}.`
                : "Relay can read from and, within policy, write to these tools."}
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
            Open Integrations <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <Link href="/settings" className="card-surface group flex flex-col p-3.5 transition-colors hover:border-primary/40">
          <span className="mb-2.5 flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ShieldCheck className="size-4" />
          </span>
          <p className="text-sm font-semibold">{workspace.settings.approvalPolicy === "tiered" ? "Tiered approval policy" : "All writes need approval"}</p>
          <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">
            {workspace.settings.approvalPolicy === "tiered" ? "Reads and reversible writes run on their own. Irreversible actions stop for you." : "Every write stops for you."} {rules.length} {rules.length === 1 ? "rule" : "rules"} active.
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
            Review policy <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <Link href="/inbox" className="card-surface group flex flex-col p-3.5 transition-colors hover:border-primary/40">
          <span className="mb-2.5 flex size-8 items-center justify-center rounded-lg bg-secondary text-foreground">
            <ListChecks className="size-4" />
          </span>
          <p className="text-sm font-semibold">Talk to Relay</p>
          <p className="mt-1 flex-1 text-xs leading-relaxed text-muted-foreground">Chat-style assignment with progress, results, and approvals inline.</p>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
            Open conversation <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="flex flex-col gap-6">
          <section>
            <SectionLabel
              action={
                <Link href="/work?tab=awaiting_approval" className="text-xs font-medium text-primary hover:underline">
                  View all
                </Link>
              }
            >
              Pending approvals
            </SectionLabel>
            {awaiting.length === 0 ? (
              <EmptyState icon={ShieldAlert} title="No approvals waiting" description="When Relay proposes an irreversible or gated write, it appears here for sign-off." />
            ) : (
              <ul className="flex flex-col gap-2">
                {awaiting.map((t) => {
                  const list = approvals.filter((x) => x.taskId === t.id);
                  const a = list[0];
                  return (
                    <li key={t.id} className="card-surface flex items-start gap-3 border-l-[3px] border-l-warning p-3">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-warning/12 text-warning">
                        <ShieldAlert className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link href={`/work/${t.id}`} className="block truncate text-sm font-medium hover:underline">
                          {t.title}
                        </Link>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {a?.proposedAction ?? "Awaiting your review"}
                          {list.length > 1 ? ` and ${list.length - 1} more` : ""}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-meta">
                          {a && (
                            <span className="inline-flex items-center gap-1">
                              <ToolIcon tool={a.tool} className="size-3.5 rounded-sm text-[8px]" /> {toolLabel(a.tool)}
                            </span>
                          )}
                          <StatusPill kind="risk" value={t.riskLevel} />
                          <span>{timeAgo(t.updatedAt)}</span>
                        </div>
                      </div>
                      <Button asChild size="sm">
                        <Link href={`/work/${t.id}`}>Review</Link>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <SectionLabel
              action={
                <Link href="/work" className="text-xs font-medium text-primary hover:underline">
                  All work
                </Link>
              }
            >
              Active work
            </SectionLabel>
            {active.length === 0 ? (
              <EmptyState icon={ListChecks} title="Relay is idle" description="Assign work from the composer above or in the Inbox conversation." />
            ) : (
              <ul className="card-surface divide-y">
                {active.map((t) => (
                  <li key={t.id}>
                    <Link href={`/work/${t.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                      <StatusPill kind="task" value={t.status} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{t.title}</span>
                        <span className="block truncate text-meta">{t.narration ? t.narration.slice(0, 100) : `${spaceName(t.spaceId) ?? "No Space"} · started ${timeAgo(t.createdAt)}`}</span>
                      </span>
                      <span className="flex -space-x-1">
                        {t.sources.map((s) => (
                          <ToolIcon key={s} tool={s} className="size-4 rounded-sm text-[8px] ring-1 ring-card" />
                        ))}
                      </span>
                      <ArrowRight className="size-4 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section>
            <SectionLabel
              action={
                <Link href="/work?tab=scheduled" className="text-xs font-medium text-primary hover:underline">
                  Scheduled
                </Link>
              }
            >
              Monitors
            </SectionLabel>
            {monitors.length === 0 ? (
              <EmptyState icon={CalendarClock} title="No monitors yet" description="Create one from a Space to check a source on a schedule." />
            ) : (
              <ul className="card-surface divide-y">
                {monitors.map((m) => (
                  <li key={m.id} className="px-3 py-2.5">
                    <Link href={`/spaces/${m.spaceId}`} className="flex items-start gap-2.5 hover:underline">
                      <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{m.name}</span>
                        <span className="block text-meta">
                          {m.schedule} → {m.destination}
                          {m.standingApproval ? " · standing approval" : ""}
                        </span>
                      </span>
                      <StatusPill kind="monitor" value={m.status} />
                    </Link>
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
              Recent outputs
            </SectionLabel>
            {recentPages.length === 0 ? (
              <EmptyState icon={FileText} title="No Pages yet" description="Relay files briefs, trackers, and summaries here as it works." />
            ) : (
              <ul className="card-surface divide-y">
                {recentPages.slice(0, 5).map((p) => (
                  <li key={p.id}>
                    <Link href={`/pages/${p.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.title}</span>
                        <span className="block text-meta">
                          {PAGE_TYPE_LABEL[p.type]} · {spaceName(p.spaceId) ?? "Unfiled"} · {timeAgo(p.updatedAt)}
                        </span>
                      </span>
                      <StatusPill kind="page" value={p.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PageContainer>
  );
}

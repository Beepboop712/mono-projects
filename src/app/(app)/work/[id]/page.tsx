import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Brain, LayoutGrid } from "lucide-react";
import { PageContainer } from "@/components/relay/page-header";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon, toolLabel } from "@/components/relay/tool-icon";
import { UserAvatar } from "@/components/relay/avatars";
import { TaskRunner } from "@/components/work/task-runner";
import { getTaskDetail, getUsers } from "@/lib/queries";
import { checkCliHealth } from "@/lib/engine/health";
import { DEMO_USER } from "@/lib/constants";
import { fullDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getTaskDetail(id);
  return { title: detail?.task.title ?? "Work item" };
}

export default async function WorkDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, users, health] = await Promise.all([getTaskDetail(id), getUsers(), checkCliHealth()]);
  if (!detail) notFound();
  const { task, steps, approvals, approvalHistory, pages, activity, toolCalls, space, memories, running } = detail;
  const creator = users.find((u) => u.id === task.createdBy)?.name ?? DEMO_USER.name;

  return (
    <PageContainer wide>
      <div className="mb-4 flex items-center gap-2 text-meta">
        <Link href="/work" className="inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Work
        </Link>
        {space && (
          <>
            <span>/</span>
            <Link href={`/spaces/${space.id}`} className="hover:text-foreground">
              {space.name}
            </Link>
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <div className="mb-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <StatusPill kind="task" value={running ? "active" : task.status} />
              <StatusPill kind="risk" value={task.riskLevel} />
              <span className="text-meta">
                Assigned by {creator} · {fullDate(task.createdAt)}
                {task.source === "monitor" ? " · scheduled monitor" : ""}
              </span>
            </div>
            <h1 className="page-title">{task.title}</h1>
          </div>

          <div className="card-surface mb-4 p-4">
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Request</p>
            <div className="flex items-start gap-2.5">
              <UserAvatar name={creator} className="size-7" />
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{task.request}</p>
            </div>
          </div>

          <TaskRunner task={task} steps={steps} approvals={approvals} approvalHistory={approvalHistory} pages={pages} activity={activity} toolCalls={toolCalls} running={running} executionBlocked={health.ok ? null : health.problem} />
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-16 lg:self-start">
          <div className="card-surface p-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Run</p>
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-meta">Cost so far</dt>
              <dd className="text-right tabular-nums">${task.costUsd.toFixed(2)}</dd>
              <dt className="text-meta">Tool calls</dt>
              <dd className="text-right tabular-nums">{toolCalls.length}</dd>
              <dt className="text-meta">Gated</dt>
              <dd className="text-right tabular-nums">{toolCalls.filter((c) => c.decision !== "allowed").length}</dd>
            </dl>
            {task.riskNotes.length > 0 && (
              <>
                <p className="mt-3 mb-1.5 text-xs font-medium text-muted-foreground">Notes</p>
                <ul className="flex flex-col gap-1.5">
                  {task.riskNotes.map((n, i) => (
                    <li key={i} className="flex gap-2 text-xs leading-relaxed">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-warning" />
                      {n}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="card-surface p-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Sources touched</p>
            {task.sources.length === 0 ? (
              <p className="text-meta">None yet.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {task.sources.map((s) => (
                  <li key={s} className="flex items-center gap-2 text-sm">
                    <ToolIcon tool={s} className="size-5" />
                    <span>{toolLabel(s)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {space && (
            <Link href={`/spaces/${space.id}`} className="card-surface flex items-center gap-3 p-3 hover:border-primary/40">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <LayoutGrid className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-meta">Space</span>
                <span className="block truncate text-sm font-medium">{space.name}</span>
              </span>
            </Link>
          )}

          <div className="card-surface p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Brain className="size-3.5" /> Memory in context
            </p>
            {memories.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nothing retained yet.</p>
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

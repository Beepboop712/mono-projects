"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Loader2, RotateCcw, Square, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ExecutionTimeline } from "@/components/relay/execution-timeline";
import { ApprovalCard } from "@/components/relay/approval-card";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon, toolLabel } from "@/components/relay/tool-icon";
import { UserAvatar } from "@/components/relay/avatars";
import { MessageBody } from "@/components/relay/message-body";
import { cancelTask, rerunTask } from "@/lib/actions";
import type { ActivityEvent, Approval, Page, Task, TaskStep, ToolCall } from "@/lib/db/schema";
import { PAGE_TYPE_LABEL } from "@/lib/constants";
import { fullDate, timeAgo } from "@/lib/utils";

type Props = {
  task: Task;
  steps: TaskStep[];
  approvals: Approval[];
  approvalHistory: Approval[];
  pages: Page[];
  activity: ActivityEvent[];
  toolCalls: ToolCall[];
  running: boolean;
  /** Reason approvals cannot be executed right now (e.g. CLI signed out), or null. */
  executionBlocked?: string | null;
};

const DECISION_TONE: Record<ToolCall["decision"], "good" | "warn" | "bad" | "muted" | "info"> = {
  allowed: "good",
  approval_required: "warn",
  denied: "bad",
  executed: "good",
  rejected: "muted",
};

export function TaskRunner({ task, steps, approvals, approvalHistory, pages, activity, toolCalls, running, executionBlocked = null }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [hidden, setHidden] = useState<string[]>([]);
  const live = task.status === "active" || running;

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(id);
  }, [live, router]);

  const cancel = () =>
    startTransition(async () => {
      await cancelTask(task.id);
      toast("Stopping Relay", { description: "The agent was interrupted." });
      router.refresh();
    });

  const rerun = () =>
    startTransition(async () => {
      const res = await rerunTask(task.id);
      if (!res.ok) toast.error(res.reason);
      else toast.success("Relay is running the task again");
      router.refresh();
    });

  const visibleApprovals = approvals.filter((a) => !hidden.includes(a.id));
  const completed = steps.filter((s) => s.status === "completed").length;

  return (
    <div className="flex flex-col gap-4">
      {visibleApprovals.map((a) => (
        <ApprovalCard key={a.id} approval={a} riskLevel={task.riskLevel} sources={task.sources} executionBlocked={executionBlocked} onResolved={() => setHidden((h) => [...h, a.id])} />
      ))}

      {live && (
        <div className="flex items-center gap-3 rounded-[10px] border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <Loader2 className="size-4 animate-spin text-primary" />
          <span className="flex-1">
            <span className="font-medium">Relay is working.</span> {task.narration ? <span className="text-muted-foreground">{task.narration.slice(0, 160)}</span> : <span className="text-muted-foreground">Planning and reading connected sources…</span>}
          </span>
          <Button size="sm" variant="outline" onClick={cancel} disabled={pending}>
            <Square /> Stop
          </Button>
        </div>
      )}

      {task.status === "completed" && !live && (
        <div className="flex items-center gap-2 rounded-[10px] border border-success/30 bg-success/8 px-4 py-3 text-sm">
          <CheckCircle2 className="size-4 text-success" />
          <span className="flex-1">
            <span className="font-medium">Completed.</span> {pages.length > 0 ? `${pages.length} ${pages.length === 1 ? "Page" : "Pages"} generated.` : "All steps finished and logged in Activity."}
            {task.costUsd > 0 && <span className="text-muted-foreground"> Cost ${task.costUsd.toFixed(2)}.</span>}
          </span>
          {pages[0] && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/pages/${pages[0].id}`}>Open {PAGE_TYPE_LABEL[pages[0].type].toLowerCase()}</Link>
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={rerun} disabled={pending}>
            <RotateCcw /> Run again
          </Button>
        </div>
      )}

      {task.status === "failed" && !live && (
        <div className="flex items-center gap-2 rounded-[10px] border border-danger/30 bg-danger/8 px-4 py-3 text-sm">
          <XCircle className="size-4 text-danger" />
          <span className="flex-1">
            <span className="font-medium">Stopped.</span> {task.error ?? "The run did not finish."}
          </span>
          <Button size="sm" variant="outline" onClick={rerun} disabled={pending}>
            <RotateCcw /> Retry
          </Button>
        </div>
      )}

      {task.narration && !live && (
        <section className="card-surface p-4">
          <div className="mb-2 flex items-center gap-2">
            <UserAvatar name="Relay" className="size-6" />
            <h2 className="text-sm font-semibold">Relay&apos;s summary</h2>
          </div>
          <MessageBody text={task.narration} />
        </section>
      )}

      <section className="card-surface p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Execution timeline</h2>
            <p className="text-meta">
              {completed} of {steps.length} steps complete
              {steps.some((s) => s.requiresApproval) && " · includes approval gates"}
            </p>
          </div>
        </div>
        {steps.length === 0 ? <p className="text-meta">{live ? "Waiting for the first tool call…" : "No tool calls were needed."}</p> : <ExecutionTimeline steps={steps} />}
      </section>

      {pages.length > 0 && (
        <section className="card-surface p-4">
          <h2 className="mb-2 text-sm font-semibold">Generated Pages</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {pages.map((p) => (
              <li key={p.id}>
                <Link href={`/pages/${p.id}`} className="flex items-start gap-2.5 rounded-lg border p-3 hover:border-primary/40">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <FileText className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.title}</span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{p.summary}</span>
                    <span className="mt-1.5 flex items-center gap-2 text-meta">
                      {PAGE_TYPE_LABEL[p.type]} <StatusPill kind="page" value={p.status} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {toolCalls.length > 0 && (
        <section className="card-surface p-4">
          <h2 className="mb-2 text-sm font-semibold">Tool call audit</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="pb-1.5 font-medium">Tool</th>
                  <th className="pb-1.5 font-medium">Kind</th>
                  <th className="pb-1.5 font-medium">Destination</th>
                  <th className="pb-1.5 font-medium">Decision</th>
                  <th className="pb-1.5 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody>
                {toolCalls.map((c) => (
                  <tr key={c.id} className="border-t">
                    <td className="py-1.5 pr-3">
                      <span className="inline-flex items-center gap-1.5">
                        <ToolIcon tool={c.server} className="size-4 rounded-sm text-[8px]" />
                        <span className="font-mono">{c.action}</span>
                      </span>
                    </td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{c.kind === "write" ? (c.reversible ? "reversible write" : "irreversible write") : c.kind}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{c.destination ?? "—"}</td>
                    <td className="py-1.5 pr-3">
                      <StatusPill kind="custom" value={c.decision.replace("_", " ")} tone={DECISION_TONE[c.decision]} />
                    </td>
                    <td className="max-w-[320px] truncate py-1.5 text-muted-foreground" title={c.reason}>
                      {c.reason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {approvalHistory.filter((a) => a.status !== "pending").length > 0 && (
        <section className="card-surface p-4">
          <h2 className="mb-2 text-sm font-semibold">Approval history</h2>
          <ul className="flex flex-col gap-2">
            {approvalHistory
              .filter((a) => a.status !== "pending")
              .map((a) => (
                <li key={a.id} className="flex items-start gap-2 text-xs">
                  <StatusPill kind="approval" value={a.status} />
                  <span className="min-w-0 flex-1">
                    <span className="block">{a.proposedAction}</span>
                    {a.reviewNote && <span className="block text-muted-foreground">“{a.reviewNote}”</span>}
                    {a.executionResult && <span className="block text-muted-foreground">Result: {a.executionResult}</span>}
                  </span>
                  <span className="text-muted-foreground">{a.reviewedAt ? fullDate(a.reviewedAt) : ""}</span>
                </li>
              ))}
          </ul>
        </section>
      )}

      <section className="card-surface p-4">
        <h2 className="mb-2 text-sm font-semibold">Activity for this task</h2>
        {activity.length === 0 ? (
          <p className="text-meta">Nothing logged yet.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {activity.map((e) => (
              <li key={e.id} className="flex items-center gap-2.5 py-1.5 text-xs">
                <UserAvatar name={e.actorName} className="size-5 text-[9px]" />
                <span className="font-medium">{e.actorName}</span>
                <span className="truncate text-muted-foreground">{e.action}</span>
                {e.tool && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-muted-foreground">
                    <ToolIcon tool={e.tool} className="size-3.5 rounded-sm text-[7px]" /> {toolLabel(e.tool)}
                  </span>
                )}
                <span className="ml-auto max-w-[40%] truncate text-muted-foreground">{e.result}</span>
                <span className="shrink-0 text-muted-foreground">{timeAgo(e.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

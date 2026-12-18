"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2, Pause, Play, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { StatusPill } from "@/components/relay/status-pill";
import { runMonitor, setMonitorStandingApproval, setMonitorStatus } from "@/lib/actions";
import type { Monitor } from "@/lib/db/schema";
import { timeAgo } from "@/lib/utils";

export function MonitorCard({ monitor }: { monitor: Monitor }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const run = () =>
    startTransition(async () => {
      const res = await runMonitor(monitor.id);
      toast.success("Monitor running", { description: "Relay is checking the source now.", action: { label: "Watch", onClick: () => router.push(`/work/${res.taskId}`) } });
      router.refresh();
    });

  const toggle = () =>
    startTransition(async () => {
      await setMonitorStatus(monitor.id, monitor.status === "active" ? "paused" : "active");
      router.refresh();
    });

  const standing = (v: boolean) =>
    startTransition(async () => {
      await setMonitorStandingApproval(monitor.id, v);
      toast.success(v ? "Standing approval granted" : "Standing approval revoked");
      router.refresh();
    });

  return (
    <div className="card-surface flex h-full flex-col p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-meta">
          <CalendarClock className="size-3.5" /> {monitor.schedule}
        </span>
        <StatusPill kind="monitor" value={monitor.status} />
      </div>
      <p className="text-sm font-medium">{monitor.name}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{monitor.source}</span> where {monitor.condition}
      </p>
      <p className="mt-2 text-meta">
        Posts to {monitor.destination} · last run{" "}
        {monitor.lastRunAt ? (
          monitor.lastRunTaskId ? (
            <Link href={`/work/${monitor.lastRunTaskId}`} className="text-primary hover:underline">
              {timeAgo(monitor.lastRunAt)}
            </Link>
          ) : (
            timeAgo(monitor.lastRunAt)
          )
        ) : (
          "never"
        )}
      </p>
      {monitor.status !== "pending_approval" && (
        <label className="mt-3 flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs">
          <span className="flex items-center gap-1.5">
            {monitor.standingApproval ? <ShieldCheck className="size-3.5 text-success" /> : <ShieldAlert className="size-3.5 text-warning" />}
            {monitor.standingApproval ? `May post to ${monitor.destination} without asking` : "Each run's notice waits for approval"}
          </span>
          <Switch checked={monitor.standingApproval} onCheckedChange={standing} disabled={pending} aria-label="Standing approval" />
        </label>
      )}
      <div className="mt-3 flex items-center gap-2 border-t pt-3">
        {monitor.status === "pending_approval" ? (
          <Button asChild size="sm" variant="outline" className="w-full">
            <Link href={monitor.taskId ? `/work/${monitor.taskId}` : "/work?tab=awaiting_approval"}>
              <ShieldAlert className="text-warning" /> Review approval
            </Link>
          </Button>
        ) : (
          <>
            <Button size="sm" onClick={run} disabled={pending || monitor.status !== "active"}>
              {pending ? <Loader2 className="animate-spin" /> : <Play />} Run now
            </Button>
            <Button size="sm" variant="ghost" onClick={toggle} disabled={pending}>
              {monitor.status === "active" ? <Pause /> : <Play />} {monitor.status === "active" ? "Pause" : "Resume"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

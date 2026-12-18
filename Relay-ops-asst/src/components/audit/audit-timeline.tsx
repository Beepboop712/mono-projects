"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Eye, EyeOff, ScrollText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon, toolLabel } from "@/components/relay/tool-icon";
import { EmptyState } from "@/components/relay/empty-state";
import { AUDIT_PATH_LABEL, auditToCsv, type AuditEntry, type AuditPath, type AuditSummary } from "@/lib/audit";
import { LOW_CONFIDENCE_THRESHOLD } from "@/lib/db/schema";
import { chatTime, dayLabel } from "@/lib/utils";
import { cn } from "@/lib/utils";

const WINDOWS = [
  { value: "1", label: "Today and yesterday" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "all", label: "All time" },
];

const PATH_TONE: Record<AuditPath, "good" | "warn" | "bad" | "muted" | "info" | "neutral"> = {
  read: "muted",
  rule: "info",
  tier: "good",
  standing: "good",
  irreversible: "warn",
  unknown: "warn",
  all_writes: "warn",
  confidence: "bad",
  internal: "muted",
  policy_change: "info",
  owner: "neutral",
};

export function AuditTimeline({ entries, summary, days }: { entries: AuditEntry[]; summary: AuditSummary; days: number | null }) {
  const [showReads, setShowReads] = useState(false);
  const [path, setPath] = useState<AuditPath | "all">("all");
  const router = useRouter();
  const params = useSearchParams();

  const setWindow = (v: string) => {
    const next = new URLSearchParams(params.toString());
    if (v === "all") next.set("days", "all");
    else next.set("days", v);
    router.push(`/audit?${next.toString()}`);
  };

  const filtered = useMemo(() => entries.filter((e) => (showReads || e.type !== "read") && (path === "all" || e.path === path)), [entries, showReads, path]);

  const byDay = useMemo(() => {
    const groups = new Map<string, { label: string; items: AuditEntry[]; reads: number; readTools: Set<string> }>();
    for (const e of entries) {
      const key = new Date(e.at).toDateString();
      if (!groups.has(key)) groups.set(key, { label: dayLabel(e.at), items: [], reads: 0, readTools: new Set() });
      const g = groups.get(key)!;
      if (e.type === "read") {
        g.reads++;
        if (e.tool) g.readTools.add(e.tool);
      }
      if ((showReads || e.type !== "read") && (path === "all" || e.path === path)) g.items.push(e);
    }
    return Array.from(groups.values()).filter((g) => g.items.length > 0 || (!showReads && g.reads > 0 && path === "all"));
  }, [entries, showReads, path]);

  const download = () => {
    const blob = new Blob([auditToCsv(filtered)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relay-audit-${days ? `${days}d` : "all"}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Writes that ran on their own" value={summary.writesRan} tone="good" />
        <Stat label="Writes that asked you" value={summary.writesAsked} tone="warn" />
        <Stat label="You approved" value={summary.approved} tone="good" />
        <Stat label="You rejected" value={summary.rejected} />
        <Stat label="Blocked by policy" value={summary.blocked} tone={summary.blocked ? "bad" : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={days ? String(days) : "all"} onValueChange={setWindow}>
              <SelectTrigger size="sm" className="w-[190px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WINDOWS.map((w) => (
                  <SelectItem key={w.value} value={w.value}>
                    {w.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={path} onValueChange={(v) => setPath(v as AuditPath | "all")}>
              <SelectTrigger size="sm" className="w-[220px]">
                <SelectValue placeholder="Decided by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Decided by anything</SelectItem>
                {(Object.keys(AUDIT_PATH_LABEL) as AuditPath[])
                  .filter((p) => p !== "read" && p !== "internal")
                  .map((p) => (
                    <SelectItem key={p} value={p}>
                      {AUDIT_PATH_LABEL[p]}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Button size="sm" variant="ghost" onClick={() => setShowReads((s) => !s)}>
              {showReads ? <EyeOff /> : <Eye />} {showReads ? "Hide reads" : `Show ${summary.reads} reads`}
            </Button>
            <span className="ml-auto flex items-center gap-2 text-meta">
              {filtered.length} entries
              <Button size="sm" variant="outline" onClick={download} disabled={filtered.length === 0}>
                <Download /> CSV
              </Button>
            </span>
          </div>

          {byDay.length === 0 ? (
            <EmptyState icon={ScrollText} title="Nothing in this window" description="Relay has not written anything on your behalf in this period. Widen the window or show reads." />
          ) : (
            <ol className="flex flex-col gap-5">
              {byDay.map((g) => (
                <li key={g.label}>
                  <p className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    {g.label}
                    {!showReads && g.reads > 0 && path === "all" && (
                      <span className="font-normal">
                        · Relay read {g.reads} {g.reads === 1 ? "thing" : "things"} from {Array.from(g.readTools).map(toolLabel).join(", ") || "its tools"}
                      </span>
                    )}
                  </p>
                  {g.items.length > 0 && (
                    <ol className="card-surface divide-y">
                      {g.items.map((e) => (
                        <Entry key={e.id} entry={e} />
                      ))}
                    </ol>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-16 lg:self-start">
          <div className="card-surface p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="size-3.5" /> How actions were decided
            </p>
            {summary.byPath.length === 0 ? (
              <p className="text-meta">No writes or decisions in this window.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {summary.byPath.map((p) => (
                  <li key={p.path}>
                    <button type="button" onClick={() => setPath(path === p.path ? "all" : p.path)} className={cn("flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left text-xs hover:bg-muted/60", path === p.path && "bg-muted")}>
                      <StatusPill kind="custom" value={AUDIT_PATH_LABEL[p.path]} tone={PATH_TONE[p.path]} />
                      <span className="tabular-nums text-muted-foreground">{p.count}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              Reads: {summary.reads}. Policy changes: {summary.policyChanges}. Click a row to filter the timeline.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Entry({ entry: e }: { entry: AuditEntry }) {
  const low = e.confidence !== null && e.confidence < LOW_CONFIDENCE_THRESHOLD;
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <span className="w-16 shrink-0 pt-0.5 text-xs tabular-nums text-muted-foreground">{chatTime(e.at)}</span>
      <ToolIcon tool={e.tool} className="mt-0.5 size-5 rounded-sm text-[9px]" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{e.title}</span>
          {e.reversible === false && <StatusPill kind="custom" value="Irreversible" tone="bad" />}
          {e.confidence !== null && <StatusPill kind="custom" value={`${e.confidence}% confidence`} tone={low ? "bad" : e.confidence >= 85 ? "good" : "warn"} />}
          <StatusPill kind="custom" value={AUDIT_PATH_LABEL[e.path]} tone={PATH_TONE[e.path]} />
        </div>
        <p className={cn("mt-0.5 text-xs", e.outcomeTone === "good" ? "text-success" : e.outcomeTone === "bad" ? "text-danger" : e.outcomeTone === "warn" ? "text-warning" : "text-muted-foreground")}>{e.outcome}</p>
        <p className="mt-0.5 text-xs whitespace-pre-line text-muted-foreground">{e.detail}</p>
        {e.taskId && (
          <Link href={`/work/${e.taskId}`} className="mt-0.5 inline-block truncate text-xs text-primary hover:underline">
            {e.taskTitle ?? "Open work item"}
          </Link>
        )}
      </div>
    </li>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "warn" | "good" | "bad" }) {
  return (
    <div className="card-surface px-3.5 py-3">
      <p className="text-meta">{label}</p>
      <p className={cn("mt-0.5 text-xl font-semibold tabular-nums", tone === "warn" && "text-warning", tone === "good" && "text-success", tone === "bad" && "text-danger")}>{value}</p>
    </div>
  );
}

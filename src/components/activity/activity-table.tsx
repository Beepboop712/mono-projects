"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon, toolLabel } from "@/components/relay/tool-icon";
import { UserAvatar } from "@/components/relay/avatars";
import { EmptyState } from "@/components/relay/empty-state";
import type { ActivityEvent, ActivityKind } from "@/lib/db/schema";
import { fullDate, timeAgo } from "@/lib/utils";

const KIND_LABEL: Record<ActivityKind, { label: string; tone: "neutral" | "info" | "good" | "warn" | "bad" | "muted" }> = {
  read: { label: "Read", tone: "muted" },
  draft: { label: "Draft", tone: "info" },
  proposed_write: { label: "Proposed write", tone: "warn" },
  approval: { label: "Approval", tone: "good" },
  write: { label: "Completed write", tone: "good" },
  system: { label: "System", tone: "neutral" },
};

export function ActivityTable({ events, tasks }: { events: ActivityEvent[]; tasks: { id: string; title: string }[] }) {
  const [query, setQuery] = useState("");
  const [actor, setActor] = useState("all");
  const [kind, setKind] = useState<ActivityKind | "all">("all");
  const [tool, setTool] = useState("all");

  const tools = useMemo(() => Array.from(new Set(events.map((e) => e.tool).filter((t): t is string => Boolean(t)))).sort(), [events]);
  const taskTitle = (id: string | null) => tasks.find((t) => t.id === id)?.title;

  const filtered = events.filter((e) => {
    if (actor !== "all" && e.actorType !== actor) return false;
    if (kind !== "all" && e.kind !== kind) return false;
    if (tool !== "all" && e.tool !== tool) return false;
    if (query && !`${e.action} ${e.result} ${e.actorName} ${taskTitle(e.taskId) ?? ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const summary = {
    reads: events.filter((e) => e.kind === "read").length,
    proposed: events.filter((e) => e.kind === "proposed_write").length,
    writes: events.filter((e) => e.kind === "write").length,
    approvals: events.filter((e) => e.kind === "approval").length,
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Reads" value={summary.reads} />
        <Stat label="Proposed writes" value={summary.proposed} tone="warn" />
        <Stat label="Approvals" value={summary.approvals} tone="good" />
        <Stat label="Completed writes" value={summary.writes} tone="good" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search activity" className="h-8 w-56 pl-7" />
        </div>
        <Select value={actor} onValueChange={setActor}>
          <SelectTrigger size="sm" className="w-[130px]">
            <SelectValue placeholder="Actor" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All actors</SelectItem>
            <SelectItem value="relay">Relay</SelectItem>
            <SelectItem value="user">People</SelectItem>
          </SelectContent>
        </Select>
        <Select value={kind} onValueChange={(v) => setKind(v as ActivityKind | "all")}>
          <SelectTrigger size="sm" className="w-[160px]">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {(Object.keys(KIND_LABEL) as ActivityKind[]).map((k) => (
              <SelectItem key={k} value={k}>
                {KIND_LABEL[k].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tool} onValueChange={setTool}>
          <SelectTrigger size="sm" className="w-[150px]">
            <SelectValue placeholder="Tool" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All tools</SelectItem>
            {tools.map((t) => (
              <SelectItem key={t} value={t}>
                {toolLabel(t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="ml-auto text-meta">{filtered.length} events</span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Activity} title="No events match" description="Adjust the filters to see more of the log." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-xs">Actor</TableHead>
                <TableHead className="text-xs">Type</TableHead>
                <TableHead className="text-xs">Action</TableHead>
                <TableHead className="text-xs">Tool</TableHead>
                <TableHead className="text-xs">Result</TableHead>
                <TableHead className="text-xs">Task</TableHead>
                <TableHead className="text-xs text-right">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="py-2 whitespace-nowrap">
                    <span className="flex items-center gap-1.5 text-sm">
                      <UserAvatar name={e.actorName} className="size-5 text-[9px]" /> {e.actorName}
                    </span>
                  </TableCell>
                  <TableCell className="py-2">
                    <StatusPill kind="custom" value={KIND_LABEL[e.kind].label} tone={KIND_LABEL[e.kind].tone} />
                  </TableCell>
                  <TableCell className="py-2 text-sm whitespace-nowrap">{e.action}</TableCell>
                  <TableCell className="py-2 whitespace-nowrap">
                    {e.tool ? (
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <ToolIcon tool={e.tool} className="size-4 rounded-sm text-[8px]" /> {toolLabel(e.tool)}
                      </span>
                    ) : (
                      <span className="text-meta">—</span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-[320px] truncate py-2 text-xs text-muted-foreground">{e.result}</TableCell>
                  <TableCell className="max-w-[240px] py-2 text-xs">
                    {e.taskId ? (
                      <Link href={`/work/${e.taskId}`} className="block truncate text-primary hover:underline">
                        {taskTitle(e.taskId) ?? "Open task"}
                      </Link>
                    ) : (
                      <span className="text-meta">—</span>
                    )}
                  </TableCell>
                  <TableCell className="py-2 text-right text-xs whitespace-nowrap text-muted-foreground" title={fullDate(e.createdAt)}>
                    {timeAgo(e.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "warn" | "good" }) {
  return (
    <div className="card-surface px-3.5 py-3">
      <p className="text-meta">{label}</p>
      <p className={`mt-0.5 text-xl font-semibold tabular-nums ${tone === "warn" ? "text-warning" : tone === "good" ? "text-success" : ""}`}>{value}</p>
    </div>
  );
}

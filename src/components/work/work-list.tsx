"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, LayoutGrid, ListChecks, Rows3, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon } from "@/components/relay/tool-icon";
import { UserAvatar } from "@/components/relay/avatars";
import { EmptyState } from "@/components/relay/empty-state";
import { useUiStore } from "@/lib/store";
import type { Monitor, Task, TaskStatus } from "@/lib/db/schema";
import { DEMO_USER } from "@/lib/constants";
import { cn, timeAgo } from "@/lib/utils";

type Tab = "active" | "awaiting_approval" | "completed" | "scheduled";
const TABS: { id: Tab; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "awaiting_approval", label: "Awaiting approval" },
  { id: "completed", label: "Completed" },
  { id: "scheduled", label: "Scheduled" },
];

type Props = {
  tasks: Task[];
  spaces: { id: string; name: string }[];
  monitors: Monitor[];
  users: { id: string; name: string }[];
  initialTab?: string;
};

export function WorkList({ tasks, spaces, monitors, users, initialTab }: Props) {
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t.id === initialTab) ? (initialTab as Tab) : "active");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<TaskStatus | "all">("all");
  const [assignee, setAssignee] = useState<string>("all");
  const view = useUiStore((s) => s.workView);
  const setView = useUiStore((s) => s.setWorkView);

  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? DEMO_USER.name;
  const spaceName = (id: string | null) => spaces.find((s) => s.id === id)?.name;

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (tab === "active" && !(t.status === "active" || t.status === "draft")) return false;
      if (tab === "awaiting_approval" && t.status !== "awaiting_approval") return false;
      if (tab === "completed" && !(t.status === "completed" || t.status === "failed")) return false;
      if (status !== "all" && t.status !== status) return false;
      if (assignee !== "all" && t.createdBy !== assignee) return false;
      if (query && !`${t.title} ${t.request} ${spaceName(t.spaceId) ?? ""}`.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, tab, status, assignee, query]);

  const counts = {
    active: tasks.filter((t) => t.status === "active" || t.status === "draft").length,
    awaiting_approval: tasks.filter((t) => t.status === "awaiting_approval").length,
    completed: tasks.filter((t) => t.status === "completed" || t.status === "failed").length,
    scheduled: monitors.length,
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList>
            {TABS.map((t) => (
              <TabsTrigger key={t.id} value={t.id} className="gap-1.5">
                {t.label}
                <span className="rounded-full bg-background/70 px-1.5 text-[10px] tabular-nums text-muted-foreground">{counts[t.id]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search work" className="h-8 w-44 pl-7" />
          </div>
          {tab !== "scheduled" && (
            <>
              <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus | "all")}>
                <SelectTrigger size="sm" className="w-[160px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="awaiting_approval">Awaiting approval</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger size="sm" className="w-[150px]">
                  <SelectValue placeholder="Assigned by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Anyone</SelectItem>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}
          <div className="flex rounded-lg border p-0.5">
            <Button variant={view === "table" ? "secondary" : "ghost"} size="icon-xs" onClick={() => setView("table")} aria-label="Table view">
              <Rows3 />
            </Button>
            <Button variant={view === "cards" ? "secondary" : "ghost"} size="icon-xs" onClick={() => setView("cards")} aria-label="Card view">
              <LayoutGrid />
            </Button>
          </div>
        </div>
      </div>

      {tab === "scheduled" ? (
        <ScheduledList monitors={monitors} spaceName={spaceName} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={ListChecks} title="No work here" description={query ? "Try a different search." : "Assign something from Home or mention @Relay in Inbox."} />
      ) : view === "table" ? (
        <div className="card-surface overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-xs">Task</TableHead>
                <TableHead className="text-xs">Status</TableHead>
                <TableHead className="text-xs">Space</TableHead>
                <TableHead className="text-xs">Sources</TableHead>
                <TableHead className="text-xs">Risk</TableHead>
                <TableHead className="text-xs">Assigned by</TableHead>
                <TableHead className="text-xs text-right">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((t) => (
                <TableRow key={t.id} className="cursor-pointer">
                  <TableCell className="max-w-[360px] py-2">
                    <Link href={`/work/${t.id}`} className="block truncate text-sm font-medium hover:underline">
                      {t.title}
                    </Link>
                    <span className="block truncate text-meta">{t.request}</span>
                  </TableCell>
                  <TableCell className="py-2">
                    <StatusPill kind="task" value={t.status} />
                  </TableCell>
                  <TableCell className="py-2 text-sm whitespace-nowrap">{spaceName(t.spaceId) ?? <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="py-2">
                    <span className="flex -space-x-1">
                      {t.sources.map((s) => (
                        <ToolIcon key={s} tool={s} className="size-4 rounded-sm text-[8px] ring-1 ring-card" />
                      ))}
                    </span>
                  </TableCell>
                  <TableCell className="py-2">
                    <StatusPill kind="risk" value={t.riskLevel} />
                  </TableCell>
                  <TableCell className="py-2 whitespace-nowrap">
                    <span className="flex items-center gap-1.5 text-sm">
                      <UserAvatar name={userName(t.createdBy)} className="size-5 text-[9px]" /> {userName(t.createdBy)}
                    </span>
                  </TableCell>
                  <TableCell className="py-2 text-right text-meta whitespace-nowrap">{timeAgo(t.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((t) => (
            <li key={t.id}>
              <Link href={`/work/${t.id}`} className={cn("card-surface flex h-full flex-col p-3.5 transition-colors hover:border-primary/40", t.status === "awaiting_approval" && "border-l-[3px] border-l-warning")}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <StatusPill kind="task" value={t.status} />
                  <StatusPill kind="risk" value={t.riskLevel} />
                </div>
                <p className="text-sm font-medium">{t.title}</p>
                <p className="mt-1 line-clamp-2 flex-1 text-xs text-muted-foreground">{t.request}</p>
                <div className="mt-3 flex items-center justify-between text-meta">
                  <span className="truncate">{spaceName(t.spaceId) ?? "No Space"}</span>
                  <span className="flex items-center gap-1.5">
                    <span className="flex -space-x-1">
                      {t.sources.map((s) => (
                        <ToolIcon key={s} tool={s} className="size-4 rounded-sm text-[8px] ring-1 ring-card" />
                      ))}
                    </span>
                    {timeAgo(t.updatedAt)}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScheduledList({ monitors, spaceName }: { monitors: Monitor[]; spaceName: (id: string | null) => string | undefined }) {
  if (monitors.length === 0) return <EmptyState icon={CalendarClock} title="No scheduled monitors" description="Create a monitor from a Space to check for exceptions on a schedule." />;
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {monitors.map((m) => (
        <li key={m.id}>
          <Link href={`/spaces/${m.spaceId}`} className="card-surface flex h-full flex-col p-3.5 hover:border-primary/40">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-meta">
                <CalendarClock className="size-3.5" /> {m.schedule}
              </span>
              <StatusPill kind="monitor" value={m.status} />
            </div>
            <p className="text-sm font-medium">{m.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {m.source} · {m.condition}
            </p>
            <p className="mt-3 text-meta">
              {spaceName(m.spaceId) ?? "Space"} → {m.destination} · last run {m.lastRunAt ? timeAgo(m.lastRunAt) : "never"}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

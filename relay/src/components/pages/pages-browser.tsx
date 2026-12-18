"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FileText, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon } from "@/components/relay/tool-icon";
import { UserAvatar } from "@/components/relay/avatars";
import { EmptyState } from "@/components/relay/empty-state";
import type { Page, PageStatus } from "@/lib/db/schema";
import { PAGE_TYPE_LABEL } from "@/lib/constants";
import { timeAgo } from "@/lib/utils";

type Props = { pages: Page[]; spaces: { id: string; name: string }[]; users: { id: string; name: string }[] };

export function PagesBrowser({ pages, spaces, users }: Props) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<PageStatus | "all">("all");
  const [owner, setOwner] = useState("all");
  const [source, setSource] = useState("all");

  const sourceTypes = useMemo(() => Array.from(new Set(pages.flatMap((p) => p.citations.map((c) => c.sourceType)))).sort(), [pages]);

  const filtered = pages.filter((p) => {
    if (status !== "all" && p.status !== status) return false;
    if (owner !== "all" && p.ownerId !== owner) return false;
    if (source !== "all" && !p.citations.some((c) => c.sourceType === source)) return false;
    if (query && !`${p.title} ${p.summary}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? "Unknown";
  const spaceName = (id: string | null) => spaces.find((s) => s.id === id)?.name;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search Pages" className="h-8 w-56 pl-7" />
        </div>
        <Select value={status} onValueChange={(v) => setStatus(v as PageStatus | "all")}>
          <SelectTrigger size="sm" className="w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="review">In review</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
          </SelectContent>
        </Select>
        <Select value={owner} onValueChange={setOwner}>
          <SelectTrigger size="sm" className="w-[150px]">
            <SelectValue placeholder="Owner" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All owners</SelectItem>
            {users
              .filter((u) => pages.some((p) => p.ownerId === u.id))
              .map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <Select value={source} onValueChange={setSource}>
          <SelectTrigger size="sm" className="w-[150px]">
            <SelectValue placeholder="Source type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sources</SelectItem>
            {sourceTypes.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">
                {s.replace("_", " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="ml-auto text-meta">{filtered.length} Pages</span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={FileText} title="No Pages match" description="Adjust the filters, or ask Relay to generate a new document." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <li key={p.id}>
              <Link href={`/pages/${p.id}`} className="card-surface flex h-full flex-col p-4 transition-colors hover:border-primary/40">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <StatusPill kind="custom" value={PAGE_TYPE_LABEL[p.type]} tone="neutral" />
                  <StatusPill kind="page" value={p.status} />
                </div>
                <p className="text-sm font-semibold leading-snug">{p.title}</p>
                <p className="mt-1.5 line-clamp-3 flex-1 text-xs leading-relaxed text-muted-foreground">{p.summary}</p>
                <div className="mt-3 flex items-center gap-2 text-meta">
                  <UserAvatar name={userName(p.ownerId)} className="size-5 text-[9px]" />
                  <span className="truncate">{spaceName(p.spaceId) ?? "Unfiled"}</span>
                  <span className="ml-auto flex -space-x-1">
                    {Array.from(new Set(p.citations.map((c) => c.sourceType))).map((s) => (
                      <ToolIcon key={s} tool={s} className="size-4 rounded-sm text-[8px] ring-1 ring-card" />
                    ))}
                  </span>
                  <span>{timeAgo(p.updatedAt)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

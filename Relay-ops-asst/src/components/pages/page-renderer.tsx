"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, CheckCircle2, Download, ExternalLink, History, Info, Loader2, MessageSquareWarning, MoreHorizontal, Pencil, Save, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon, toolLabel } from "@/components/relay/tool-icon";
import { UserAvatar } from "@/components/relay/avatars";
import { recordExport, updatePageContent, updatePageStatus } from "@/lib/actions";
import { PAGE_TYPE_LABEL } from "@/lib/constants";
import type { Citation, Page, PageBlock, Space } from "@/lib/db/schema";
import { cn, fullDate, timeAgo } from "@/lib/utils";

export function PageRenderer({ page, space, ownerName }: { page: Page; space: Space | null; ownerName: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(page.title);
  const [summary, setSummary] = useState(page.summary);
  const [blocks, setBlocks] = useState<PageBlock[]>(page.content);
  const [changesOpen, setChangesOpen] = useState(false);
  const [note, setNote] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const dirty = title !== page.title || summary !== page.summary || JSON.stringify(blocks) !== JSON.stringify(page.content);

  const save = () => {
    if (title.trim().length < 3) {
      toast.error("Title is required");
      return;
    }
    startTransition(async () => {
      await updatePageContent(page.id, { title: title.trim(), summary: summary.trim(), content: blocks });
      setEditing(false);
      toast.success("Page saved");
      router.refresh();
    });
  };

  const cancel = () => {
    setTitle(page.title);
    setSummary(page.summary);
    setBlocks(page.content);
    setEditing(false);
  };

  const setStatus = (status: Page["status"], n?: string) => {
    startTransition(async () => {
      await updatePageStatus(page.id, status, n);
      if (status === "approved") toast.success("Page approved", { description: space ? `Now visible in ${space.name}.` : undefined });
      else if (n) toast.success("Changes requested");
      else toast.success("Status updated");
      setChangesOpen(false);
      setNote("");
      router.refresh();
    });
  };

  const exportAs = (format: string) => {
    startTransition(async () => {
      await recordExport(page.id, format);
      toast.success(`Export as ${format} started`, { description: "Prototype: no file is generated." });
    });
  };

  const updateBlock = (id: string, patch: Partial<PageBlock>) => setBlocks((bs) => bs.map((b) => (b.id === id ? ({ ...b, ...patch } as PageBlock) : b)));

  return (
    <article className="mx-auto w-full max-w-[860px]">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-meta">
        <Link href="/pages" className="hover:text-foreground">
          Pages
        </Link>
        <span>/</span>
        {space && (
          <>
            <Link href={`/spaces/${space.id}`} className="hover:text-foreground">
              {space.name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-foreground">{PAGE_TYPE_LABEL[page.type]}</span>
        <div className="ml-auto flex items-center gap-2">
          {page.status === "review" && (
            <>
              <Button size="sm" variant="outline" onClick={() => setChangesOpen(true)} disabled={pending || editing}>
                <MessageSquareWarning /> Request changes
              </Button>
              <Button size="sm" onClick={() => setStatus("approved")} disabled={pending || editing}>
                {pending ? <Loader2 className="animate-spin" /> : <Check />} Approve
              </Button>
            </>
          )}
          {page.status === "draft" && (
            <Button size="sm" onClick={() => setStatus("review")} disabled={pending || editing}>
              Submit for review
            </Button>
          )}
          {!editing ? (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)} disabled={pending}>
              <Pencil /> Edit
            </Button>
          ) : (
            <>
              <Button size="sm" variant="ghost" onClick={cancel} disabled={pending}>
                <X /> Cancel
              </Button>
              <Button size="sm" onClick={save} disabled={pending || !dirty}>
                {pending ? <Loader2 className="animate-spin" /> : <Save />} Save
              </Button>
            </>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="outline" aria-label="Document actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="text-meta">Export</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => exportAs("PDF")}>
                <Download /> Export as PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportAs("Markdown")}>
                <Download /> Export as Markdown
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setHistoryOpen(true)}>
                <History /> Change history
              </DropdownMenuItem>
              {page.status === "approved" && <DropdownMenuItem onClick={() => setStatus("review")}>Reopen for review</DropdownMenuItem>}
              {page.taskId && (
                <DropdownMenuItem asChild>
                  <Link href={`/work/${page.taskId}`}>
                    <ExternalLink /> Open source task
                  </Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="card-surface p-6 sm:p-8">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <StatusPill kind="page" value={page.status} />
          <StatusPill kind="custom" value={PAGE_TYPE_LABEL[page.type]} tone="neutral" />
          <span className="text-meta">Generated by Relay · updated {timeAgo(page.updatedAt)}</span>
        </div>
        {editing ? (
          <Input value={title} onChange={(e) => setTitle(e.target.value)} className="h-auto border-dashed px-2 py-1 text-2xl font-semibold tracking-tight" aria-label="Page title" />
        ) : (
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{page.title}</h1>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-meta">
          <span className="flex items-center gap-1.5">
            <UserAvatar name={ownerName} className="size-5 text-[9px]" /> Owner {ownerName}
          </span>
          <span>Created {fullDate(page.createdAt)}</span>
          <span className="flex items-center gap-1">
            {page.citations.length} sources
            <span className="flex -space-x-1">
              {Array.from(new Set(page.citations.map((c) => c.sourceType))).map((s) => (
                <ToolIcon key={s} tool={s} className="size-4 rounded-sm text-[8px] ring-1 ring-card" />
              ))}
            </span>
          </span>
        </div>

        <div className="mt-5 rounded-md border-l-2 border-primary bg-primary/5 px-4 py-3">
          <p className="mb-1 text-[11px] font-medium tracking-wide text-primary uppercase">Summary</p>
          {editing ? (
            <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} className="border-dashed bg-card" aria-label="Summary" />
          ) : (
            <p className="text-sm leading-relaxed">{page.summary}</p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-5">
          {blocks.map((block) => (
            <Block key={block.id} block={block} editing={editing} onChange={(patch) => updateBlock(block.id, patch)} />
          ))}
        </div>

        {page.citations.length > 0 && (
          <section className="mt-8 border-t pt-5">
            <h2 className="mb-2 text-sm font-semibold">Sources</h2>
            <ul className="flex flex-col gap-1.5">
              {page.citations.map((c, i) => (
                <li key={c.id}>
                  <CitationChip citation={c} index={i + 1} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {page.status === "approved" && (
          <div className="mt-6 flex items-center gap-2 rounded-md bg-success/10 px-3 py-2 text-sm text-success">
            <CheckCircle2 className="size-4" /> Approved and available to the team{space ? ` in ${space.name}` : ""}.
          </div>
        )}
      </div>

      {/* Compact change history */}
      <div className="mt-4 card-surface p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Change history</h2>
          <button type="button" className="text-meta hover:text-foreground" onClick={() => setHistoryOpen(true)}>
            View all
          </button>
        </div>
        <ol className="flex flex-col gap-1.5">
          {[...page.history].reverse().slice(0, 3).map((h, i) => (
            <li key={i} className="flex items-center gap-2 text-xs">
              <UserAvatar name={h.actor} className="size-5 text-[9px]" />
              <span className="font-medium">{h.actor}</span>
              <span className="text-muted-foreground">{h.action}</span>
              <span className="ml-auto text-muted-foreground">{timeAgo(h.at)}</span>
            </li>
          ))}
        </ol>
      </div>

      <Dialog open={changesOpen} onOpenChange={setChangesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request changes</DialogTitle>
            <DialogDescription>Your note is added to the Page history and the Page stays in review.</DialogDescription>
          </DialogHeader>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} placeholder="What should Relay change?" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangesOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={() => setStatus("review", note.trim() || "Changes requested")} disabled={pending || note.trim().length === 0}>
              {pending && <Loader2 className="animate-spin" />} Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change history</DialogTitle>
            <DialogDescription>{page.title}</DialogDescription>
          </DialogHeader>
          <ol className="flex max-h-80 flex-col gap-2 overflow-auto">
            {[...page.history].reverse().map((h, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <UserAvatar name={h.actor} className="size-6 text-[10px]" />
                <div>
                  <span className="font-medium">{h.actor}</span> <span className="text-muted-foreground">{h.action}</span>
                  <div className="text-meta">{fullDate(h.at)}</div>
                </div>
              </li>
            ))}
          </ol>
        </DialogContent>
      </Dialog>
    </article>
  );
}

function Block({ block, editing, onChange }: { block: PageBlock; editing: boolean; onChange: (patch: Partial<PageBlock>) => void }) {
  switch (block.type) {
    case "heading":
      return editing ? (
        <Input value={block.text} onChange={(e) => onChange({ text: e.target.value } as Partial<PageBlock>)} className="h-auto border-dashed px-2 py-1 text-base font-semibold" />
      ) : (
        <h2 className="text-base font-semibold tracking-tight">{block.text}</h2>
      );
    case "paragraph":
      return editing ? (
        <Textarea value={block.text} onChange={(e) => onChange({ text: e.target.value } as Partial<PageBlock>)} rows={3} className="border-dashed" />
      ) : (
        <p className="text-sm leading-relaxed">{block.text}</p>
      );
    case "bullets":
      return editing ? (
        <Textarea value={block.items.join("\n")} onChange={(e) => onChange({ items: e.target.value.split("\n") } as Partial<PageBlock>)} rows={block.items.length + 1} className="border-dashed" />
      ) : (
        <ul className="flex flex-col gap-1.5 pl-1 text-sm leading-relaxed">
          {block.items.map((it, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
              <span>{it}</span>
            </li>
          ))}
        </ul>
      );
    case "callout": {
      const tone = {
        info: { cls: "border-primary/30 bg-primary/5 text-primary", Icon: Info },
        good: { cls: "border-success/30 bg-success/8 text-success", Icon: CheckCircle2 },
        warn: { cls: "border-warning/40 bg-warning/8 text-warning", Icon: AlertTriangle },
        risk: { cls: "border-danger/40 bg-danger/8 text-danger", Icon: ShieldAlert },
      }[block.tone];
      return (
        <div className={cn("flex gap-3 rounded-[10px] border px-4 py-3", tone.cls)}>
          <tone.Icon className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0 flex-1 text-foreground">
            {editing ? (
              <>
                <Input value={block.title} onChange={(e) => onChange({ title: e.target.value } as Partial<PageBlock>)} className="mb-1 h-8 border-dashed bg-card" />
                <Textarea value={block.text} onChange={(e) => onChange({ text: e.target.value } as Partial<PageBlock>)} rows={2} className="border-dashed bg-card" />
              </>
            ) : (
              <>
                <p className="text-sm font-semibold">{block.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-foreground/85">{block.text}</p>
              </>
            )}
          </div>
        </div>
      );
    }
    case "metrics":
      return (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {block.items.map((m) => (
            <div key={m.label} className="rounded-[10px] border bg-background p-3">
              <p className="text-meta">{m.label}</p>
              <p className={cn("mt-1 text-xl font-semibold tabular-nums", m.tone === "bad" && "text-danger", m.tone === "warn" && "text-warning", m.tone === "good" && "text-success")}>{m.value}</p>
              {m.delta && <p className="text-[11px] text-muted-foreground">{m.delta}</p>}
            </div>
          ))}
        </div>
      );
    case "table":
      return (
        <div className="overflow-x-auto rounded-[10px] border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                {block.columns.map((c, i) => (
                  <th key={i} className="px-3 py-2 font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((r, i) => (
                <tr key={i} className="border-t">
                  {r.map((cell, j) => (
                    <td key={j} className={cn("px-3 py-2 tabular-nums", j === 0 && "font-medium")}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export function CitationChip({ citation, index }: { citation: Citation; index?: number }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-card px-2 py-0.5 text-left text-xs hover:border-primary/40">
          {index !== undefined && <span className="text-muted-foreground tabular-nums">[{index}]</span>}
          <ToolIcon tool={citation.sourceType} className="size-3.5 rounded-sm text-[8px]" />
          <span className="truncate">{citation.label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <ToolIcon tool={citation.sourceType} className="size-5" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{citation.label}</p>
            <p className="text-meta">
              {toolLabel(citation.sourceType)}
              {citation.date ? ` · ${citation.date}` : ""}
            </p>
          </div>
        </div>
        <p className="px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">“{citation.excerpt}”</p>
        <div className="border-t px-3 py-2">
          <Link href={citation.url} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            Open source <ExternalLink className="size-3" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

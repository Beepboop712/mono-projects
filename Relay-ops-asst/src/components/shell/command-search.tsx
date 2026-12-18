"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, LayoutGrid, ListChecks, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { useUiStore } from "@/lib/store";
import { createTaskFromMessage } from "@/lib/actions";
import { SUGGESTED_QUESTIONS } from "@/lib/constants";
import { StatusPill } from "@/components/relay/status-pill";
import type { PageStatus, PageType, TaskStatus } from "@/lib/db/schema";

export type SearchIndex = {
  pages: { id: string; title: string; type: PageType; status: PageStatus }[];
  spaces: { id: string; name: string; icon: string }[];
  tasks: { id: string; title: string; status: TaskStatus }[];
};

export function CommandSearch({ index }: { index: SearchIndex }) {
  const open = useUiStore((s) => s.commandOpen);
  const setOpen = useUiStore((s) => s.setCommandOpen);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  const ask = (question: string) => {
    startTransition(async () => {
      const res = await createTaskFromMessage({ request: question, source: "search" });
      toast.success("Research task created", { description: res.task.title });
      go(`/work/${res.task.id}?autorun=1`);
    });
  };

  const looksLikeQuestion = query.trim().length > 12 && /\?$|^(what|how|who|when|why|which|did|build|draft|create|set up)/i.test(query.trim());

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Global search" description="Search Pages, Spaces, work, or ask Relay a question">
      <CommandInput placeholder="Search or ask Relay…" value={query} onValueChange={setQuery} />
      <CommandList>
        <CommandEmpty>
          {pending ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" /> Creating research task…
            </span>
          ) : (
            "No matches. Try asking Relay a question."
          )}
        </CommandEmpty>

        {looksLikeQuestion && (
          <CommandGroup heading="Ask Relay">
            <CommandItem value={`ask-${query}`} onSelect={() => ask(query.trim())} disabled={pending}>
              <Sparkles className="text-primary" />
              <span className="truncate">{query.trim()}</span>
              <span className="ml-auto text-meta">Creates a research task</span>
            </CommandItem>
          </CommandGroup>
        )}

        <CommandGroup heading="Pages">
          {index.pages.map((p) => (
            <CommandItem key={p.id} value={`page ${p.title}`} onSelect={() => go(`/pages/${p.id}`)}>
              <FileText />
              <span className="truncate">{p.title}</span>
              <StatusPill kind="page" value={p.status} className="ml-auto" />
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Spaces">
          {index.spaces.map((s) => (
            <CommandItem key={s.id} value={`space ${s.name}`} onSelect={() => go(`/spaces/${s.id}`)}>
              <LayoutGrid />
              <span>{s.name}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Work">
          {index.tasks.slice(0, 8).map((t) => (
            <CommandItem key={t.id} value={`work ${t.title}`} onSelect={() => go(`/work/${t.id}`)}>
              <ListChecks />
              <span className="truncate">{t.title}</span>
              <StatusPill kind="task" value={t.status} className="ml-auto" />
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Suggested questions">
          {SUGGESTED_QUESTIONS.map((q) => (
            <CommandItem key={q} value={`question ${q}`} onSelect={() => ask(q)} disabled={pending}>
              <Sparkles className="text-primary" />
              <span>{q}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

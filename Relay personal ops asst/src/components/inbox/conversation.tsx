"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, FileText, ListChecks, Loader2, SendHorizonal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/relay/avatars";
import { MessageBody } from "@/components/relay/message-body";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon } from "@/components/relay/tool-icon";
import { createTaskFromMessage } from "@/lib/actions";
import { RELAY_CHANNEL, SUGGESTED_PROMPTS } from "@/lib/constants";
import type { Integration, Message, PageStatus, PageType, TaskStatus } from "@/lib/db/schema";
import { chatTime, cn, dayLabel } from "@/lib/utils";

type TaskRef = { id: string; title: string; status: TaskStatus };
type PageRef = { id: string; title: string; type: PageType; status: PageStatus };

type Props = {
  initialMessages: Message[];
  taskIndex: TaskRef[];
  pageIndex: PageRef[];
  connectors: Integration[];
};

export function Conversation({ initialMessages, taskIndex, pageIndex, connectors }: Props) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setMessages(initialMessages), [initialMessages]);

  const activeTasks = useMemo(() => taskIndex.filter((t) => t.status === "active"), [taskIndex]);
  const working = activeTasks.length > 0;

  useEffect(() => {
    if (!working) return;
    const id = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(id);
  }, [working, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, working]);

  const send = () => {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    startTransition(async () => {
      const res = await createTaskFromMessage({ request: body, source: "inbox", channel: RELAY_CHANNEL });
      if (res.userMessage) setMessages((m) => [...m, res.userMessage!]);
      toast("Relay is on it", { description: res.task.title, action: { label: "Watch", onClick: () => router.push(`/work/${res.task.id}`) } });
      router.refresh();
    });
  };

  const connected = connectors.filter((c) => c.status === "connected");

  return (
    <div className="flex h-[calc(100vh-48px)] min-h-[560px]">
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-card md:flex">
        <div className="flex h-11 items-center border-b px-3">
          <span className="text-sm font-semibold">Conversation</span>
        </div>
        <div className="p-2">
          <div className="flex items-center gap-2 rounded-md bg-primary/8 px-2 py-1.5 text-sm font-medium text-primary dark:bg-primary/15">
            <UserAvatar name="Relay" className="size-5" /> Relay
            <span className={cn("ml-auto size-2 rounded-full", working ? "relay-pulse bg-primary" : "bg-success")} aria-label={working ? "working" : "idle"} />
          </div>
          <p className="mt-4 mb-1 px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Connectors</p>
          {connectors.length === 0 ? (
            <p className="px-2 text-xs text-muted-foreground">
              None discovered yet.{" "}
              <Link href="/integrations" className="text-primary hover:underline">
                Set up
              </Link>
            </p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {connectors.map((c) => (
                <li key={c.id} className="flex items-center gap-2 px-2 py-1 text-xs">
                  <ToolIcon tool={c.provider} className="size-4 rounded-sm text-[8px]" />
                  <span className="truncate">{c.displayName}</span>
                  <span className={cn("ml-auto size-1.5 rounded-full", c.status === "connected" ? "bg-success" : c.status === "needs_auth" ? "bg-warning" : "bg-muted-foreground/40")} />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 mb-1 px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Recent work</p>
          <ul className="flex flex-col gap-0.5">
            {taskIndex.slice(0, 6).map((t) => (
              <li key={t.id}>
                <Link href={`/work/${t.id}`} className="flex items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-muted">
                  <span className="truncate">{t.title}</span>
                  <StatusPill kind="task" value={t.status} className="ml-auto" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-auto border-t p-3 text-[11px] leading-relaxed text-muted-foreground">
          Everything you type here becomes a task. Relay reads freely, runs reversible actions, and asks before anything irreversible. {connected.length} of {connectors.length} connectors ready.
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-11 items-center gap-2 border-b bg-card px-3 sm:px-4">
          <UserAvatar name="Relay" className="size-6" />
          <span className="text-sm font-semibold">Relay</span>
          <span className="hidden text-meta sm:inline">Approval-first operations teammate</span>
          {working && (
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-primary">
              <Loader2 className="size-3.5 animate-spin" /> Working on {activeTasks.length} {activeTasks.length === 1 ? "task" : "tasks"}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5">
          <div className="mx-auto flex max-w-3xl flex-col">
            {groupMessages(messages.filter((m) => m.channel === RELAY_CHANNEL)).map((group, gi) => (
              <Fragment key={gi}>
                {group.showDay && (
                  <div className="my-3 flex items-center gap-3">
                    <span className="h-px flex-1 bg-border" />
                    <span className="rounded-full border bg-card px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">{dayLabel(group.items[0].createdAt)}</span>
                    <span className="h-px flex-1 bg-border" />
                  </div>
                )}
                <div className="flex gap-2.5 py-1.5">
                  <UserAvatar name={group.author} className="mt-0.5 size-8" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold">{group.author}</span>
                      <span className="text-meta">{chatTime(group.items[0].createdAt)}</span>
                    </div>
                    <div className="flex flex-col gap-1">
                      {group.items.map((m) => (
                        <MessageRow key={m.id} message={m} task={taskIndex.find((t) => t.id === m.taskId)} page={pageIndex.find((p) => p.id === m.pageId)} />
                      ))}
                    </div>
                  </div>
                </div>
              </Fragment>
            ))}

            {activeTasks.map((t) => (
              <div key={t.id} className="flex gap-2.5 py-1.5">
                <UserAvatar name="Relay" className="mt-0.5 size-8" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold">Relay</span>
                  </div>
                  <div className="mt-1 inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    <span>
                      <span className="font-medium">Working</span> <span className="text-muted-foreground">· {t.title}</span>
                    </span>
                    <Link href={`/work/${t.id}`} className="ml-2 text-xs font-medium text-primary hover:underline">
                      Watch
                    </Link>
                  </div>
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        </div>

        <div className="border-t bg-card p-3 sm:px-5">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-[10px] border bg-background transition-colors focus-within:border-primary/50">
              <Textarea
                ref={textareaRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Ask Relay to research, draft, track, or monitor something…"
                disabled={pending}
                rows={2}
                className="min-h-[52px] resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
                aria-label="Message composer"
              />
              <div className="flex items-center justify-between gap-2 px-2 pb-2">
                <div className="flex flex-wrap gap-1">
                  {SUGGESTED_PROMPTS.slice(0, 3).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setDraft(s);
                        textareaRef.current?.focus();
                      }}
                      className="hidden max-w-[260px] truncate rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground sm:inline"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <Button size="sm" onClick={send} disabled={pending || draft.trim().length === 0}>
                  {pending ? <Loader2 className="animate-spin" /> : <SendHorizonal />} Send
                </Button>
              </div>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">Enter to send · Shift+Enter for a new line · Relay asks before any irreversible action.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageRow({ message, task, page }: { message: Message; task?: TaskRef; page?: PageRef }) {
  const card = message.authorType === "relay" && (message.kind === "result" || message.kind === "notification");
  return (
    <div>
      <div className={cn(card && "rounded-lg border-l-[3px] bg-muted/40 px-3 py-2", message.kind === "result" && "border-l-primary", message.kind === "notification" && "border-l-success")}>
        <MessageBody text={message.body} />
        {message.kind === "result" && (task || page) && (
          <div className="mt-2 flex flex-wrap gap-2">
            {page && (
              <Link href={`/pages/${page.id}`} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs hover:border-primary/40">
                <FileText className="size-3.5 text-muted-foreground" /> {page.title}
                <StatusPill kind="page" value={page.status} />
              </Link>
            )}
            {task && (
              <Link href={`/work/${task.id}`} className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs hover:border-primary/40">
                <ListChecks className="size-3.5 text-muted-foreground" /> Work item
                <StatusPill kind="task" value={task.status} />
                <ExternalLink className="size-3 text-muted-foreground" />
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

type Group = { author: string; items: Message[]; showDay: boolean };

function groupMessages(list: Message[]): Group[] {
  const groups: Group[] = [];
  let lastDay = "";
  for (const m of list) {
    const day = new Date(m.createdAt).toDateString();
    const showDay = day !== lastDay;
    lastDay = day;
    const prev = groups[groups.length - 1];
    const close = prev && prev.author === m.authorName && !showDay && m.createdAt.getTime() - prev.items[prev.items.length - 1].createdAt.getTime() < 5 * 60_000;
    if (close) prev.items.push(m);
    else groups.push({ author: m.authorName, items: [m], showDay });
  }
  return groups;
}

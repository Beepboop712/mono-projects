"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createTaskFromMessage } from "@/lib/actions";
import { SUGGESTED_PROMPTS } from "@/lib/constants";
import { cn } from "@/lib/utils";

type Props = {
  /** Where the task is created from. Inbox uses its own composer. */
  source: "home" | "space";
  spaceId?: string;
  autoFocus?: boolean;
  placeholder?: string;
  suggestions?: string[];
  className?: string;
  compact?: boolean;
};

export function TaskComposer({ source, spaceId, autoFocus, placeholder, suggestions = SUGGESTED_PROMPTS, className, compact }: Props) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  const submit = () => {
    const request = value.trim();
    if (request.length < 8) {
      setError("Describe the work in a sentence so Relay can plan it.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await createTaskFromMessage({ request, source, spaceId: spaceId ?? null });
      toast.success("Task assigned to Relay", { description: res.task.title });
      setValue("");
      router.push(`/work/${res.task.id}?autorun=1`);
    });
  };

  return (
    <div className={cn("card-surface", className)}>
      <div className="p-3">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-2 size-4 shrink-0 text-primary" />
          <Textarea
            ref={ref}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={placeholder ?? "Assign work to Relay, e.g. “Summarize what needs my attention in email today and draft replies for anything urgent”"}
            aria-invalid={Boolean(error)}
            className={cn("min-h-[64px] resize-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0", compact && "min-h-[44px]")}
            disabled={pending}
          />
        </div>
        {error && <p className="mt-1 pl-6 text-xs text-danger">{error}</p>}
        <div className="mt-2 flex items-center justify-between gap-2 pl-6">
          <span className="text-meta hidden sm:inline">Relay plans first, then asks before any external write.</span>
          <Button size="sm" onClick={submit} disabled={pending || value.trim().length === 0}>
            {pending ? <Loader2 className="animate-spin" /> : <CornerDownLeft />}
            {pending ? "Assigning…" : "Assign to Relay"}
            {!pending && <kbd className="ml-1 hidden rounded bg-primary-foreground/20 px-1 font-mono text-[10px] sm:inline">⌘↵</kbd>}
          </Button>
        </div>
      </div>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t px-3 py-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setValue(s);
                ref.current?.focus();
              }}
              className="rounded-full border bg-background px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

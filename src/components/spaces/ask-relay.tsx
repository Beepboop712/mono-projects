"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { createTaskFromMessage } from "@/lib/actions";
import { SUGGESTED_QUESTIONS } from "@/lib/constants";

export function AskRelay({ spaceId, spaceName }: { spaceId: string; spaceName: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const submit = () => {
    const request = value.trim();
    if (request.length < 8) {
      setError("Ask a full question so Relay can plan the work.");
      return;
    }
    startTransition(async () => {
      const res = await createTaskFromMessage({ request, source: "space", spaceId });
      toast.success("Relay is on it", { description: res.task.title });
      setOpen(false);
      setValue("");
      router.push(`/work/${res.task.id}`);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Sparkles className="text-primary" /> Ask Relay about this space
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ask Relay about {spaceName}</DialogTitle>
          <DialogDescription>Relay answers from your connected tools and this Space&apos;s memory, and files the result as a Page.</DialogDescription>
        </DialogHeader>
        <Textarea
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
          }}
          rows={3}
          placeholder="What do you want to know or have done?"
          aria-invalid={Boolean(error)}
          autoFocus
        />
        {error && <p className="-mt-2 text-xs text-danger">{error}</p>}
        <div className="flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => setValue(s)} className="rounded-full border px-2.5 py-1 text-[11px] text-muted-foreground hover:border-primary/40 hover:text-foreground">
              {s}
            </button>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending || value.trim().length === 0}>
            {pending ? <Loader2 className="animate-spin" /> : <Sparkles />} Ask Relay
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

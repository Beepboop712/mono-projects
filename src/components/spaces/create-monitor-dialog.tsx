"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CalendarClock, Check, Loader2, Plus, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { approveAction, createMonitor } from "@/lib/actions";
import { SCHEDULES } from "@/lib/scheduler";
import type { Approval } from "@/lib/db/schema";

const SOURCES = ["Gmail inbox", "Google Calendar", "Slack channels", "Jira issues", "Google Drive", "Zoom recordings"];

const schema = z.object({
  name: z.string().min(3, "Give the monitor a name"),
  source: z.string().min(1, "Choose a source"),
  condition: z.string().min(8, "Describe what counts as a match"),
  schedule: z.string().min(1, "Choose a schedule"),
  destination: z.string().min(2, "Where should results go? e.g. #ops, a Slack DM to me, or my email"),
});
type FormValues = z.infer<typeof schema>;

export function CreateMonitorDialog({ spaceId, spaceName }: { spaceId: string; spaceName: string }) {
  const [open, setOpen] = useState(false);
  const [planned, setPlanned] = useState<{ approval: Approval; taskId: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", source: "Gmail inbox", condition: "", schedule: "Every weekday at 9:00 AM", destination: "Slack DM to me" },
  });

  const submit = (values: FormValues) =>
    startTransition(async () => {
      const res = await createMonitor({ spaceId, ...values });
      setPlanned({ approval: res.approval, taskId: res.taskId });
      toast("Monitor planned", { description: "Approve it to activate." });
    });

  const approve = () => {
    if (!planned) return;
    startTransition(async () => {
      const res = await approveAction(planned.approval.id);
      if (!res.ok) {
        toast.error(res.reason);
        return;
      }
      toast.success("Monitor activated", { description: "Use Run now on the card to test it." });
      setOpen(false);
      setPlanned(null);
      form.reset();
      router.refresh();
    });
  };

  const close = (o: boolean) => {
    setOpen(o);
    if (!o) {
      setPlanned(null);
      if (planned) router.refresh();
    }
  };

  const payload = planned?.approval.payload;

  return (
    <Dialog open={open} onOpenChange={close}>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus /> Create monitor
      </Button>
      <DialogContent className="sm:max-w-lg">
        {!planned ? (
          <form onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Create monitor in {spaceName}</DialogTitle>
              <DialogDescription>Relay checks the source on a schedule. Matches become a Page plus a notice to the destination. With standing approvals on, the notice posts without asking; irreversible actions still ask.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <Field label="Name" error={form.formState.errors.name?.message}>
                <Input {...form.register("name")} placeholder="e.g. Emails waiting on me more than 2 days" aria-invalid={Boolean(form.formState.errors.name)} />
              </Field>
              <Field label="Source" error={form.formState.errors.source?.message}>
                <Select value={form.watch("source")} onValueChange={(v) => form.setValue("source", v, { shouldValidate: true })}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Condition" error={form.formState.errors.condition?.message}>
                <Input {...form.register("condition")} placeholder="e.g. threads addressed to me with no reply from me for more than 2 days" aria-invalid={Boolean(form.formState.errors.condition)} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Schedule" error={form.formState.errors.schedule?.message}>
                  <Select value={form.watch("schedule")} onValueChange={(v) => form.setValue("schedule", v, { shouldValidate: true })}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SCHEDULES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Destination" error={form.formState.errors.destination?.message}>
                  <Input {...form.register("destination")} placeholder="#ops or Slack DM to me" aria-invalid={Boolean(form.formState.errors.destination)} />
                </Field>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => close(false)} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : <CalendarClock />} Plan monitor
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldAlert className="size-4 text-warning" /> Approval required
              </DialogTitle>
              <DialogDescription>Activating a recurring monitor is a standing approval for its destination when that setting is on.</DialogDescription>
            </DialogHeader>
            {payload && payload.kind === "monitor" && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-md border bg-muted/40 p-3 text-sm">
                <Row label="Monitor">{payload.name}</Row>
                <Row label="Source">{payload.source}</Row>
                <Row label="Condition">{payload.condition}</Row>
                <Row label="Schedule">{payload.schedule}</Row>
                <Row label="Destination">{payload.destination}</Row>
              </dl>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">{planned.approval.rationale}</p>
            <DialogFooter className="sm:justify-between">
              <Button variant="ghost" onClick={() => close(false)} disabled={pending}>
                Decide later
              </Button>
              <Button onClick={approve} disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : <Check />} Approve monitor
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-meta">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

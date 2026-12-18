"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CalendarClock, Check, Loader2, Pencil, Plus, ShieldAlert, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon } from "@/components/relay/tool-icon";
import { approveAction, createMonitor, proposeMonitor } from "@/lib/actions";
import type { MonitorPlan } from "@/lib/engine/live";
import { SCHEDULES } from "@/lib/scheduler";
import type { Approval } from "@/lib/db/schema";

const SOURCES = ["Gmail inbox", "Google Calendar", "Slack channels", "Jira issues", "Google Drive", "Zoom recordings"];

const EXAMPLES = [
  "Every weekday morning, find emails addressed to me that I have not replied to in two days and DM me the list on Slack",
  "Each Monday, list my Jira issues due this week with no update in the last five days and post it to #ops",
  "Every hour, watch #incidents for messages mentioning 'customer down' and email me a summary",
];

const schema = z.object({
  name: z.string().min(3, "Give the monitor a name"),
  source: z.string().min(1, "Choose a source"),
  condition: z.string().min(8, "Describe what counts as a match"),
  schedule: z.string().min(1, "Choose a schedule"),
  destination: z.string().min(2, "Where should results go? e.g. #ops, a Slack DM to me, or my email"),
});
type FormValues = z.infer<typeof schema>;

type Stage = "describe" | "review" | "approve";

export function CreateMonitorDialog({ spaceId, spaceName }: { spaceId: string; spaceName: string }) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>("describe");
  const [description, setDescription] = useState("");
  const [plan, setPlan] = useState<MonitorPlan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planned, setPlanned] = useState<{ approval: Approval; taskId: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", source: "Gmail inbox", condition: "", schedule: "Every weekday at 9:00 AM", destination: "Slack DM to me" },
  });

  const propose = () => {
    const text = description.trim();
    if (text.length < 15) {
      setPlanError("Say what to check, how often, and where the result should go.");
      return;
    }
    setPlanError(null);
    startTransition(async () => {
      const res = await proposeMonitor({ spaceId, description: text });
      if (!res.ok) {
        setPlanError(res.error);
        return;
      }
      setPlan(res.plan);
      // The proposal fills the form; everything stays editable before anything is saved.
      form.reset({ name: res.plan.name, source: res.plan.source, condition: res.plan.condition, schedule: res.plan.schedule, destination: res.plan.destination });
      setStage("review");
    });
  };

  const manual = () => {
    setPlan(null);
    setPlanError(null);
    setStage("review");
  };

  const submit = (values: FormValues) =>
    startTransition(async () => {
      const res = await createMonitor({ spaceId, ...values });
      setPlanned({ approval: res.approval, taskId: res.taskId });
      setStage("approve");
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
      close(false);
    });
  };

  const close = (o: boolean) => {
    setOpen(o);
    if (!o) {
      const hadPlan = planned !== null;
      setPlanned(null);
      setPlan(null);
      setPlanError(null);
      setDescription("");
      setStage("describe");
      form.reset();
      if (hadPlan) router.refresh();
    }
  };

  const payload = planned?.approval.payload;
  const sourceOptions = plan && !SOURCES.includes(plan.source) ? [plan.source, ...SOURCES] : SOURCES;

  return (
    <Dialog open={open} onOpenChange={close}>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus /> Create monitor
      </Button>
      <DialogContent className="sm:max-w-xl">
        {stage === "describe" && (
          <div className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" /> Describe the monitor
              </DialogTitle>
              <DialogDescription>Say what Relay should check, how often, and where to tell you. Relay proposes the monitor, shows which connectors it will touch and what the policy will do, and nothing is saved until you approve it.</DialogDescription>
            </DialogHeader>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder={EXAMPLES[0]}
              aria-invalid={Boolean(planError)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) propose();
              }}
            />
            {planError && <p className="text-xs text-danger">{planError}</p>}
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" onClick={() => setDescription(ex)} className="rounded-full border px-2.5 py-1 text-left text-[11px] leading-snug text-muted-foreground hover:text-foreground">
                  {ex}
                </button>
              ))}
            </div>
            <DialogFooter className="sm:justify-between">
              <Button type="button" variant="ghost" onClick={manual} disabled={pending}>
                <Pencil /> Fill in the fields myself
              </Button>
              <Button type="button" onClick={propose} disabled={pending || description.trim().length === 0}>
                {pending ? <Loader2 className="animate-spin" /> : <Wand2 />} {pending ? "Planning…" : "Propose monitor"}
              </Button>
            </DialogFooter>
          </div>
        )}

        {stage === "review" && (
          <form onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>{plan ? "Review Relay's proposal" : `Create monitor in ${spaceName}`}</DialogTitle>
              <DialogDescription>
                {plan ? "Every field is editable. Relay checks the source on the schedule, files a Page on each match, and posts a notice to the destination." : "Relay checks the source on a schedule. Matches become a Page plus a notice to the destination. With standing approvals on, the notice posts without asking; irreversible actions still ask."}
              </DialogDescription>
            </DialogHeader>

            {plan && (
              <div className="rounded-md border bg-muted/40 p-3 text-xs leading-relaxed">
                {plan.rationale && <p className="text-muted-foreground">{plan.rationale}</p>}
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground">Connectors a run will touch</p>
                    <ul className="mt-1 flex flex-col gap-1">
                      {plan.connectors.map((c) => (
                        <li key={c.name} className="flex items-center gap-1.5">
                          <ToolIcon tool={c.name} className="size-4 rounded-sm text-[8px]" />
                          <span className="font-medium">{c.name}</span>
                          <StatusPill kind="custom" value={c.status === "connected" ? "connected" : c.status === "not_connected" ? "not connected" : c.status.replace("_", " ")} tone={c.status === "connected" ? "good" : c.status === "needs_auth" || c.status === "pending" ? "warn" : "bad"} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground">What the policy will do with each notice</p>
                    <p className="mt-1 flex items-start gap-1.5">
                      {plan.notice.decision === "allow" ? <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" /> : <ShieldAlert className={`mt-0.5 size-3.5 shrink-0 ${plan.notice.decision === "deny" ? "text-danger" : "text-warning"}`} />}
                      <span>
                        <span className="font-medium">{plan.notice.decision === "allow" ? "Posts without asking." : plan.notice.decision === "deny" ? "Blocked by a rule." : "Waits for your approval each run."}</span> <span className="text-muted-foreground">{plan.notice.reason}</span>
                      </span>
                    </p>
                    <p className="mt-1 text-muted-foreground">The Page Relay writes on each match is a Relay-internal write and always runs.</p>
                  </div>
                </div>
              </div>
            )}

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
                    {sourceOptions.map((s) => (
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
            <DialogFooter className="sm:justify-between">
              <Button type="button" variant="ghost" onClick={() => setStage("describe")} disabled={pending}>
                Back
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => close(false)} disabled={pending}>
                  Cancel
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending ? <Loader2 className="animate-spin" /> : <CalendarClock />} Plan monitor
                </Button>
              </div>
            </DialogFooter>
          </form>
        )}

        {stage === "approve" && planned && (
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

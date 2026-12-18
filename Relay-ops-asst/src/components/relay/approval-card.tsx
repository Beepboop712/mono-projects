"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, Loader2, MessageSquareWarning, Pencil, ScanSearch, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { StatusPill } from "@/components/relay/status-pill";
import { ToolIcon, toolLabel } from "@/components/relay/tool-icon";
import { approveAction, rejectAction, requestChanges, updateApprovalPayload } from "@/lib/actions";
import { LOW_CONFIDENCE_THRESHOLD, type Approval, type FactCheck, type RiskLevel } from "@/lib/db/schema";
import { FACT_KIND_LABEL } from "@/lib/engine/confidence";
import { cn } from "@/lib/utils";

type Props = {
  approval: Approval;
  riskLevel: RiskLevel;
  sources: string[];
  onResolved?: (outcome: "approved" | "changes_requested" | "rejected") => void;
  /** When set, executing is impossible right now (e.g. CLI signed out); approve is disabled with this reason. */
  executionBlocked?: string | null;
  className?: string;
};

export function ApprovalCard({ approval: initial, riskLevel, sources, onResolved, executionBlocked = null, className }: Props) {
  const [approval, setApproval] = useState(initial);
  const [editOpen, setEditOpen] = useState(false);
  const [changesOpen, setChangesOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const payload = approval.payload;
  const editable = payload.kind === "tool_call" ? payload.editableField : null;
  const [draft, setDraft] = useState(payload.kind === "tool_call" && editable ? String(payload.input[editable] ?? "") : "");
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const irreversible = payload.kind === "tool_call" ? !payload.reversible : payload.kind === "monitor";
  // Proposals made before fact checks existed have no `facts`; the block is hidden rather than claiming nothing was checkable.
  const factsAvailable = payload.kind === "tool_call" && Array.isArray(payload.facts);
  const facts: FactCheck[] = factsAvailable && payload.kind === "tool_call" ? (payload.facts ?? []) : [];
  const weakest = facts[0] ?? null;
  const lowConfidence = weakest ? weakest.confidence < LOW_CONFIDENCE_THRESHOLD : false;

  const saveEdit = () => {
    startTransition(async () => {
      const updated = await updateApprovalPayload(approval.id, draft);
      setApproval(updated);
      setEditOpen(false);
      toast.success("Proposal updated");
    });
  };

  const approve = () => {
    startTransition(async () => {
      const res = await approveAction(approval.id);
      setConfirmOpen(false);
      if (!res.ok) {
        toast.error("Execution failed", { description: res.reason });
        onResolved?.("approved");
        router.refresh();
        return;
      }
      toast.success(payload.kind === "monitor" ? "Monitor activated" : "Approved and executed", { description: res.result });
      onResolved?.("approved");
      router.refresh();
    });
  };

  const submitChanges = () => {
    startTransition(async () => {
      await requestChanges(approval.id, note.trim());
      setChangesOpen(false);
      toast.success("Sent back to Relay", { description: payload.kind === "tool_call" ? "Relay is revising its proposal." : "Returned for changes." });
      onResolved?.("changes_requested");
      router.refresh();
    });
  };

  const submitReject = () => {
    startTransition(async () => {
      await rejectAction(approval.id, note.trim());
      setRejectOpen(false);
      toast("Rejected", { description: "Relay will not perform this action." });
      onResolved?.("rejected");
      router.refresh();
    });
  };

  return (
    <div className={cn("overflow-hidden rounded-[10px] border-2 bg-card", irreversible ? "border-danger/50" : "border-warning/50", className)}>
      <div className={cn("flex items-start gap-3 border-b px-4 py-3", irreversible ? "border-danger/30 bg-danger/6" : "border-warning/30 bg-warning/8")}>
        <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", irreversible ? "bg-danger/15 text-danger" : "bg-warning/15 text-warning")}>
          <ShieldAlert className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">Approval required</h3>
            <StatusPill kind="risk" value={riskLevel} />
            {payload.kind === "tool_call" && <StatusPill kind="custom" value={payload.reversible ? "Reversible" : "Irreversible"} tone={payload.reversible ? "warn" : "bad"} />}
            {weakest && <StatusPill kind="custom" value={lowConfidence ? `Low confidence · ${weakest.confidence}%` : `Confidence ${weakest.confidence}%`} tone={lowConfidence ? "bad" : weakest.confidence >= 85 ? "good" : "warn"} />}
            <StatusPill kind="approval" value={approval.status} />
          </div>
          <p className="mt-0.5 text-sm">{approval.proposedAction}</p>
        </div>
      </div>

      <div className="grid gap-4 p-4 xl:grid-cols-[1fr_240px]">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Exact payload</span>
            <span className="flex items-center gap-1.5 text-meta">
              <ToolIcon tool={approval.tool} className="size-3.5 rounded-sm text-[8px]" />
              {toolLabel(approval.tool)}
              {payload.kind === "tool_call" && payload.destination && <span>→ {payload.destination}</span>}
            </span>
          </div>

          {payload.kind === "tool_call" && (
            <div className="rounded-md border bg-muted/40 p-3">
              <p className="mb-2 font-mono text-[11px] text-muted-foreground">{payload.toolName}</p>
              <dl className="flex flex-col gap-2">
                {Object.entries(payload.input).map(([k, v]) => (
                  <div key={k} className={cn("rounded-md", k === payload.editableField && "ring-1 ring-primary/40")}>
                    <dt className="text-[11px] font-medium text-muted-foreground">
                      {k}
                      {k === payload.editableField && <span className="ml-1 text-primary">(editable)</span>}
                    </dt>
                    <dd className="text-sm break-words whitespace-pre-wrap">{typeof v === "string" ? v : <code className="font-mono text-xs">{JSON.stringify(v, null, 2)}</code>}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {payload.kind === "monitor" && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border bg-muted/40 p-3 text-sm">
              <Field label="Monitor">{payload.name}</Field>
              <Field label="Source">{payload.source}</Field>
              <Field label="Condition">{payload.condition}</Field>
              <Field label="Schedule">
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="size-3.5 text-muted-foreground" /> {payload.schedule}
                </span>
              </Field>
              <Field label="Destination">{payload.destination}</Field>
              <Field label="After approval">Runs on schedule; may post to the destination without asking if standing approvals are on</Field>
            </dl>
          )}

          {payload.kind === "page_publish" && (
            <div className="rounded-md border bg-muted/40 p-3 text-sm">
              Publish Page <span className="font-medium">{payload.title}</span>
            </div>
          )}

          {factsAvailable && (
            <div className="mt-3">
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <ScanSearch className="size-3.5" /> Fact check
              </span>
              {facts.length === 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">No recipients, dates, amounts, or identifiers to check in this payload.</p>
              ) : (
                <ul className="mt-1.5 flex flex-col divide-y rounded-md border">
                  {facts.map((f, i) => (
                    <li key={`${f.kind}-${f.value}-${i}`} className={cn("flex items-start gap-3 px-3 py-2 text-xs", f.confidence < LOW_CONFIDENCE_THRESHOLD && "bg-danger/5")}>
                      <span className={cn("mt-0.5 w-10 shrink-0 text-right font-semibold tabular-nums", f.confidence < LOW_CONFIDENCE_THRESHOLD ? "text-danger" : f.confidence >= 85 ? "text-success" : "text-warning")}>{f.confidence}%</span>
                      <span className="min-w-0 flex-1">
                        <span className="block">
                          <span className="text-muted-foreground">{FACT_KIND_LABEL[f.kind]}</span> <span className="font-medium break-all">{f.value}</span>
                          <span className="ml-1 text-muted-foreground">in {f.field}</span>
                        </span>
                        <span className="block text-muted-foreground">{f.note.charAt(0).toUpperCase() + f.note.slice(1)}.</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {payload.kind === "tool_call" && payload.escalatedByConfidence && <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">This write would have run on its own. It is here because the lowest fact fell under {LOW_CONFIDENCE_THRESHOLD}%. Edit the payload if a fact is wrong, or approve if you know it is right.</p>}
            </div>
          )}

          <div className="mt-3">
            <span className="text-xs font-medium text-muted-foreground">Why Relay stopped</span>
            <p className="mt-1 text-sm leading-relaxed">{approval.rationale}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 xl:border-l xl:pl-4">
          <div>
            <span className="text-xs font-medium text-muted-foreground">Sources used in this task</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {sources.length === 0 && <span className="text-meta">None recorded yet</span>}
              {sources.map((s) => (
                <span key={s} className="inline-flex h-6 items-center gap-1.5 rounded-full border px-2 text-[11px] font-medium">
                  <ToolIcon tool={s} className="size-3.5 rounded-sm text-[8px]" /> {toolLabel(s)}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-md border border-dashed p-2.5 text-[11px] leading-relaxed text-muted-foreground">
            {irreversible ? (
              <>
                <span className="font-medium text-foreground">Irreversible.</span> This cannot be undone once executed. Relay will only run it after you confirm.
              </>
            ) : (
              <>
                <span className="font-medium text-foreground">Policy gate.</span> A rule or the all-writes policy routed this write to you.
              </>
            )}
          </div>

          {approval.status === "pending" && (
            <div className="mt-auto flex flex-col gap-2">
              {executionBlocked && payload.kind === "tool_call" && (
                <p className="rounded-md border border-danger/40 bg-danger/8 p-2 text-[11px] leading-relaxed">
                  <span className="font-medium">Can&apos;t execute right now.</span> {executionBlocked}
                </p>
              )}
              <Button onClick={() => setConfirmOpen(true)} disabled={pending || (Boolean(executionBlocked) && payload.kind === "tool_call")} className="w-full">
                {pending ? <Loader2 className="animate-spin" /> : <Check />}
                {payload.kind === "tool_call" ? "Approve and execute" : "Approve"}
              </Button>
              {editable && (
                <Button variant="outline" onClick={() => setEditOpen(true)} disabled={pending} className="w-full">
                  <Pencil /> Edit {editable}
                </Button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => setChangesOpen(true)} disabled={pending}>
                  <MessageSquareWarning /> Changes
                </Button>
                <Button variant="destructive" onClick={() => setRejectOpen(true)} disabled={pending}>
                  <X /> Reject
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit {editable}</DialogTitle>
            <DialogDescription>Your edit replaces Relay&apos;s proposed value. The action still needs your approval before it runs.</DialogDescription>
          </DialogHeader>
          <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={8} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={pending || draft.trim().length === 0}>
              {pending && <Loader2 className="animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={changesOpen} onOpenChange={setChangesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request changes</DialogTitle>
            <DialogDescription>Relay re-runs the task with your note and proposes again.</DialogDescription>
          </DialogHeader>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="What should change?" rows={4} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangesOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={submitChanges} disabled={pending || note.trim().length === 0}>
              {pending && <Loader2 className="animate-spin" />} Send back to Relay
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject this action</DialogTitle>
            <DialogDescription>Relay will not perform it. The rest of the task stands.</DialogDescription>
          </DialogHeader>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional reason (helps Relay learn)" rows={3} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={submitReject} disabled={pending}>
              {pending && <Loader2 className="animate-spin" />} Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{irreversible ? "Confirm irreversible action" : "Confirm action"}</AlertDialogTitle>
            <AlertDialogDescription>
              {payload.kind === "tool_call" && (
                <>
                  Relay will call <span className="font-mono text-foreground">{payload.toolName}</span> with exactly the payload shown{payload.destination ? <>, targeting <span className="font-medium text-foreground">{payload.destination}</span></> : null}. This is a real write through your connected account and is logged in Activity.
                </>
              )}
              {payload.kind === "monitor" && <>Relay will activate {payload.name} on the schedule shown. Each run is logged and appears in Work.</>}
              {payload.kind === "page_publish" && <>The Page will be marked approved.</>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                approve();
              }}
              disabled={pending}
            >
              {pending && <Loader2 className="animate-spin" />} {pending ? "Executing…" : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-meta">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}

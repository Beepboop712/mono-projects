"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { History, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { StatusPill } from "@/components/relay/status-pill";
import { restorePolicyVersion } from "@/lib/actions";
import type { PolicyVersion } from "@/lib/db/schema";
import { fullDate, timeAgo } from "@/lib/utils";

/**
 * Every change to rules or approval settings is a numbered version. Restoring an older one writes it
 * back and records that as a new version, so the history is append-only.
 */
export function PolicyHistory({ versions }: { versions: PolicyVersion[] }) {
  const [target, setTarget] = useState<PolicyVersion | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const current = versions[0];
  const visible = showAll ? versions : versions.slice(0, 6);

  const restore = () => {
    if (!target) return;
    startTransition(async () => {
      const res = await restorePolicyVersion(target.id);
      setTarget(null);
      toast.success(`Restored version ${target.version}`, { description: res.changes.length === 1 ? res.changes[0] : `${res.changes.length} changes applied; now version ${res.version}.` });
      router.refresh();
    });
  };

  return (
    <section className="card-surface p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <History className="size-4 text-primary" /> Policy history
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">Each change to the rules or the approval settings is saved as a version. Restore any earlier one with one click; the restore is itself recorded, so nothing is lost.</p>

      <ol className="mt-3 flex flex-col divide-y rounded-lg border">
        {visible.map((v) => (
          <li key={v.id} className="flex items-start gap-3 px-3 py-2.5">
            <span className="mt-0.5 w-9 shrink-0 font-mono text-xs text-muted-foreground">v{v.version}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">{v.summary}</span>
                {v.id === current?.id && <StatusPill kind="custom" value="current" tone="good" />}
                {v.restoredFromVersion && <StatusPill kind="custom" value={`from v${v.restoredFromVersion}`} tone="info" />}
                <span className="text-meta" title={fullDate(v.createdAt)}>
                  {v.actor} · {timeAgo(v.createdAt)}
                </span>
              </div>
              <ul className="mt-1 flex flex-col gap-0.5">
                {v.changes.slice(0, 4).map((c, i) => (
                  <li key={i} className="text-xs text-muted-foreground">
                    {c}
                  </li>
                ))}
                {v.changes.length > 4 && <li className="text-xs text-muted-foreground">and {v.changes.length - 4} more</li>}
              </ul>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {v.snapshot.rules.length} {v.snapshot.rules.length === 1 ? "rule" : "rules"} · {v.snapshot.approvalPolicy === "tiered" ? "tiered" : "all writes ask"} · standing approvals {v.snapshot.standingApprovalsForMonitors ? "on" : "off"} · low-confidence asks {v.snapshot.lowConfidenceAsks ? "on" : "off"}
              </p>
            </div>
            {v.id !== current?.id && (
              <Button size="xs" variant="outline" onClick={() => setTarget(v)} disabled={pending} className="shrink-0">
                <RotateCcw /> Restore
              </Button>
            )}
          </li>
        ))}
      </ol>
      {versions.length > 6 && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll((s) => !s)}>
          {showAll ? "Show fewer" : `Show all ${versions.length} versions`}
        </Button>
      )}

      <AlertDialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore policy version {target?.version}?</AlertDialogTitle>
            <AlertDialogDescription>
              The rules and approval settings go back to how they were at version {target?.version} ({target ? fullDate(target.createdAt) : ""}). Rule hit counts come back as they were then. This is recorded as a new version, so you can return to the current policy the same way.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                restore();
              }}
              disabled={pending}
            >
              {pending && <Loader2 className="animate-spin" />} Restore
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

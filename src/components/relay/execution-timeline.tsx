"use client";

import { useState } from "react";
import { Check, ChevronDown, Loader2, ShieldAlert, X } from "lucide-react";
import { ToolIcon, toolLabel } from "@/components/relay/tool-icon";
import { StatusPill } from "@/components/relay/status-pill";
import { cn, fullDate } from "@/lib/utils";
import type { TaskStep } from "@/lib/db/schema";

export function ExecutionTimeline({ steps, className }: { steps: TaskStep[]; className?: string }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <ol className={cn("relative", className)}>
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const expanded = open[step.id] ?? (step.status === "awaiting_approval" || step.status === "running");
        return (
          <li key={step.id} className="relative flex gap-3 pb-1">
            {!last && <span className="absolute top-7 left-[13px] h-[calc(100%-14px)] w-px bg-border" aria-hidden />}
            <StepMarker status={step.status} />
            <div className="min-w-0 flex-1 pb-3">
              <button
                type="button"
                onClick={() => setOpen((o) => ({ ...o, [step.id]: !expanded }))}
                className="flex w-full items-start gap-2 rounded-md text-left hover:bg-muted/40"
                aria-expanded={expanded}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-0.5">
                  <span className={cn("text-sm font-medium", step.status === "pending" && "text-muted-foreground")}>{step.label}</span>
                  <span className="flex items-center gap-1.5 text-meta">
                    <ToolIcon tool={step.tool} className="size-3.5 rounded-sm text-[8px]" />
                    {toolLabel(step.tool)}
                    {step.completedAt && <span>· {fullDate(step.completedAt)}</span>}
                  </span>
                </div>
                <StatusPill kind="step" value={step.status} />
                <ChevronDown className={cn("mt-0.5 size-4 text-muted-foreground transition-transform", expanded && "rotate-180")} />
              </button>
              {expanded && (
                <div
                  className={cn(
                    "mt-1.5 rounded-md border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground",
                    step.status === "awaiting_approval" && "border-warning/40 bg-warning/8 text-foreground",
                  )}
                >
                  {step.requiresApproval && (
                    <span className="mb-1 flex items-center gap-1 text-[11px] font-medium text-warning">
                      <ShieldAlert className="size-3.5" /> Approval gate
                    </span>
                  )}
                  {step.detail}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function StepMarker({ status }: { status: TaskStep["status"] }) {
  const base = "relative z-10 mt-0.5 flex size-[26px] shrink-0 items-center justify-center rounded-full border-2 bg-card";
  if (status === "completed")
    return (
      <span className={cn(base, "border-success bg-success text-success-foreground")}>
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    );
  if (status === "running")
    return (
      <span className={cn(base, "border-primary text-primary")}>
        <Loader2 className="size-3.5 animate-spin" />
      </span>
    );
  if (status === "awaiting_approval")
    return (
      <span className={cn(base, "border-warning text-warning")}>
        <ShieldAlert className="size-3.5" />
      </span>
    );
  if (status === "failed")
    return (
      <span className={cn(base, "border-danger text-danger")}>
        <X className="size-3.5" />
      </span>
    );
  return <span className={cn(base, "border-border")} />;
}

import { cn } from "@/lib/utils";
import type { ApprovalStatus, ConnectorStatus, MonitorStatus, PageStatus, RiskLevel, StepStatus, TaskStatus } from "@/lib/db/schema";
import { PAGE_STATUS_LABEL, RISK_LABEL, TASK_STATUS_LABEL } from "@/lib/constants";

type Tone = "neutral" | "info" | "good" | "warn" | "bad" | "muted";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-secondary text-secondary-foreground",
  muted: "bg-muted text-muted-foreground",
  info: "bg-primary/10 text-primary dark:bg-primary/20",
  good: "bg-success/12 text-success dark:bg-success/20",
  warn: "bg-warning/12 text-warning dark:bg-warning/20",
  bad: "bg-danger/12 text-danger dark:bg-danger/20",
};

type Props =
  | { kind: "task"; value: TaskStatus; className?: string }
  | { kind: "page"; value: PageStatus; className?: string }
  | { kind: "approval"; value: ApprovalStatus; className?: string }
  | { kind: "monitor"; value: MonitorStatus; className?: string }
  | { kind: "step"; value: StepStatus; className?: string }
  | { kind: "risk"; value: RiskLevel; className?: string }
  | { kind: "integration"; value: ConnectorStatus; className?: string }
  | { kind: "custom"; value: string; tone: Tone; className?: string };

function resolve(p: Props): { label: string; tone: Tone; pulse?: boolean } {
  switch (p.kind) {
    case "task":
      return {
        label: TASK_STATUS_LABEL[p.value],
        tone: p.value === "completed" ? "good" : p.value === "awaiting_approval" ? "warn" : p.value === "active" ? "info" : p.value === "failed" ? "bad" : "muted",
        pulse: p.value === "active",
      };
    case "page":
      return { label: PAGE_STATUS_LABEL[p.value], tone: p.value === "approved" ? "good" : p.value === "review" ? "warn" : "muted" };
    case "approval":
      return {
        label: p.value === "pending" ? "Pending" : p.value === "approved" ? "Approved" : p.value === "changes_requested" ? "Changes requested" : "Rejected",
        tone: p.value === "approved" ? "good" : p.value === "pending" ? "warn" : p.value === "rejected" ? "bad" : "info",
      };
    case "monitor":
      return { label: p.value === "active" ? "Active" : p.value === "paused" ? "Paused" : "Pending approval", tone: p.value === "active" ? "good" : p.value === "paused" ? "muted" : "warn" };
    case "step":
      return {
        label: p.value === "completed" ? "Done" : p.value === "running" ? "Working" : p.value === "awaiting_approval" ? "Awaiting approval" : p.value === "failed" ? "Failed" : "Queued",
        tone: p.value === "completed" ? "good" : p.value === "running" ? "info" : p.value === "awaiting_approval" ? "warn" : p.value === "failed" ? "bad" : "muted",
        pulse: p.value === "running",
      };
    case "risk":
      return { label: RISK_LABEL[p.value], tone: p.value === "low" ? "good" : p.value === "medium" ? "warn" : "bad" };
    case "integration":
      return {
        label: p.value === "connected" ? "Connected" : p.value === "needs_auth" ? "Needs sign-in" : p.value === "failed" ? "Failed" : p.value === "disabled" ? "Disabled" : "Pending",
        tone: p.value === "connected" ? "good" : p.value === "needs_auth" ? "warn" : p.value === "failed" ? "bad" : "muted",
      };
    case "custom":
      return { label: p.value, tone: p.tone };
  }
}

export function StatusPill(props: Props) {
  const { label, tone, pulse } = resolve(props);
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11px] font-medium whitespace-nowrap", TONE_CLASS[tone], props.className)}>
      <span className={cn("size-1.5 rounded-full bg-current", pulse && "relay-pulse")} />
      {label}
    </span>
  );
}

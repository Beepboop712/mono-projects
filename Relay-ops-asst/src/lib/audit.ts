import type { Approval, PolicyVersion, Task, ToolCall } from "@/lib/db/schema";

/**
 * Audit timeline model. Everything Relay did on the owner's behalf, in one list, each entry saying how
 * it was decided (which rule, which tier, or the owner's own click) and how it ended. Built from the
 * tool-call audit rows, approvals, and policy versions; nothing here is a separate log.
 */

export type AuditPath = "read" | "rule" | "tier" | "standing" | "irreversible" | "unknown" | "all_writes" | "confidence" | "internal" | "policy_change" | "owner";

export const AUDIT_PATH_LABEL: Record<AuditPath, string> = {
  read: "Read-only",
  rule: "Matched a rule",
  tier: "Tiered policy: reversible write",
  standing: "Standing approval",
  irreversible: "Irreversible: always asks",
  unknown: "Unrecognized action: asks",
  all_writes: "All writes ask",
  confidence: "Low-confidence fact",
  internal: "Relay internal",
  policy_change: "Policy change",
  owner: "Your decision",
};

export type AuditEntry = {
  id: string;
  /** Epoch ms. */
  at: number;
  type: "write" | "read" | "blocked" | "decision" | "policy";
  title: string;
  /** Server or tool key for the icon, e.g. "claude_ai_gmail", "monitors", "policy". */
  tool: string | null;
  toolName: string | null;
  destination: string | null;
  reversible: boolean | null;
  path: AuditPath;
  /** The policy engine's reason, or the version's change list for policy entries. */
  detail: string;
  outcome: string;
  outcomeTone: "good" | "warn" | "bad" | "muted" | "info";
  taskId: string | null;
  taskTitle: string | null;
  /** Lowest fact confidence attached to the proposal, if any. */
  confidence: number | null;
};

/** Map the policy engine's reason text to a decision path. Reasons are produced by decide() and the gate. */
export function pathFromReason(reason: string): AuditPath {
  const r = reason.toLowerCase();
  if (r.startsWith("matched rule")) return "rule";
  if (r.startsWith("low confidence")) return "confidence";
  if (r.includes("standing approval")) return "standing";
  if (r.startsWith("read-only")) return "read";
  if (r.includes("relay internal")) return "internal";
  if (r.includes("irreversible or external-facing")) return "irreversible";
  if (r.includes("could not tell")) return "unknown";
  if (r.includes("tiered policy runs")) return "tier";
  if (r.includes("requires approval for all writes")) return "all_writes";
  return "owner";
}

function outcomeFor(tc: ToolCall, approval: Approval | undefined): Pick<AuditEntry, "outcome" | "outcomeTone"> {
  const result = tc.resultSummary ? `: ${tc.resultSummary}` : "";
  if (tc.decision === "denied") return { outcome: "Blocked by policy", outcomeTone: "bad" };
  if (tc.kind === "read") return { outcome: `Read${result}`, outcomeTone: "muted" };
  if (tc.decision === "allowed") return { outcome: `Ran automatically${result}`, outcomeTone: "good" };
  if (tc.decision === "executed") return { outcome: `You approved; executed${result}`, outcomeTone: "good" };
  if (tc.decision === "rejected") {
    if (approval?.status === "approved") return { outcome: `You approved; execution failed${result}`, outcomeTone: "bad" };
    return { outcome: `You rejected${tc.resultSummary ? `: ${tc.resultSummary}` : ""}`, outcomeTone: "muted" };
  }
  // approval_required
  if (approval?.status === "changes_requested") return { outcome: `You sent it back${approval.reviewNote ? `: ${approval.reviewNote}` : ""}`, outcomeTone: "info" };
  if (approval?.status === "rejected") return { outcome: `You rejected${approval.reviewNote ? `: ${approval.reviewNote}` : ""}`, outcomeTone: "muted" };
  if (approval?.status === "approved") return { outcome: `You approved${approval.executionResult ? `: ${approval.executionResult}` : ""}`, outcomeTone: "good" };
  return { outcome: "Waiting for your decision", outcomeTone: "warn" };
}

export function buildAuditEntries(input: { toolCalls: ToolCall[]; approvals: Approval[]; tasks: Pick<Task, "id" | "title">[]; versions: PolicyVersion[] }): AuditEntry[] {
  const taskTitle = new Map(input.tasks.map((t) => [t.id, t.title]));
  const approvalByToolCall = new Map<string, Approval>();
  for (const a of input.approvals) if (a.payload.kind === "tool_call" && a.payload.toolCallId) approvalByToolCall.set(a.payload.toolCallId, a);

  const entries: AuditEntry[] = [];

  for (const tc of input.toolCalls) {
    if (tc.kind === "internal") continue;
    const approval = approvalByToolCall.get(tc.id);
    const facts = approval?.payload.kind === "tool_call" ? approval.payload.facts : undefined;
    const path = pathFromReason(tc.reason);
    const { outcome, outcomeTone } = outcomeFor(tc, approval);
    entries.push({
      id: `tc-${tc.id}`,
      at: tc.createdAt.getTime(),
      type: tc.decision === "denied" ? "blocked" : tc.kind === "read" ? "read" : "write",
      title: approval?.proposedAction ?? describeCall(tc),
      tool: tc.server,
      toolName: tc.toolName,
      destination: tc.destination,
      reversible: tc.kind === "write" ? tc.reversible : null,
      path,
      detail: tc.reason,
      outcome,
      outcomeTone,
      taskId: tc.taskId,
      taskTitle: taskTitle.get(tc.taskId) ?? null,
      confidence: facts && facts.length ? facts[0].confidence : null,
    });
  }

  // Monitor and Page approvals have no tool-call row; the owner's decision is the event.
  for (const a of input.approvals) {
    if (a.payload.kind === "tool_call" || a.status === "pending" || !a.reviewedAt) continue;
    const verb = a.status === "approved" ? "You approved" : a.status === "rejected" ? "You rejected" : "You sent back";
    entries.push({
      id: `ap-${a.id}`,
      at: a.reviewedAt.getTime(),
      type: "decision",
      title: a.proposedAction,
      tool: a.tool,
      toolName: null,
      destination: a.payload.kind === "monitor" ? a.payload.destination : null,
      reversible: null,
      path: "owner",
      detail: a.rationale,
      outcome: `${verb}${a.reviewNote ? `: ${a.reviewNote}` : a.executionResult ? `: ${a.executionResult}` : ""}`,
      outcomeTone: a.status === "approved" ? "good" : a.status === "rejected" ? "muted" : "info",
      taskId: a.taskId,
      taskTitle: taskTitle.get(a.taskId) ?? null,
      confidence: null,
    });
  }

  for (const v of input.versions) {
    entries.push({
      id: `pv-${v.id}`,
      at: v.createdAt.getTime(),
      type: "policy",
      title: `Policy version ${v.version}${v.restoredFromVersion ? ` (restored from version ${v.restoredFromVersion})` : ""}`,
      tool: "policy",
      toolName: null,
      destination: null,
      reversible: null,
      path: "policy_change",
      detail: v.changes.join("\n") || `${v.snapshot.rules.length} rules, ${v.snapshot.approvalPolicy === "tiered" ? "tiered" : "all writes ask"}`,
      outcome: v.summary,
      outcomeTone: "info",
      taskId: null,
      taskTitle: null,
      confidence: null,
    });
  }

  return entries.sort((a, b) => b.at - a.at);
}

function describeCall(tc: ToolCall) {
  const action = tc.action
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
  const where = tc.server.replace(/^claude_ai_/, "").replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return `${action} ${tc.kind === "read" ? "from" : "in"} ${where}${tc.destination ? ` → ${tc.destination}` : ""}`;
}

export type AuditSummary = {
  writesRan: number;
  writesAsked: number;
  approved: number;
  rejected: number;
  blocked: number;
  reads: number;
  policyChanges: number;
  byPath: { path: AuditPath; count: number }[];
};

export function summarizeAudit(entries: AuditEntry[]): AuditSummary {
  const byPath = new Map<AuditPath, number>();
  const s: AuditSummary = { writesRan: 0, writesAsked: 0, approved: 0, rejected: 0, blocked: 0, reads: 0, policyChanges: 0, byPath: [] };
  for (const e of entries) {
    if (e.type === "read") s.reads++;
    else if (e.type === "blocked") s.blocked++;
    else if (e.type === "policy") s.policyChanges++;
    else if (e.type === "write") {
      if (e.outcome.startsWith("Ran automatically")) s.writesRan++;
      else {
        s.writesAsked++;
        if (e.outcome.startsWith("You approved")) s.approved++;
        if (e.outcome.startsWith("You rejected")) s.rejected++;
      }
    } else if (e.type === "decision") {
      if (e.outcome.startsWith("You approved")) s.approved++;
      if (e.outcome.startsWith("You rejected")) s.rejected++;
    }
    if (e.type !== "read" && e.type !== "policy") byPath.set(e.path, (byPath.get(e.path) ?? 0) + 1);
  }
  s.byPath = Array.from(byPath.entries())
    .map(([path, count]) => ({ path, count }))
    .sort((a, b) => b.count - a.count);
  return s;
}

/** CSV with one row per entry, for export. */
export function auditToCsv(entries: AuditEntry[]): string {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["when", "type", "title", "tool", "destination", "decided_by", "reason", "outcome", "confidence", "task"];
  const rows = entries.map((e) => [new Date(e.at).toISOString(), e.type, e.title, e.toolName ?? e.tool ?? "", e.destination ?? "", AUDIT_PATH_LABEL[e.path], e.detail, e.outcome, e.confidence ?? "", e.taskTitle ?? ""].map(esc).join(","));
  return [header.join(","), ...rows].join("\n");
}

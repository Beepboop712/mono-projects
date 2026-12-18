"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb, resetDatabase, schema } from "@/lib/db";
import type { Approval, Message, PageBlock, PageStatus, PolicyRule, RuleDecision, Task, WorkspaceSettings } from "@/lib/db/schema";
import { DEMO_USER, RELAY_CHANNEL, WORKSPACE_ID } from "@/lib/constants";
import { insertMessage, logActivity, now, pendingApprovalCount, stepsFor, taskById, touchTask } from "@/lib/db/helpers";
import { cancelTask as cancelRunningTask, executeApprovedToolCall, planMonitorWithModel, startTask, syncConnectors } from "@/lib/engine/live";
import { runMonitorNow } from "@/lib/engine/monitors";
import { classifyTool, decide } from "@/lib/engine/policy";
import { recordPolicyVersion, restorePolicyVersion as restoreVersion } from "@/lib/engine/policy-versions";
import { checkCliHealth } from "@/lib/engine/health";
import { newId } from "@/lib/utils";

const { spaces, tasks, taskSteps, pages, approvals, monitors, integrations, workspaces, policyRules } = schema;

function revalidateAll() {
  revalidatePath("/", "layout");
}

function titleFor(request: string) {
  const clean = request.replace(/^@relay\s*/i, "").replace(/\s+/g, " ").trim();
  const short = clean.length > 72 ? `${clean.slice(0, 69)}…` : clean;
  return short.charAt(0).toUpperCase() + short.slice(1);
}

// ---------------------------------------------------------------------------
// Messages and tasks
// ---------------------------------------------------------------------------

export async function postUserMessage(channel: string, body: string) {
  const msg = insertMessage({ channel, authorType: "user", authorName: DEMO_USER.name, body, taskId: null, pageId: null, spaceId: null, kind: "text" });
  revalidatePath("/inbox");
  return msg;
}

export type CreateTaskInput = {
  request: string;
  source: "inbox" | "home" | "search" | "space";
  channel?: string | null;
  spaceId?: string | null;
};

export async function createTaskFromMessage(input: CreateTaskInput) {
  const db = getDb();
  const taskId = newId("task");
  const ts = now();
  const task: Task = {
    id: taskId,
    workspaceId: WORKSPACE_ID,
    spaceId: input.spaceId ?? "space-general",
    title: titleFor(input.request),
    request: input.request.replace(/^@relay\s*/i, "").trim(),
    status: "active",
    riskLevel: "low",
    confidence: 0,
    riskNotes: [],
    sources: [],
    narration: "",
    error: null,
    sessionId: null,
    costUsd: 0,
    createdBy: DEMO_USER.id,
    source: input.source,
    channel: input.channel ?? RELAY_CHANNEL,
    monitorId: null,
    createdAt: ts,
    updatedAt: ts,
  };
  db.insert(tasks).values(task).run();
  logActivity({ taskId, actorType: "user", kind: "system", action: `Assigned task from ${input.source === "inbox" ? "Inbox" : input.source === "home" ? "Home" : input.source === "search" ? "search" : "a Space"}`, tool: null, result: task.title });

  let userMessage: Message | null = null;
  if (input.channel) {
    userMessage = insertMessage({ channel: input.channel, authorType: "user", authorName: DEMO_USER.name, body: input.request, taskId, pageId: null, spaceId: task.spaceId, kind: "text" });
  }
  startTask(taskId);
  revalidateAll();
  return { task, userMessage };
}

export async function cancelTask(taskId: string) {
  const ok = cancelRunningTask(taskId);
  if (!ok) {
    const t = taskById(taskId);
    if (t.status === "active") touchTask(taskId, { status: "failed", error: "Cancelled by user" });
  }
  logActivity({ taskId, actorType: "user", kind: "system", action: "Cancelled task", tool: null, result: ok ? "Agent interrupted" : "Marked as stopped" });
  revalidateAll();
  return { ok: true as const };
}

export async function rerunTask(taskId: string) {
  const t = taskById(taskId);
  if (t.status === "active") return { ok: false as const, reason: "Already running" };
  startTask(taskId);
  revalidateAll();
  return { ok: true as const };
}

// ---------------------------------------------------------------------------
// Approvals
// ---------------------------------------------------------------------------

function approvalById(id: string): Approval {
  const a = getDb().select().from(approvals).where(eq(approvals.id, id)).get();
  if (!a) throw new Error("Approval not found");
  return a;
}

/** The timeline step that represents this approval's gate. Prefers the exact id recorded at gate time. */
function gateStepFor(a: Approval) {
  const steps = stepsFor(a.taskId);
  const payload = a.payload;
  if (payload.kind === "tool_call" && payload.stepId) return steps.find((s) => s.id === payload.stepId);
  return steps.find((s) => s.status === "awaiting_approval" && (a.payload.kind !== "tool_call" || s.label === a.proposedAction));
}

function settleTaskAfterReview(taskId: string) {
  const task = taskById(taskId);
  if (task.status !== "awaiting_approval") return;
  if (pendingApprovalCount(taskId) === 0) touchTask(taskId, { status: "completed" });
}

function learnFromApproval(a: Approval) {
  const db = getDb();
  const ws = db.select().from(workspaces).where(eq(workspaces.id, WORKSPACE_ID)).get()!;
  if (!ws.settings.learnRules || a.payload.kind !== "tool_call") return;
  const pattern = a.payload.toolName;
  const dest = a.payload.destination ?? null;
  const existing = db
    .select()
    .from(policyRules)
    .where(and(eq(policyRules.toolPattern, pattern), eq(policyRules.source, "learned")))
    .all()
    .find((r) => (r.destinationPattern ?? null) === dest);
  if (existing) db.update(policyRules).set({ hits: existing.hits + 1 }).where(eq(policyRules.id, existing.id)).run();
  else
    db.insert(policyRules)
      .values({ id: newId("rule"), workspaceId: WORKSPACE_ID, toolPattern: pattern, destinationPattern: dest, decision: "approve", note: `Learned from approvals of ${a.payload.summary}`, source: "learned", hits: 1, createdAt: now() })
      .run();
  recordPolicyVersion(`Learned pattern ${pattern}`, "Relay");
}

export async function updateApprovalPayload(approvalId: string, value: string) {
  const db = getDb();
  const a = approvalById(approvalId);
  if (a.payload.kind !== "tool_call" || !a.payload.editableField) throw new Error("This proposal has no editable field");
  const payload = { ...a.payload, input: { ...a.payload.input, [a.payload.editableField]: value } };
  db.update(approvals).set({ payload }).where(eq(approvals.id, approvalId)).run();
  logActivity({ taskId: a.taskId, actorType: "user", kind: "draft", action: `Edited proposed ${a.payload.editableField}`, tool: a.tool, result: `${value.length} characters` });
  revalidateAll();
  return approvalById(approvalId);
}

export async function approveAction(approvalId: string) {
  const db = getDb();
  const a = approvalById(approvalId);
  if (a.status !== "pending") return { ok: false as const, reason: "Approval is no longer pending" };
  if (a.payload.kind === "tool_call") {
    // Executing needs a working CLI login; refuse before marking anything approved so the proposal stays reviewable.
    const health = await checkCliHealth();
    if (!health.ok) return { ok: false as const, reason: health.problem ?? "The claude CLI is not ready." };
  }
  const ts = now();
  db.update(approvals).set({ status: "approved", reviewedBy: DEMO_USER.id, reviewedAt: ts }).where(eq(approvals.id, approvalId)).run();
  logActivity({ taskId: a.taskId, actorType: "user", kind: "approval", action: "Approved", tool: a.tool, result: a.proposedAction });

  let executionResult = "";
  if (a.payload.kind === "tool_call") {
    const res = await executeApprovedToolCall(a);
    executionResult = res.result;
    db.update(approvals).set({ executedAt: now(), executionResult: res.result }).where(eq(approvals.id, approvalId)).run();
    const step = gateStepFor(a);
    if (step) db.update(taskSteps).set({ status: res.ok ? "completed" : "failed", detail: res.result, completedAt: now() }).where(eq(taskSteps.id, step.id)).run();
    logActivity({ taskId: a.taskId, actorType: "relay", kind: res.ok ? "write" : "system", action: res.ok ? `Executed: ${a.proposedAction}` : `Execution failed: ${a.proposedAction}`, tool: a.tool, result: res.result });
    if (res.ok) learnFromApproval(a);
    const task = taskById(a.taskId);
    if (task.channel) insertMessage({ channel: task.channel, authorType: "relay", authorName: "Relay", body: `${res.ok ? "**Done.**" : "**Could not complete.**"} ${a.proposedAction}: ${res.result} [Work item](/work/${a.taskId})`, taskId: a.taskId, pageId: null, spaceId: task.spaceId, kind: "notification" });
    if (!res.ok) {
      settleTaskAfterReview(a.taskId);
      revalidateAll();
      return { ok: false as const, reason: res.result };
    }
  } else if (a.payload.kind === "monitor") {
    const ws = db.select().from(workspaces).where(eq(workspaces.id, WORKSPACE_ID)).get()!;
    db.update(monitors).set({ status: "active", standingApproval: ws.settings.standingApprovalsForMonitors }).where(eq(monitors.id, a.payload.monitorId)).run();
    const step = gateStepFor(a);
    if (step) db.update(taskSteps).set({ status: "completed", completedAt: ts }).where(eq(taskSteps.id, step.id)).run();
    logActivity({ taskId: a.taskId, actorType: "relay", kind: "write", action: "Activated monitor", tool: "monitors", result: `${a.payload.name}${ws.settings.standingApprovalsForMonitors ? " (standing approval for " + a.payload.destination + ")" : ""}` });
    executionResult = "Monitor activated";
  } else if (a.payload.kind === "page_publish") {
    db.update(pages).set({ status: "approved", updatedAt: ts }).where(eq(pages.id, a.payload.pageId)).run();
    executionResult = "Page approved";
  }

  settleTaskAfterReview(a.taskId);
  revalidateAll();
  return { ok: true as const, result: executionResult };
}

export async function requestChanges(approvalId: string, note: string) {
  const db = getDb();
  const a = approvalById(approvalId);
  const ts = now();
  db.update(approvals).set({ status: "changes_requested", reviewNote: note, reviewedBy: DEMO_USER.id, reviewedAt: ts }).where(eq(approvals.id, approvalId)).run();
  const step = gateStepFor(a);
  if (step) db.update(taskSteps).set({ status: "failed", detail: `Sent back: ${note || "changes requested"}`, completedAt: ts }).where(eq(taskSteps.id, step.id)).run();
  logActivity({ taskId: a.taskId, actorType: "user", kind: "approval", action: "Requested changes", tool: a.tool, result: note || "Returned to Relay" });
  if (a.payload.kind === "tool_call") {
    // Re-run the task with the reviewer's feedback so Relay can revise its proposal.
    startTask(a.taskId, { followUp: `Proposed action: ${a.proposedAction}\nInput: ${JSON.stringify(a.payload.input)}\nFeedback: ${note || "Please revise this proposal."}` });
  } else {
    settleTaskAfterReview(a.taskId);
  }
  revalidateAll();
  return { ok: true as const };
}

export async function rejectAction(approvalId: string, note: string) {
  const db = getDb();
  const a = approvalById(approvalId);
  const ts = now();
  db.update(approvals).set({ status: "rejected", reviewNote: note, reviewedBy: DEMO_USER.id, reviewedAt: ts }).where(eq(approvals.id, approvalId)).run();
  const step = gateStepFor(a);
  if (a.payload.kind === "tool_call" && a.payload.toolCallId) db.update(schema.toolCalls).set({ decision: "rejected", resultSummary: note || "Rejected by reviewer" }).where(eq(schema.toolCalls.id, a.payload.toolCallId)).run();
  if (step) db.update(taskSteps).set({ status: "failed", detail: `Rejected${note ? `: ${note}` : ""}`, completedAt: ts }).where(eq(taskSteps.id, step.id)).run();
  if (a.payload.kind === "monitor") db.update(monitors).set({ status: "paused" }).where(eq(monitors.id, a.payload.monitorId)).run();
  logActivity({ taskId: a.taskId, actorType: "user", kind: "approval", action: "Rejected", tool: a.tool, result: note || a.proposedAction });
  settleTaskAfterReview(a.taskId);
  revalidateAll();
  return { ok: true as const };
}

// ---------------------------------------------------------------------------
// Monitors
// ---------------------------------------------------------------------------

export type CreateMonitorInput = {
  spaceId: string;
  name: string;
  source: string;
  condition: string;
  schedule: string;
  destination: string;
};

/**
 * Plain-language monitor creation, step one: the owner describes what they want and Relay proposes the
 * monitor (name, source, condition, schedule, destination), which connectors a run would touch, and what
 * the policy will do with each run's notice. Nothing is saved until the owner plans and approves it.
 */
export async function proposeMonitor(input: { spaceId: string; description: string }) {
  const space = getDb().select().from(spaces).where(eq(spaces.id, input.spaceId)).get();
  if (!space) throw new Error("Space not found");
  const res = await planMonitorWithModel({ description: input.description, spaceName: space.name });
  revalidatePath("/activity");
  return res;
}

export async function createMonitor(input: CreateMonitorInput) {
  const db = getDb();
  const ts = now();
  const taskId = newId("task");
  const monitorId = newId("mon");
  const prompt = `Monitor "${input.name}": check ${input.source} for ${input.condition}. If anything matches, summarize the matches with owners and next steps, create a Relay Page titled "${input.name}: ${new Date().toLocaleDateString()}" with the details, and post a concise notice to ${input.destination}. If nothing matches, say so in one sentence and do not post anything.`;

  db.insert(tasks)
    .values({
      id: taskId,
      workspaceId: WORKSPACE_ID,
      spaceId: input.spaceId,
      title: `Set up monitor: ${input.name}`,
      request: prompt,
      status: "awaiting_approval",
      riskLevel: "medium",
      confidence: 100,
      riskNotes: ["Recurring monitors can post to a destination on a schedule. With standing approvals enabled, approving the monitor lets each run post to its destination without asking; irreversible actions still ask."],
      sources: [],
      narration: "",
      error: null,
      sessionId: null,
      costUsd: 0,
      createdBy: DEMO_USER.id,
      source: "space",
      channel: null,
      monitorId,
      createdAt: ts,
      updatedAt: ts,
    })
    .run();
  db.insert(taskSteps)
    .values([
      { id: newId("step"), taskId, position: 1, label: "Define the check", status: "completed", tool: "relay", detail: `${input.source} where ${input.condition}.`, requiresApproval: false, toolUseId: null, completedAt: ts },
      { id: newId("step"), taskId, position: 2, label: "Plan schedule and destination", status: "completed", tool: "relay", detail: `${input.schedule}, posting to ${input.destination}.`, requiresApproval: false, toolUseId: null, completedAt: ts },
      { id: newId("step"), taskId, position: 3, label: "Activate monitor", status: "awaiting_approval", tool: "monitors", detail: "Recurring monitors can send messages, so activation requires approval.", requiresApproval: true, toolUseId: null, completedAt: null },
    ])
    .run();
  db.insert(monitors)
    .values({ id: monitorId, spaceId: input.spaceId, taskId, name: input.name, source: input.source, condition: input.condition, prompt, schedule: input.schedule, destination: input.destination, status: "pending_approval", standingApproval: false, lastRunAt: null, lastRunTaskId: null, createdAt: ts })
    .run();
  const approval: Approval = {
    id: newId("appr"),
    taskId,
    proposedAction: `Activate recurring monitor: ${input.name}`,
    tool: "monitors",
    rationale: "The monitor runs on a schedule and can post to its destination. Approving it is a standing approval for that destination when the setting is on; irreversible actions still ask each time.",
    payload: { kind: "monitor", monitorId, ...input },
    status: "pending",
    reviewNote: null,
    reviewedBy: null,
    reviewedAt: null,
    executedAt: null,
    executionResult: null,
    createdAt: ts,
  };
  db.insert(approvals).values(approval).run();
  logActivity({ taskId, actorType: "user", kind: "system", action: "Requested monitor", tool: "monitors", result: input.name });
  logActivity({ taskId, actorType: "relay", kind: "proposed_write", action: "Proposed recurring monitor", tool: "monitors", result: `Awaiting approval from ${DEMO_USER.name}` });
  revalidateAll();
  return { taskId, monitorId, approval };
}

export async function runMonitor(monitorId: string) {
  const res = runMonitorNow(monitorId, "manual");
  revalidateAll();
  return res;
}

export async function setMonitorStatus(monitorId: string, status: "active" | "paused") {
  const db = getDb();
  const m = db.select().from(monitors).where(eq(monitors.id, monitorId)).get();
  if (!m) throw new Error("Monitor not found");
  db.update(monitors).set({ status }).where(eq(monitors.id, monitorId)).run();
  logActivity({ taskId: m.taskId, actorType: "user", kind: "system", action: status === "active" ? "Resumed monitor" : "Paused monitor", tool: "monitors", result: m.name });
  revalidateAll();
}

export async function setMonitorStandingApproval(monitorId: string, standing: boolean) {
  const db = getDb();
  const m = db.select().from(monitors).where(eq(monitors.id, monitorId)).get();
  if (!m) throw new Error("Monitor not found");
  db.update(monitors).set({ standingApproval: standing }).where(eq(monitors.id, monitorId)).run();
  logActivity({ taskId: m.taskId, actorType: "user", kind: "approval", action: standing ? "Granted standing approval" : "Revoked standing approval", tool: "monitors", result: `${m.name} → ${m.destination}` });
  revalidateAll();
}

// ---------------------------------------------------------------------------
// Connectors
// ---------------------------------------------------------------------------

export async function syncConnectorsAction() {
  const res = await syncConnectors();
  revalidateAll();
  return res;
}

export async function setConnectorEnabled(integrationId: string, enabled: boolean) {
  const db = getDb();
  const i = db.select().from(integrations).where(eq(integrations.id, integrationId)).get();
  if (!i) throw new Error("Connector not found");
  db.update(integrations).set({ status: enabled ? "pending" : "disabled" }).where(eq(integrations.id, integrationId)).run();
  logActivity({ actorType: "user", kind: "system", action: enabled ? "Enabled connector" : "Disabled connector in Relay", tool: i.provider, result: i.displayName });
  revalidateAll();
}

// ---------------------------------------------------------------------------
// Spaces
// ---------------------------------------------------------------------------

export async function createSpace(input: { name: string; description: string; icon: string }) {
  const id = newId("space");
  getDb()
    .insert(spaces)
    .values({ id, workspaceId: WORKSPACE_ID, name: input.name, description: input.description, icon: input.icon, connectedIntegrationIds: [], metrics: [], createdAt: now() })
    .run();
  logActivity({ actorType: "user", kind: "system", action: "Created Space", tool: "spaces", result: input.name });
  revalidateAll();
  return { id };
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

export async function updatePageStatus(pageId: string, status: PageStatus, note?: string) {
  const db = getDb();
  const p = db.select().from(pages).where(eq(pages.id, pageId)).get();
  if (!p) throw new Error("Page not found");
  const ts = now();
  const label = status === "approved" ? "Approved" : status === "review" ? (note ? "Requested changes" : "Moved to review") : "Returned to draft";
  db.update(pages)
    .set({ status, updatedAt: ts, history: [...p.history, { at: ts.getTime(), actor: DEMO_USER.name, action: note ? `${label}: ${note}` : label }] })
    .where(eq(pages.id, pageId))
    .run();
  logActivity({ taskId: p.taskId, actorType: "user", kind: "approval", action: `${label} Page`, tool: "pages", result: p.title });
  revalidateAll();
}

export async function updatePageContent(pageId: string, patch: { title: string; summary: string; content: PageBlock[] }) {
  const db = getDb();
  const p = db.select().from(pages).where(eq(pages.id, pageId)).get();
  if (!p) throw new Error("Page not found");
  const ts = now();
  db.update(pages)
    .set({ ...patch, updatedAt: ts, history: [...p.history, { at: ts.getTime(), actor: DEMO_USER.name, action: "Edited content" }] })
    .where(eq(pages.id, pageId))
    .run();
  logActivity({ taskId: p.taskId, actorType: "user", kind: "draft", action: "Edited Page", tool: "pages", result: patch.title });
  revalidateAll();
}

export async function recordExport(pageId: string, format: string) {
  const p = getDb().select().from(pages).where(eq(pages.id, pageId)).get();
  if (!p) return;
  logActivity({ taskId: p.taskId, actorType: "user", kind: "system", action: `Exported Page as ${format}`, tool: "pages", result: `${p.title} (not implemented)` });
  revalidateAll();
}

// ---------------------------------------------------------------------------
// Settings, policy rules, reset
// ---------------------------------------------------------------------------

export async function updateWorkspaceSettings(settings: WorkspaceSettings) {
  getDb().update(workspaces).set({ settings }).where(eq(workspaces.id, WORKSPACE_ID)).run();
  logActivity({ actorType: "user", kind: "system", action: "Updated workspace settings", tool: null, result: `Approval policy: ${settings.approvalPolicy === "tiered" ? "tiered" : "all writes"} · model ${settings.model} · effort ${settings.effort}` });
  // Only approval-relevant fields are part of the policy; recordPolicyVersion is a no-op when none changed.
  recordPolicyVersion("Changed approval settings");
  revalidateAll();
}

export async function restorePolicyVersion(versionId: string) {
  const v = restoreVersion(versionId);
  revalidateAll();
  return { ok: true as const, version: v.version, changes: v.changes };
}

export async function addPolicyRule(input: { toolPattern: string; destinationPattern?: string | null; decision: RuleDecision; note: string }) {
  const rule: PolicyRule = {
    id: newId("rule"),
    workspaceId: WORKSPACE_ID,
    toolPattern: input.toolPattern.trim(),
    destinationPattern: input.destinationPattern?.trim() || null,
    decision: input.decision,
    note: input.note.trim(),
    source: "user",
    hits: 0,
    createdAt: now(),
  };
  getDb().insert(policyRules).values(rule).run();
  logActivity({ actorType: "user", kind: "system", action: "Added policy rule", tool: null, result: `${rule.toolPattern}${rule.destinationPattern ? ` → ${rule.destinationPattern}` : ""}: ${rule.decision}` });
  recordPolicyVersion(`Added rule ${rule.toolPattern}`);
  revalidateAll();
  return rule;
}

export async function setRuleDecision(ruleId: string, decision: RuleDecision) {
  const db = getDb();
  const r = db.select().from(policyRules).where(eq(policyRules.id, ruleId)).get();
  if (!r) throw new Error("Rule not found");
  db.update(policyRules).set({ decision, source: r.source === "learned" ? "user" : r.source }).where(eq(policyRules.id, ruleId)).run();
  logActivity({ actorType: "user", kind: "system", action: "Changed policy rule", tool: null, result: `${r.toolPattern}: ${decision}` });
  recordPolicyVersion(`Rule ${r.toolPattern} set to ${decision}`);
  revalidateAll();
}

export async function deletePolicyRule(ruleId: string) {
  const db = getDb();
  const r = db.select().from(policyRules).where(eq(policyRules.id, ruleId)).get();
  if (!r) return;
  db.delete(policyRules).where(eq(policyRules.id, ruleId)).run();
  logActivity({ actorType: "user", kind: "system", action: "Removed policy rule", tool: null, result: r.toolPattern });
  recordPolicyVersion(`Removed rule ${r.toolPattern}`);
  revalidateAll();
}

/** Dry-run the policy for a tool name and optional destination. No side effects. */
export async function simulatePolicy(toolName: string, destination?: string | null) {
  const db = getDb();
  const ws = db.select().from(workspaces).where(eq(workspaces.id, WORKSPACE_ID)).get()!;
  const rules = db.select().from(policyRules).where(eq(policyRules.workspaceId, WORKSPACE_ID)).all();
  const input: Record<string, unknown> = destination?.trim() ? { channel: destination.trim() } : {};
  const cls = classifyTool(toolName.trim(), input);
  const verdict = decide(cls, { settings: ws.settings, rules });
  return {
    kind: cls.kind,
    reversible: cls.reversible,
    known: cls.known,
    summary: cls.summary,
    decision: verdict.decision,
    reason: verdict.reason,
    matchedRule: verdict.matchedRule ? { toolPattern: verdict.matchedRule.toolPattern, destinationPattern: verdict.matchedRule.destinationPattern } : null,
  };
}

export async function resetDemoData() {
  resetDatabase();
  revalidateAll();
  return { ok: true as const };
}

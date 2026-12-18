import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createSdkMcpServer, query, tool, type CanUseTool, type McpServerConfig, type McpServerStatus, type Options, type SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { dataDir, getDb, schema } from "@/lib/db";
import { DEFAULT_MAX_BUDGET_USD, type Approval, type ConnectorStatus, type ConnectorTool, type Integration, type Memory, type Page, type PageBlock, type PolicyRule, type Task, type ToolAnnotations, type ToolCallPayload, type WorkspaceSettings } from "@/lib/db/schema";
import { DEMO_USER, WORKSPACE_ID, providerFor } from "@/lib/constants";
import { applyAnnotations, classifyTool, decide, riskFor, type ToolClass } from "@/lib/engine/policy";
import { checkFacts, isLowConfidence, type Evidence } from "@/lib/engine/confidence";
import { SCHEDULES } from "@/lib/scheduler";
import { checkCliHealth, invalidateCliHealth } from "@/lib/engine/health";
import { insertMessage, logActivity, now, pendingApprovalCount, stepsFor, taskById, touchTask, truncate } from "@/lib/db/helpers";
import { newId } from "@/lib/utils";

const { taskSteps, toolCalls, approvals, pages, memories, policyRules, workspaces, integrations, monitors } = schema;

// Built-in Claude Code tools Relay must never use. It works only through connectors and its own tools.
const DISALLOWED_BUILTINS = ["Bash", "Read", "Write", "Edit", "MultiEdit", "NotebookEdit", "Glob", "Grep", "Agent", "Task", "TodoWrite", "Skill", "KillShell", "BashOutput", "LS", "ExitPlanMode", "EnterPlanMode", "AskUserQuestion", "SlashCommand"];

type Running = { controller: AbortController; startedAt: number };
const globalForEngine = globalThis as unknown as { __relayRunning?: Map<string, Running> };
const running = (globalForEngine.__relayRunning ??= new Map<string, Running>());

export function isRunning(taskId: string) {
  return running.has(taskId);
}

export function cancelTask(taskId: string) {
  const r = running.get(taskId);
  if (!r) return false;
  r.controller.abort();
  return true;
}

/**
 * Called once at server start. Any task still marked active has no running agent behind it
 * (the process that owned it is gone), so mark it stopped and tell the user in the conversation.
 */
export function recoverInterruptedTasks() {
  const db = getDb();
  const stuck = db.select().from(schema.tasks).where(eq(schema.tasks.status, "active")).all().filter((t) => !running.has(t.id));
  for (const t of stuck) {
    const pending = pendingApprovalCount(t.id);
    touchTask(t.id, { status: pending > 0 ? "awaiting_approval" : "failed", error: pending > 0 ? null : "Interrupted by a server restart. Use Retry to run it again." });
    for (const st of stepsFor(t.id)) if (st.status === "running") db.update(taskSteps).set({ status: "failed", detail: "Interrupted by a server restart.", completedAt: now() }).where(eq(taskSteps.id, st.id)).run();
    logActivity({ taskId: t.id, actorType: "relay", kind: "system", action: "Task interrupted", tool: null, result: "Server restarted while the agent was running" });
    if (t.channel) insertMessage({ channel: t.channel, authorType: "relay", authorName: "Relay", body: `**Interrupted.** The server restarted while I was working on “${truncate(t.title, 60)}”. [Open the work item](/work/${t.id}) to retry.`, taskId: t.id, pageId: null, spaceId: t.spaceId, kind: "result" });
  }
  return stuck.length;
}

/** Fire-and-forget entry point used by server actions. */
export function startTask(taskId: string, opts?: RunOptions) {
  if (running.has(taskId)) return;
  void runTask(taskId, opts).catch((e) => {
    console.error("[relay] task failed", taskId, e);
    touchTask(taskId, { status: "failed", error: String(e?.message ?? e) });
  });
}

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------

function agentEnv(): Record<string, string> {
  // Claude.ai connectors load only when the CLI authenticates with the claude.ai login, so strip any API key.
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v === undefined) continue;
    if (k === "ANTHROPIC_API_KEY" || k === "ANTHROPIC_AUTH_TOKEN" || k === "CLAUDE_CODE_OAUTH_TOKEN" || k === "ANTHROPIC_PROFILE") continue;
    env[k] = v;
  }
  return env;
}

function agentCwd() {
  const dir = path.join(dataDir(), "agent-cwd");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** Remote MCP servers added with `claude mcp add --scope user` (stored top-level in ~/.claude.json). */
function loadUserMcpServers(): Record<string, McpServerConfig> {
  try {
    const raw = fs.readFileSync(path.join(os.homedir(), ".claude.json"), "utf8");
    const parsed = JSON.parse(raw) as { mcpServers?: Record<string, McpServerConfig> };
    return parsed.mcpServers ?? {};
  } catch {
    return {};
  }
}

function settings(): WorkspaceSettings {
  return getDb().select().from(workspaces).where(eq(workspaces.id, WORKSPACE_ID)).get()!.settings;
}

function rules(): PolicyRule[] {
  return getDb().select().from(policyRules).where(eq(policyRules.workspaceId, WORKSPACE_ID)).all();
}

// ---------------------------------------------------------------------------
// Relay's own tools (in-process MCP server)
// ---------------------------------------------------------------------------

const blockSchema = z.object({
  type: z.enum(["heading", "paragraph", "callout", "bullets", "metrics", "table"]),
  text: z.string().optional().describe("heading, paragraph, and callout body text"),
  title: z.string().optional().describe("callout title"),
  tone: z.enum(["info", "warn", "risk", "good"]).optional().describe("callout tone"),
  items: z.array(z.string()).optional().describe("bullet items"),
  metrics: z.array(z.object({ label: z.string(), value: z.string(), delta: z.string().optional(), tone: z.enum(["neutral", "good", "warn", "bad"]).optional() })).optional(),
  columns: z.array(z.string()).optional(),
  rows: z.array(z.array(z.string())).optional(),
});

const citationSchema = z.object({
  label: z.string().describe("Short source label, e.g. 'Slack #ops thread, Sep 12' or 'Email from Sam Okafor'"),
  sourceType: z.enum(["slack", "drive", "notion", "gmail", "calendar", "jira", "confluence", "zoom", "figma", "relay", "web"]),
  excerpt: z.string().describe("Verbatim or near-verbatim excerpt that supports the claim"),
  url: z.string().optional(),
  date: z.string().optional(),
});

function toBlocks(input: z.infer<typeof blockSchema>[]): PageBlock[] {
  return input.map((b, i): PageBlock => {
    const id = `b${i + 1}`;
    switch (b.type) {
      case "heading":
        return { id, type: "heading", text: b.text ?? "" };
      case "paragraph":
        return { id, type: "paragraph", text: b.text ?? "" };
      case "callout":
        return { id, type: "callout", tone: b.tone ?? "info", title: b.title ?? "", text: b.text ?? "" };
      case "bullets":
        return { id, type: "bullets", items: b.items ?? [] };
      case "metrics":
        return { id, type: "metrics", items: b.metrics ?? [] };
      case "table":
        return { id, type: "table", columns: b.columns ?? [], rows: b.rows ?? [] };
    }
  });
}

function relayToolsServer(task: Task, createdPages: Page[]) {
  const db = getDb();
  return createSdkMcpServer({
    name: "relay",
    version: "1.0.0",
    instructions:
      "Relay's own workspace tools. Use create_page for any deliverable the user should review (briefs, trackers, summaries, reports). Use save_memory for durable facts, decisions, and preferences worth remembering across tasks. These tools never leave the workspace.",
    tools: [
      tool(
        "create_page",
        "Create a reviewable Relay Page (document) in the workspace. Use this for every substantive deliverable instead of pasting long content in chat. Returns the page URL.",
        {
          title: z.string(),
          type: z.enum(["tracker", "brief", "summary", "report"]),
          summary: z.string().describe("Two or three sentences a reader can act on without opening the page"),
          blocks: z.array(blockSchema).min(1),
          citations: z.array(citationSchema).default([]),
        },
        async (args) => {
          const ts = now();
          const page: Page = {
            id: newId("page"),
            workspaceId: WORKSPACE_ID,
            spaceId: task.spaceId,
            taskId: task.id,
            title: args.title,
            type: args.type,
            summary: args.summary,
            content: toBlocks(args.blocks),
            citations: args.citations.map((c, i) => ({ id: `c${i + 1}`, sourceType: c.sourceType, label: c.label, excerpt: c.excerpt, url: c.url ?? "", date: c.date })),
            history: [{ at: ts.getTime(), actor: "Relay", action: "Drafted" }, { at: ts.getTime(), actor: "Relay", action: "Moved to review" }],
            status: "review",
            ownerId: DEMO_USER.id,
            createdAt: ts,
            updatedAt: ts,
          };
          db.insert(pages).values(page).run();
          createdPages.push(page);
          logActivity({ taskId: task.id, actorType: "relay", kind: "draft", action: "Drafted Page", tool: "pages", result: page.title });
          return { content: [{ type: "text", text: `Created page "${page.title}" (status: review). URL: /pages/${page.id}` }] };
        },
      ),
      tool(
        "save_memory",
        "Store a durable fact, decision, owner, or preference so future tasks start with context. Keep each memory to one or two sentences.",
        {
          content: z.string().min(10),
          tags: z.array(z.string()).default([]),
          sourceType: z.enum(["slack", "drive", "notion", "gmail", "calendar", "jira", "confluence", "zoom", "figma", "relay", "web"]).default("relay"),
          sourceLabel: z.string().default("Relay task"),
          confidence: z.number().min(0).max(100).default(80),
        },
        async (args) => {
          // De-duplicate: if an existing memory says essentially the same thing, refresh it instead of adding a twin.
          const existing = db.select().from(memories).where(eq(memories.workspaceId, WORKSPACE_ID)).all();
          const twin = existing.find((m) => similarity(m.content, args.content) >= 0.75);
          if (twin) {
            const merged = Array.from(new Set([...twin.tags, ...args.tags]));
            db.update(memories)
              .set({ content: args.content, tags: merged, confidence: Math.max(twin.confidence, Math.round(args.confidence)), sourceLabel: args.sourceLabel, sourceUrl: `/work/${task.id}`, createdAt: now() })
              .where(eq(memories.id, twin.id))
              .run();
            logActivity({ taskId: task.id, actorType: "relay", kind: "draft", action: "Refreshed memory", tool: "memory", result: truncate(args.content, 120) });
            return { content: [{ type: "text", text: `Updated existing memory ${twin.id} (it already said nearly the same thing).` }] };
          }
          const mem: Memory = {
            id: newId("mem"),
            workspaceId: WORKSPACE_ID,
            spaceId: task.spaceId,
            content: args.content,
            sourceType: args.sourceType,
            sourceLabel: args.sourceLabel,
            sourceUrl: `/work/${task.id}`,
            confidence: Math.round(args.confidence),
            tags: args.tags,
            createdAt: now(),
          };
          db.insert(memories).values(mem).run();
          logActivity({ taskId: task.id, actorType: "relay", kind: "draft", action: "Saved memory", tool: "memory", result: truncate(args.content, 120) });
          return { content: [{ type: "text", text: `Saved memory ${mem.id}.` }] };
        },
      ),
      tool(
        "list_memories",
        "List retained workspace memories, optionally filtered by a keyword.",
        { keyword: z.string().optional() },
        async (args) => {
          const all = db.select().from(memories).where(eq(memories.workspaceId, WORKSPACE_ID)).orderBy(desc(memories.confidence)).all();
          const filtered = args.keyword ? all.filter((m) => `${m.content} ${m.tags.join(" ")}`.toLowerCase().includes(args.keyword!.toLowerCase())) : all;
          const text = filtered.length === 0 ? "No memories match." : filtered.slice(0, 25).map((m) => `- (${m.confidence}%) ${m.content} [${m.sourceLabel}]`).join("\n");
          return { content: [{ type: "text", text }] };
        },
      ),
    ],
  });
}

// ---------------------------------------------------------------------------
// System prompt
// ---------------------------------------------------------------------------

function systemPrompt(task: Task, mems: Memory[], connectors: Integration[], s: WorkspaceSettings, followUp?: string) {
  const connectorLines = connectors.length
    ? connectors.map((c) => `- ${c.displayName}: ${c.status === "connected" ? "connected" : c.status.replace("_", " ")}${c.tools.length ? ` (${c.tools.length} tools)` : ""}`).join("\n")
    : "- No connectors reported yet. Say so plainly if you cannot reach a needed source.";
  const memoryLines = mems.length ? mems.map((m) => `- ${m.content} (source: ${m.sourceLabel}, confidence ${m.confidence}%)`).join("\n") : "- None yet.";
  const policy =
    s.approvalPolicy === "tiered"
      ? "Reads run freely. Reversible writes (drafts, comments, documents, labels, Relay Pages) run automatically and are logged. Irreversible or external-facing writes (sending email or messages, deletions, calendar invites, Jira transitions) are intercepted and queued for the owner's approval."
      : "Reads run freely. Every write is intercepted and queued for the owner's approval.";

  return [
    `You are Relay, an approval-first operations teammate working for ${DEMO_USER.name} (${DEMO_USER.email}). Today is ${new Date().toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" })}.`,
    "",
    "You work only through the connected tools (MCP connectors for email, calendar, Slack, Jira, Drive, Zoom, Figma and similar) plus Relay's own tools. You have no filesystem or shell.",
    "",
    "Approval policy (enforced by Relay, not by you):",
    policy,
    "When a tool call is intercepted you will receive a denial message saying the action was queued for approval. Do not retry it, do not work around it with a different tool, and do not apologize at length. Note that it is awaiting approval and continue with the rest of the task.",
    "",
    "How to work:",
    "1. Read what you need first. Prefer specific searches over broad dumps.",
    "2. For anything the owner should review (briefs, trackers, summaries, decision notes, lists), call create_page. Keep chat replies short and point to the page.",
    "3. Save durable facts, decisions, owners, and preferences with save_memory. Do not save trivia.",
    "4. Cite sources in pages: which thread, email, or document supports each claim.",
    "5. Finish with a concise plain-text summary (under 120 words): what you found or did, what is waiting for approval, and what you recommend next. No headers or markdown tables in the final summary.",
    "6. If a connector is not connected or a tool fails, say exactly which one and what the owner should do. Never invent data.",
    "",
    "Connectors:",
    connectorLines,
    "",
    "Retained workspace memory:",
    memoryLines,
    followUp ? `\nReviewer feedback on your previous proposal:\n${followUp}\nRevise your approach accordingly and propose again if still appropriate.` : "",
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Task runner
// ---------------------------------------------------------------------------

export type RunOptions = { followUp?: string };

export const AUTH_HINT = "Relay cannot reach Claude: the claude CLI's claude.ai sign-in has expired. Open a terminal, run `claude`, choose your claude.ai account, then retry.";

/** Turn raw SDK failures into instructions the owner can act on. */
export function explainFailure(raw: string): string {
  if (/authenticat|oauth|not logged in|login|401|unauthori[sz]ed/i.test(raw)) {
    invalidateCliHealth();
    return AUTH_HINT;
  }
  if (/ENOENT|spawn .*claude|command not found/i.test(raw)) return "Relay could not start the claude CLI. Install it with `npm install -g @anthropic-ai/claude-code` and make sure it is on PATH.";
  if (/rate.?limit|429|overloaded/i.test(raw)) return "Claude is rate-limited right now. Wait a minute and retry.";
  return raw;
}

type ToolResultBlock = { type: "tool_result"; tool_use_id: string; content?: unknown; is_error?: boolean };

/** Untruncated text of a tool result, for fact grounding. */
function fullToolResultText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((c) => (c && typeof c === "object" && "text" in c ? String((c as { text: unknown }).text) : ""))
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

function summarizeToolResult(content: unknown): string {
  if (typeof content === "string") return truncate(content.replace(/\s+/g, " ").trim(), 280);
  if (Array.isArray(content)) {
    const texts = content.map((c) => (c && typeof c === "object" && "text" in c ? String((c as { text: unknown }).text) : "")).filter(Boolean);
    return truncate(texts.join(" ").replace(/\s+/g, " ").trim(), 280) || "(non-text result)";
  }
  return "(no content)";
}

export async function runTask(taskId: string, opts: RunOptions = {}) {
  const db = getDb();
  const task = taskById(taskId);
  const s = settings();
  const allRules = rules();
  const connectors = db.select().from(integrations).where(eq(integrations.workspaceId, WORKSPACE_ID)).all();
  // Connector-declared tool annotations (readOnly / destructive) override name heuristics in the gate.
  const annotationsByTool = new Map<string, ToolAnnotations>();
  for (const c of connectors) for (const t of c.tools) if (t.annotations) annotationsByTool.set(t.name, t.annotations);
  const mems = db.select().from(memories).where(eq(memories.workspaceId, WORKSPACE_ID)).orderBy(desc(memories.confidence)).limit(20).all();
  const monitor = task.monitorId ? db.select().from(monitors).where(eq(monitors.id, task.monitorId)).get() : null;
  const standingDestination = monitor && monitor.standingApproval && s.standingApprovalsForMonitors ? monitor.destination : null;

  // Fail fast when the CLI cannot authenticate; spawning the agent would only produce an opaque error.
  const health = await checkCliHealth();
  if (!health.ok) {
    const why = health.problem ?? AUTH_HINT;
    touchTask(taskId, { status: "failed", error: why, narration: "" });
    logActivity({ taskId, actorType: "relay", kind: "system", action: "Task not started", tool: null, result: why });
    if (task.channel) insertMessage({ channel: task.channel, authorType: "relay", authorName: "Relay", body: `**Can't start.** ${why} [Work item](/work/${taskId})`, taskId, pageId: null, spaceId: task.spaceId, kind: "result" });
    return;
  }

  const controller = new AbortController();
  running.set(taskId, { controller, startedAt: Date.now() });
  touchTask(taskId, { status: "active", error: null });
  logActivity({ taskId, actorType: "relay", kind: "system", action: opts.followUp ? "Resumed with reviewer feedback" : "Started task", tool: null, result: task.title });

  const createdPages: Page[] = [];
  const stepByToolUse = new Map<string, string>();
  let position = stepsFor(taskId).length;
  let narration = "";
  const sourcesUsed = new Set<string>(task.sources);
  const decided = new Map<string, { cls: ToolClass; decision: string }>();

  // Everything the model has actually seen this run. Fact checks on proposed writes are grounded in this,
  // so a recipient or date that appears nowhere here scores low. Kept in memory only; never persisted in full.
  const evidence: Evidence = { request: [task.request, opts.followUp ?? ""].join("\n"), results: [], memories: mems.map((m) => m.content) };
  let evidenceBytes = 0;
  const EVIDENCE_CAP = 400_000;
  const addEvidence = (text: string) => {
    if (!text || evidenceBytes > EVIDENCE_CAP) return;
    const clipped = text.length > 40_000 ? text.slice(0, 40_000) : text;
    evidence.results.push(clipped);
    evidenceBytes += clipped.length;
  };

  const gate: CanUseTool = async (toolName, input) => {
    const cls = applyAnnotations(classifyTool(toolName, input), annotationsByTool.get(toolName));
    let verdict = decide(cls, { settings: s, rules: allRules, standingDestination });
    const key = `${toolName}:${JSON.stringify(input)}`;
    const dup = decided.get(key);
    if (verdict.matchedRule) db.update(policyRules).set({ hits: verdict.matchedRule.hits + 1 }).where(eq(policyRules.id, verdict.matchedRule.id)).run();

    // Fact confidence: a write that would run on its own still asks when one of its facts is ungrounded.
    const facts = cls.kind === "write" ? checkFacts(input, evidence) : [];
    let escalatedByConfidence = false;
    if (verdict.decision === "allow" && cls.kind === "write" && (s.lowConfidenceAsks ?? true) && isLowConfidence(facts)) {
      const weakest = facts[0];
      escalatedByConfidence = true;
      verdict = {
        decision: "approve",
        matchedRule: verdict.matchedRule,
        reason: `Low confidence (${weakest.confidence}%) in the ${weakest.kind} “${truncate(weakest.value, 60)}”: ${weakest.note}. The write would otherwise have run (${verdict.reason.charAt(0).toLowerCase()}${verdict.reason.slice(1)}), so Relay asks rather than guessing.`,
      };
    }
    decided.set(key, { cls, decision: verdict.decision });

    // The assistant message that requested this call has already produced a "running" timeline step
    // (see handleMessage); every audit row and gate outcome attaches to that step.
    const runningStep = stepsFor(taskId)
      .filter((s) => s.status === "running" && s.label === cls.summary)
      .pop();
    const record = (decision: "allowed" | "approval_required" | "denied", stepId: string | null = runningStep?.id ?? null, id = newId("tc")) =>
      db
        .insert(toolCalls)
        .values({ id, taskId, stepId, toolName, server: cls.server, action: cls.action, kind: cls.kind, reversible: cls.reversible, destination: cls.destination, input, decision, reason: verdict.reason, resultSummary: null, createdAt: now() })
        .run();

    if (verdict.decision === "allow") {
      if (!dup) record("allowed");
      return { behavior: "allow", updatedInput: input };
    }

    if (verdict.decision === "deny") {
      record("denied");
      if (runningStep) db.update(taskSteps).set({ status: "failed", detail: `Blocked by policy: ${verdict.reason}`, completedAt: now() }).where(eq(taskSteps.id, runningStep.id)).run();
      logActivity({ taskId, actorType: "relay", kind: "system", action: `Blocked ${cls.summary}`, tool: cls.server, result: verdict.reason });
      return { behavior: "deny", message: `Blocked by workspace policy: ${verdict.reason}. Do not retry this action.` };
    }

    // Approval required: park the action as a pending Approval and tell the model to move on.
    const gateDetail = `Proposed ${cls.summary}. Waiting for ${DEMO_USER.name} to approve.`;
    let stepId: string;
    if (runningStep) {
      stepId = runningStep.id;
      db.update(taskSteps).set({ status: "awaiting_approval", detail: gateDetail, requiresApproval: true }).where(eq(taskSteps.id, stepId)).run();
    } else {
      position += 1;
      stepId = newId("step");
      db.insert(taskSteps).values({ id: stepId, taskId, position, label: cls.summary, status: "awaiting_approval", tool: cls.server, detail: gateDetail, requiresApproval: true, toolUseId: null, completedAt: null }).run();
    }
    const toolCallId = newId("tc");
    record("approval_required", stepId, toolCallId);
    const payload: ToolCallPayload = { kind: "tool_call", toolName, server: cls.server, action: cls.action, input, summary: cls.summary, destination: cls.destination, reversible: cls.reversible, editableField: cls.editableField, toolCallId, stepId, facts, escalatedByConfidence };
    const approval: Approval = {
      id: newId("appr"),
      taskId,
      proposedAction: cls.summary,
      tool: cls.server,
      rationale: verdict.reason,
      payload,
      status: "pending",
      reviewNote: null,
      reviewedBy: null,
      reviewedAt: null,
      executedAt: null,
      executionResult: null,
      createdAt: now(),
    };
    db.insert(approvals).values(approval).run();
    touchTask(taskId, { riskLevel: riskFor(cls) === "high" ? "high" : task.riskLevel === "high" ? "high" : "medium" });
    logActivity({ taskId, actorType: "relay", kind: "proposed_write", action: cls.summary, tool: cls.server, result: `Awaiting approval from ${DEMO_USER.name}` });
    return {
      behavior: "deny",
      message: `This action (${cls.summary}) requires human approval under the workspace policy and has been queued for ${DEMO_USER.name} to review. Do not retry it or attempt it another way. Continue with the remaining read-only work and finish with your summary, noting that this action is awaiting approval.`,
    };
  };

  const options: Options = {
    model: s.model,
    effort: s.effort,
    systemPrompt: { type: "custom", prompt: systemPrompt(task, mems, connectors, s, opts.followUp) },
    permissionMode: "default",
    canUseTool: gate,
    disallowedTools: DISALLOWED_BUILTINS,
    allowedTools: ["mcp__relay__*", "WebSearch", "WebFetch"],
    mcpServers: { relay: relayToolsServer(task, createdPages), ...loadUserMcpServers() },
    settingSources: [],
    persistSession: false,
    maxTurns: 60,
    maxBudgetUsd: s.maxBudgetUsd ?? DEFAULT_MAX_BUDGET_USD,
    cwd: agentCwd(),
    env: agentEnv(),
    abortController: controller,
  };

  const prompt = opts.followUp ? `${task.request}\n\n(You proposed an action earlier that the reviewer sent back with feedback. See the system prompt.)` : task.request;

  let resultText = "";
  let costUsd = 0;
  let failed: string | null = null;

  try {
    const q = query({ prompt, options });
    for await (const message of q) {
      if (message.type === "system" && message.subtype === "init") {
        touchTask(taskId, { sessionId: message.session_id });
        // Connectors from claude.ai attach asynchronously; give them a moment so the status we record is real.
        const servers = await awaitConnectors(q, message.mcp_servers as ServerSnapshot[], 8_000);
        recordConnectors(servers);
        for (const sv of servers) for (const t of sv.tools ?? []) if (t.annotations) annotationsByTool.set(fullToolName(sv.name, t.name), t.annotations);
        continue;
      }
      handleMessage(message);
    }
  } catch (e) {
    if (controller.signal.aborted) {
      failed = "Cancelled by user";
    } else {
      failed = explainFailure(String((e as Error)?.message ?? e));
    }
  } finally {
    running.delete(taskId);
  }

  // Mark any steps still "running" as completed (results may have arrived out of order).
  for (const st of stepsFor(taskId)) if (st.status === "running") db.update(taskSteps).set({ status: "completed", completedAt: now() }).where(eq(taskSteps.id, st.id)).run();

  const pending = pendingApprovalCount(taskId);
  const finalStatus = failed ? (failed === "Cancelled by user" ? "failed" : "failed") : pending > 0 ? "awaiting_approval" : "completed";
  touchTask(taskId, {
    status: finalStatus,
    narration: resultText || narration,
    error: failed,
    costUsd: (task.costUsd ?? 0) + costUsd,
    sources: Array.from(sourcesUsed),
    confidence: failed ? 0 : pending > 0 ? 85 : 90,
  });
  logActivity({ taskId, actorType: "relay", kind: "system", action: failed ? "Task stopped" : pending > 0 ? "Finished; actions awaiting approval" : "Completed task", tool: null, result: failed ?? truncate(resultText || task.title, 200) });

  if (task.channel) {
    const links: string[] = [];
    for (const p of createdPages) links.push(`[Open ${p.type}: ${truncate(p.title, 40)}](/pages/${p.id})`);
    if (pending > 0) links.push(`[Review ${pending} pending ${pending === 1 ? "approval" : "approvals"}](/work/${taskId})`);
    links.push(`[Work item](/work/${taskId})`);
    const body = failed
      ? `**Stopped.** ${failed}. [Work item](/work/${taskId})`
      : `${truncate((resultText || narration).trim() || "Done.", 1400)}\n${links.join(" · ")}`;
    insertMessage({ channel: task.channel, authorType: "relay", authorName: "Relay", body, taskId, pageId: createdPages[0]?.id ?? null, spaceId: task.spaceId, kind: "result" });
  }

  function handleMessage(message: SDKMessage) {
    if (message.type === "assistant") {
      for (const block of message.message.content) {
        if (block.type === "text" && block.text.trim()) {
          narration = block.text.trim();
          touchTask(taskId, { narration });
        } else if (block.type === "tool_use") {
          const input = (block.input ?? {}) as Record<string, unknown>;
          const cls = classifyTool(block.name, input);
          if (cls.server !== "relay" && cls.server !== "builtin") sourcesUsed.add(providerFor(cls.server));
          position += 1;
          const stepId = newId("step");
          db.insert(taskSteps)
            .values({ id: stepId, taskId, position, label: cls.summary, status: "running", tool: cls.server === "builtin" ? cls.action.toLowerCase() : cls.server, detail: describeInput(input), requiresApproval: false, toolUseId: block.id, completedAt: null })
            .run();
          stepByToolUse.set(block.id, stepId);
          touchTask(taskId, {});
        }
      }
      return;
    }
    if (message.type === "user") {
      const content = message.message.content;
      if (!Array.isArray(content)) return;
      for (const block of content as ToolResultBlock[]) {
        if (block.type !== "tool_result") continue;
        if (!block.is_error) addEvidence(fullToolResultText(block.content));
        const stepId = stepByToolUse.get(block.tool_use_id);
        if (!stepId) continue;
        const summary = summarizeToolResult(block.content);
        const current = db.select().from(taskSteps).where(eq(taskSteps.id, stepId)).get();
        // The gate already settled this step (awaiting approval or blocked); the tool_result is just the denial text.
        if (!current || current.status !== "running") continue;
        db.update(taskSteps).set({ status: "completed", detail: block.is_error ? `Error: ${summary}` : summary, completedAt: now() }).where(eq(taskSteps.id, stepId)).run();
        const tc = db.select().from(toolCalls).where(and(eq(toolCalls.taskId, taskId), eq(toolCalls.stepId, stepId))).get();
        if (tc) db.update(toolCalls).set({ resultSummary: summary }).where(eq(toolCalls.id, tc.id)).run();
        logActivity({ taskId, actorType: "relay", kind: current.tool === "relay" ? "draft" : "read", action: current.label, tool: current.tool, result: block.is_error ? `Error: ${summary}` : summary });
      }
      return;
    }
    if (message.type === "result") {
      costUsd = message.total_cost_usd ?? 0;
      if (message.subtype === "success") resultText = message.result ?? "";
      else if (message.subtype === "error_max_budget_usd") {
        failed = `Stopped at the $${(s.maxBudgetUsd ?? DEFAULT_MAX_BUDGET_USD).toFixed(2)} per-task budget cap. Work done so far is kept. Raise the cap in Settings → Engine and retry if needed.`;
      } else if (message.subtype === "error_max_turns") {
        failed = "Stopped after the maximum number of agent turns. Narrow the request or split it into smaller tasks.";
      } else {
        const detail = "errors" in message && Array.isArray(message.errors) ? message.errors.join("; ") : "";
        failed = detail ? explainFailure(detail) : `Agent stopped: ${message.subtype.replace(/_/g, " ")}`;
      }
    }
  }
}

/** Jaccard similarity over lowercase word sets, ignoring very short tokens. 1 = identical vocabulary. */
export function similarity(a: string, b: string) {
  const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2));
  const A = words(a);
  const B = words(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

function describeInput(input: Record<string, unknown>) {
  const entries = Object.entries(input).filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (entries.length === 0) return "No parameters.";
  return truncate(entries.map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`).join(" · "), 260);
}

// ---------------------------------------------------------------------------
// Connector discovery
// ---------------------------------------------------------------------------

/** Tool-name prefix exactly as the CLI builds it: non-alphanumerics become `_`, case is preserved ("claude.ai Gmail" → "claude_ai_Gmail"). */
function slug(name: string) {
  return name.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
}

type ServerSnapshot = Pick<McpServerStatus, "name" | "status" | "tools">;

/** Full gate-visible tool name for a connector tool, e.g. mcp__claude_ai_gmail__send_message. */
export function fullToolName(serverName: string, tool: string) {
  return `mcp__${slug(serverName)}__${tool}`;
}

function recordConnectors(servers: ServerSnapshot[]) {
  const db = getDb();
  for (const server of servers) {
    if (server.name === "relay") continue;
    const prefix = slug(server.name);
    const classified: ConnectorTool[] = (server.tools ?? []).map((t) => {
      const name = fullToolName(server.name, t.name);
      const c = applyAnnotations(classifyTool(name, {}), t.annotations);
      return { name, kind: c.kind, reversible: c.reversible, description: t.description ? truncate(t.description, 160) : undefined, annotations: t.annotations };
    });
    const status: ConnectorStatus = server.status === "connected" ? "connected" : server.status === "needs-auth" ? "needs_auth" : server.status === "failed" ? "failed" : server.status === "disabled" ? "disabled" : "pending";
    const displayName = server.name.replace(/^claude\.ai\s+/i, "");
    const id = `int-${prefix.toLowerCase()}`;
    const existing = db.select().from(integrations).where(eq(integrations.id, id)).get();
    const row: Integration = {
      id,
      workspaceId: WORKSPACE_ID,
      serverName: server.name,
      toolPrefix: prefix,
      displayName,
      provider: providerFor(server.name),
      status,
      tools: classified.length ? classified : (existing?.tools ?? []),
      lastSyncedAt: now(),
      canRead: classified.some((t) => t.kind === "read") || (existing?.canRead ?? false),
      canWrite: classified.some((t) => t.kind === "write") || (existing?.canWrite ?? false),
    };
    if (existing) db.update(integrations).set(row).where(eq(integrations.id, id)).run();
    else db.insert(integrations).values(row).run();
  }
}

/** Only pass `mcpServers` when there is something to pass; an empty object skips the CLI's connector wait. */
function userServersOption(extra?: Record<string, McpServerConfig>): Pick<Options, "mcpServers"> {
  const merged = { ...(extra ?? {}), ...loadUserMcpServers() };
  return Object.keys(merged).length ? { mcpServers: merged } : {};
}

/**
 * Poll the live status list until no connector is still `pending` or the timeout passes.
 * Claude.ai connectors attach asynchronously after init, so the init message alone is never complete.
 */
async function awaitConnectors(q: ReturnType<typeof query>, initial: ServerSnapshot[], timeoutMs: number): Promise<ServerSnapshot[]> {
  let servers: ServerSnapshot[] = initial;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const live = await q.mcpServerStatus();
      if (live.length) servers = live;
    } catch {
      /* process may have exited; keep last known */
    }
    const settled = servers.length > 0 && servers.every((s) => s.status !== "pending");
    if (settled) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  return servers;
}

/**
 * Discover connectors without running a model turn. The prompt is a stream held open so the Claude Code
 * process stays alive while connectors attach; once statuses settle we record them and abort.
 */
export async function syncConnectors(): Promise<{ ok: boolean; error?: string; count: number }> {
  const health = await checkCliHealth(true);
  if (!health.ok) return { ok: false, error: health.problem ?? AUTH_HINT, count: 0 };
  const controller = new AbortController();
  let count = 0;
  let credential = "unknown";
  let release: () => void = () => {};
  const hold = new Promise<void>((r) => (release = r));
  async function* heldPrompt() {
    yield { type: "user" as const, message: { role: "user" as const, content: "Reply with the single word OK." }, parent_tool_use_id: null, session_id: "" };
    await hold;
  }
  try {
    const q = query({
      prompt: heldPrompt(),
      options: {
        model: "claude-haiku-4-5",
        maxTurns: 1,
        permissionMode: "dontAsk",
        disallowedTools: DISALLOWED_BUILTINS,
        ...userServersOption(),
        settingSources: [],
        persistSession: false,
        cwd: agentCwd(),
        env: agentEnv(),
        abortController: controller,
      },
    });
    for await (const message of q) {
      if (message.type === "system" && message.subtype === "init") {
        credential = message.apiKeySource;
        const servers = await awaitConnectors(q, message.mcp_servers as ServerSnapshot[], 20_000);
        recordConnectors(servers);
        count = servers.filter((x) => x.name !== "relay").length;
        release();
        controller.abort();
        break;
      }
    }
    const connected = getDb().select().from(integrations).where(eq(integrations.status, "connected")).all().length;
    logActivity({ actorType: "relay", kind: "system", action: "Synced connectors", tool: null, result: `${count} connectors reported, ${connected} connected (credential: ${credential})` });
    return { ok: true, count, error: credential !== "none" ? `Claude Code is using an API key (${credential}); claude.ai connectors only load under the claude.ai login.` : undefined };
  } catch (e) {
    release();
    if (controller.signal.aborted) return { ok: true, count };
    const msg = String((e as Error)?.message ?? e);
    logActivity({ actorType: "relay", kind: "system", action: "Connector sync failed", tool: null, result: msg });
    return { ok: false, error: msg, count };
  }
}

// ---------------------------------------------------------------------------
// Executing an approved tool call
// ---------------------------------------------------------------------------

export async function executeApprovedToolCall(approval: Approval): Promise<{ ok: boolean; result: string; costUsd: number }> {
  if (approval.payload.kind !== "tool_call") return { ok: false, result: "Not a tool call", costUsd: 0 };
  const payload = approval.payload;
  const task = taskById(approval.taskId);
  const controller = new AbortController();
  let executed = false;
  let resultSummary = "";
  let costUsd = 0;
  let error: string | null = null;

  const gate: CanUseTool = async (toolName) => {
    if (toolName === payload.toolName && !executed) {
      executed = true;
      return { behavior: "allow", updatedInput: payload.input };
    }
    return { behavior: "deny", message: "Only the single approved tool call is permitted in this run. Stop and report.", interrupt: executed };
  };

  const prompt = [
    `Execute exactly one tool call and nothing else. Tool: ${payload.toolName}. Input (JSON):`,
    JSON.stringify(payload.input, null, 2),
    "Call it once with exactly this input. Then reply with one sentence describing the outcome. Do not call any other tool.",
  ].join("\n");

  try {
    const q = query({
      prompt,
      options: {
        model: settings().model,
        effort: "low",
        systemPrompt: { type: "custom", prompt: `You are Relay's executor. A human approved a single tool call. Perform it exactly as specified and report the result in one sentence. Approved by ${DEMO_USER.name}.` },
        permissionMode: "default",
        canUseTool: gate,
        disallowedTools: DISALLOWED_BUILTINS,
        ...userServersOption(),
        settingSources: [],
        persistSession: false,
        maxTurns: 3,
        cwd: agentCwd(),
        env: agentEnv(),
        abortController: controller,
      },
    });
    for await (const message of q) {
      if (message.type === "user" && Array.isArray(message.message.content)) {
        for (const block of message.message.content as ToolResultBlock[]) {
          if (block.type === "tool_result") resultSummary = (block.is_error ? "Error: " : "") + summarizeToolResult(block.content);
        }
      }
      if (message.type === "result") {
        costUsd = message.total_cost_usd ?? 0;
        if (message.subtype === "success" && !resultSummary) resultSummary = truncate(message.result ?? "", 280);
        if (message.subtype !== "success") error = `Executor stopped: ${message.subtype}`;
      }
    }
  } catch (e) {
    error = String((e as Error)?.message ?? e);
  }

  const ok = executed && !error && !/^Error:/.test(resultSummary);
  getDb()
    .update(toolCalls)
    .set({ decision: ok ? "executed" : "rejected", resultSummary: resultSummary || error })
    .where(payload.toolCallId ? eq(toolCalls.id, payload.toolCallId) : and(eq(toolCalls.taskId, task.id), eq(toolCalls.toolName, payload.toolName), eq(toolCalls.decision, "approval_required")))
    .run();
  touchTask(task.id, { costUsd: (task.costUsd ?? 0) + costUsd });
  return { ok, result: error ?? resultSummary ?? (executed ? "Executed" : "Tool was not called"), costUsd };
}

// ---------------------------------------------------------------------------
// Planning a monitor from a plain-language description
// ---------------------------------------------------------------------------

export type MonitorPlan = {
  name: string;
  source: string;
  condition: string;
  schedule: string;
  destination: string;
  /** One or two sentences: how the description was read and anything that was assumed. */
  rationale: string;
  /** Connectors a run would touch, with their current status in Relay. */
  connectors: { name: string; status: ConnectorStatus | "not_connected" }[];
  /** What the policy will do with the notice each run posts to the destination, decided with the live rules. */
  notice: { tool: string; decision: "allow" | "approve" | "deny"; reason: string };
  costUsd: number;
};

const PLANNER_BUDGET_USD = 0.25;

function closestSchedule(text: string): string {
  const t = text.toLowerCase();
  const exact = SCHEDULES.find((s) => s.toLowerCase() === t);
  if (exact) return exact;
  if (/15|quarter/.test(t)) return "Every 15 minutes";
  if (/hour/.test(t)) return "Every hour";
  if (/monday|week(ly)?\b/.test(t) && !/weekday/.test(t)) return "Every Monday at 8:00 AM";
  if (/weekday|work ?day|business day/.test(t)) return "Every weekday at 9:00 AM";
  if (/daily|every day|each day|morning/.test(t)) return "Every day at 8:00 AM";
  return SCHEDULES[0];
}

/** Which connector tool a notice to this destination would most likely use, so the policy can be previewed honestly. */
function noticeToolFor(destination: string, connectors: Integration[]): { tool: string; input: Record<string, unknown>; provider: string } {
  const d = destination.trim();
  const byProvider = (p: string) => connectors.find((c) => c.provider === p);
  if (/@/.test(d) || /\b(e-?mail|inbox)\b/i.test(d)) {
    const gmail = byProvider("gmail");
    const tool = gmail?.tools.find((t) => /send_message$/.test(t.name))?.name ?? "mcp__claude_ai_gmail__send_message";
    return { tool, input: { to: d.match(/[\w.+-]+@[\w.-]+\.\w+/)?.[0] ?? d }, provider: "gmail" };
  }
  if (/jira|issue|[A-Z]{2,10}-\d+/.test(d)) {
    const atl = byProvider("atlassian");
    const tool = atl?.tools.find((t) => /addComment|add_comment/i.test(t.name))?.name ?? "mcp__atlassian__addCommentToJiraIssue";
    return { tool, input: { issueKey: d.match(/[A-Z]{2,10}-\d+/)?.[0] ?? d }, provider: "atlassian" };
  }
  const slack = byProvider("slack");
  const tool = slack?.tools.find((t) => /send_message$/.test(t.name))?.name ?? "mcp__slack__slack_send_message";
  return { tool, input: { channel: d.match(/#[\w-]+/)?.[0] ?? d }, provider: "slack" };
}

/**
 * Turn a plain-language description ("every morning, tell me which emails older than two days still
 * need a reply, in Slack") into a monitor proposal. One model turn, no tools. The schedule is snapped to
 * the presets the scheduler understands and the policy preview is computed from the live rules, not by
 * the model. Nothing is saved; the caller shows the plan and the owner approves it.
 */
export async function planMonitorWithModel(input: { description: string; spaceName: string }): Promise<{ ok: true; plan: MonitorPlan } | { ok: false; error: string }> {
  const health = await checkCliHealth();
  if (!health.ok) return { ok: false, error: health.problem ?? AUTH_HINT };
  const db = getDb();
  const s = settings();
  const connectors = db.select().from(integrations).where(eq(integrations.workspaceId, WORKSPACE_ID)).all();
  const connectorList = connectors.length ? connectors.map((c) => `- ${c.displayName} (${c.status})`).join("\n") : "- none synced yet";

  const system = [
    `You plan recurring monitors for Relay, an approval-first personal ops agent working for ${DEMO_USER.name}. Today is ${new Date().toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" })}.`,
    "A monitor checks one source on a schedule and, when something matches, writes a Relay Page and posts a short notice to one destination.",
    "Reply with a single JSON object and nothing else, with these keys:",
    '  name: short imperative title, under 60 characters (e.g. "Emails waiting on me over 2 days")',
    "  source: the one connector or data source to check, named as the owner would (e.g. Gmail inbox, Google Calendar, Slack #ops, Jira project OPS)",
    "  condition: one sentence, concrete and checkable, describing what counts as a match",
    `  schedule: exactly one of ${SCHEDULES.map((x) => `"${x}"`).join(", ")}; pick the closest to what was asked`,
    '  destination: where the notice goes, e.g. "Slack DM to me", "#ops", or an email address',
    "  connectors: array of the connector names from the list below that a run would use",
    "  rationale: one or two sentences on how you read the request and anything you assumed",
    "Do not invent connectors that are not listed. If the description names a destination that needs a connector that is not connected, still use it and say so in the rationale.",
    "",
    "Connectors available to Relay:",
    connectorList,
  ].join("\n");

  const controller = new AbortController();
  let text = "";
  let costUsd = 0;
  try {
    const q = query({
      prompt: `Space: ${input.spaceName}\nDescription from the owner:\n${input.description.trim()}`,
      options: {
        model: s.model,
        effort: "low",
        systemPrompt: { type: "custom", prompt: system },
        permissionMode: "dontAsk",
        allowedTools: [],
        disallowedTools: DISALLOWED_BUILTINS,
        settingSources: [],
        persistSession: false,
        maxTurns: 1,
        maxBudgetUsd: PLANNER_BUDGET_USD,
        cwd: agentCwd(),
        env: agentEnv(),
        abortController: controller,
      },
    });
    for await (const message of q) {
      if (message.type === "assistant") {
        for (const block of message.message.content) if (block.type === "text") text += block.text;
      }
      if (message.type === "result") {
        costUsd = message.total_cost_usd ?? 0;
        if (message.subtype === "success" && !text) text = message.result ?? "";
        if (message.subtype !== "success") return { ok: false, error: explainFailure(`Planner stopped: ${message.subtype}`) };
      }
    }
  } catch (e) {
    return { ok: false, error: explainFailure(String((e as Error)?.message ?? e)) };
  }

  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return { ok: false, error: "Relay could not turn that description into a plan. Try adding what to check, how often, and where the result should go." };
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(json) as Record<string, unknown>;
  } catch {
    return { ok: false, error: "Relay's plan was not valid JSON. Try rephrasing the description." };
  }
  const str = (k: string, fallback = "") => (typeof raw[k] === "string" ? (raw[k] as string).trim() : fallback);
  const name = truncate(str("name") || truncate(input.description.trim(), 60), 72);
  const source = str("source") || "Gmail inbox";
  const condition = str("condition") || input.description.trim();
  const schedule = closestSchedule(str("schedule"));
  const destination = str("destination") || "Slack DM to me";
  const rationale = str("rationale");
  const wanted = Array.isArray(raw.connectors) ? (raw.connectors as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const connectorRows = wanted.map((w) => {
    const hit = connectors.find((c) => c.displayName.toLowerCase() === w.toLowerCase() || c.serverName.toLowerCase() === w.toLowerCase() || providerFor(c.serverName) === providerFor(w));
    return { name: hit?.displayName ?? w, status: hit ? hit.status : ("not_connected" as const) };
  });

  const notice = noticeToolFor(destination, connectors);
  const cls = classifyTool(notice.tool, notice.input);
  const verdict = decide(cls, { settings: s, rules: rules(), standingDestination: null });
  if (!connectorRows.some((c) => providerFor(c.name) === notice.provider)) {
    const hit = connectors.find((c) => c.provider === notice.provider);
    connectorRows.push({ name: hit?.displayName ?? humanizeProvider(notice.provider), status: hit ? hit.status : "not_connected" });
  }

  logActivity({ actorType: "relay", kind: "draft", action: "Planned monitor from description", tool: "monitors", result: `${name} · ${schedule} · ${destination}` });
  return { ok: true, plan: { name, source, condition, schedule, destination, rationale, connectors: connectorRows, notice: { tool: notice.tool, decision: verdict.decision, reason: verdict.reason }, costUsd } };
}

function humanizeProvider(p: string) {
  return p === "gmail" ? "Gmail" : p === "slack" ? "Slack" : p === "atlassian" ? "Atlassian" : p;
}

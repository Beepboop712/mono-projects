import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Bump when tables change. The DB is recreated (and re-seeded) on mismatch. */
export const SCHEMA_VERSION = 2;

export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  settings: text("settings", { mode: "json" }).$type<WorkspaceSettings>().notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  role: text("role").$type<"owner" | "admin" | "member" | "relay">().notNull(),
  avatarUrl: text("avatar_url").notNull(),
});

/** One row per MCP connector the Agent SDK reports (claude.ai connectors or servers added with `claude mcp add`). */
export const integrations = sqliteTable("integrations", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  /** Server name exactly as the SDK reports it, e.g. "claude.ai Gmail" or "slack". */
  serverName: text("server_name").notNull(),
  /** Tool prefix segment, e.g. "claude_ai_gmail" (used in mcp__<prefix>__<tool>). */
  toolPrefix: text("tool_prefix").notNull(),
  displayName: text("display_name").notNull(),
  provider: text("provider").$type<ProviderKey>().notNull(),
  status: text("status").$type<ConnectorStatus>().notNull(),
  tools: text("tools", { mode: "json" }).$type<ConnectorTool[]>().notNull(),
  lastSyncedAt: integer("last_synced_at", { mode: "timestamp_ms" }),
  canRead: integer("can_read", { mode: "boolean" }).notNull(),
  canWrite: integer("can_write", { mode: "boolean" }).notNull(),
});

export const spaces = sqliteTable("spaces", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull(),
  connectedIntegrationIds: text("connected_integration_ids", { mode: "json" }).$type<string[]>().notNull(),
  metrics: text("metrics", { mode: "json" }).$type<SpaceMetric[]>().notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  spaceId: text("space_id"),
  title: text("title").notNull(),
  request: text("request").notNull(),
  status: text("status").$type<TaskStatus>().notNull(),
  riskLevel: text("risk_level").$type<RiskLevel>().notNull(),
  confidence: integer("confidence").notNull(),
  riskNotes: text("risk_notes", { mode: "json" }).$type<string[]>().notNull(),
  sources: text("sources", { mode: "json" }).$type<string[]>().notNull(),
  /** Latest assistant narration (final answer once complete). */
  narration: text("narration").notNull(),
  error: text("error"),
  sessionId: text("session_id"),
  costUsd: real("cost_usd").notNull(),
  createdBy: text("created_by").notNull(),
  source: text("source").$type<TaskSource>().notNull(),
  channel: text("channel"),
  monitorId: text("monitor_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const taskSteps = sqliteTable("task_steps", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull(),
  position: integer("position").notNull(),
  label: text("label").notNull(),
  status: text("status").$type<StepStatus>().notNull(),
  tool: text("tool"),
  detail: text("detail").notNull(),
  requiresApproval: integer("requires_approval", { mode: "boolean" }).notNull(),
  toolUseId: text("tool_use_id"),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
});

export const toolCalls = sqliteTable("tool_calls", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull(),
  stepId: text("step_id"),
  toolName: text("tool_name").notNull(),
  server: text("server").notNull(),
  action: text("action").notNull(),
  kind: text("kind").$type<ToolKind>().notNull(),
  reversible: integer("reversible", { mode: "boolean" }).notNull(),
  destination: text("destination"),
  input: text("input", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  decision: text("decision").$type<ToolDecision>().notNull(),
  reason: text("reason").notNull(),
  resultSummary: text("result_summary"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const pages = sqliteTable("pages", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  spaceId: text("space_id"),
  taskId: text("task_id"),
  title: text("title").notNull(),
  type: text("type").$type<PageType>().notNull(),
  summary: text("summary").notNull(),
  content: text("content", { mode: "json" }).$type<PageBlock[]>().notNull(),
  citations: text("citations", { mode: "json" }).$type<Citation[]>().notNull(),
  history: text("history", { mode: "json" }).$type<PageHistoryEntry[]>().notNull(),
  status: text("status").$type<PageStatus>().notNull(),
  ownerId: text("owner_id").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const approvals = sqliteTable("approvals", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull(),
  proposedAction: text("proposed_action").notNull(),
  tool: text("tool").notNull(),
  rationale: text("rationale").notNull(),
  payload: text("payload", { mode: "json" }).$type<ApprovalPayload>().notNull(),
  status: text("status").$type<ApprovalStatus>().notNull(),
  reviewNote: text("review_note"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
  executedAt: integer("executed_at", { mode: "timestamp_ms" }),
  executionResult: text("execution_result"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const monitors = sqliteTable("monitors", {
  id: text("id").primaryKey(),
  spaceId: text("space_id").notNull(),
  taskId: text("task_id"),
  name: text("name").notNull(),
  source: text("source").notNull(),
  condition: text("condition").notNull(),
  /** Full instruction Relay runs on each execution. */
  prompt: text("prompt").notNull(),
  schedule: text("schedule").notNull(),
  destination: text("destination").notNull(),
  status: text("status").$type<MonitorStatus>().notNull(),
  /** Approved once; runs may write to `destination` without asking (irreversible actions still ask). */
  standingApproval: integer("standing_approval", { mode: "boolean" }).notNull(),
  lastRunAt: integer("last_run_at", { mode: "timestamp_ms" }),
  lastRunTaskId: text("last_run_task_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const memories = sqliteTable("memories", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  spaceId: text("space_id"),
  content: text("content").notNull(),
  sourceType: text("source_type").$type<MemorySource>().notNull(),
  sourceLabel: text("source_label").notNull(),
  sourceUrl: text("source_url").notNull(),
  confidence: integer("confidence").notNull(),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const policyRules = sqliteTable("policy_rules", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  /** Glob over the full tool name, e.g. `mcp__claude_ai_slack__send_*` or `*__delete_*`. */
  toolPattern: text("tool_pattern").notNull(),
  /** Optional glob over the extracted destination (channel, recipient, issue key). */
  destinationPattern: text("destination_pattern"),
  decision: text("decision").$type<RuleDecision>().notNull(),
  note: text("note").notNull(),
  source: text("source").$type<"user" | "learned" | "default">().notNull(),
  hits: integer("hits").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/**
 * Immutable snapshots of the policy (rules plus the approval settings). One row per change, so any
 * earlier version can be restored. Restoring records a new version rather than rewriting history.
 */
export const policyVersions = sqliteTable("policy_versions", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  version: integer("version").notNull(),
  snapshot: text("snapshot", { mode: "json" }).$type<PolicySnapshot>().notNull(),
  /** One line: what changed compared with the previous version. */
  summary: text("summary").notNull(),
  /** Specific changes, one per line item (rule added, decision changed, setting flipped). */
  changes: text("changes", { mode: "json" }).$type<string[]>().notNull(),
  actor: text("actor").notNull(),
  /** Set when this version was created by restoring an earlier one. */
  restoredFromVersion: integer("restored_from_version"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const activityEvents = sqliteTable("activity_events", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  taskId: text("task_id"),
  actorType: text("actor_type").$type<"user" | "relay">().notNull(),
  actorName: text("actor_name").notNull(),
  kind: text("kind").$type<ActivityKind>().notNull(),
  action: text("action").notNull(),
  tool: text("tool"),
  result: text("result").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  channel: text("channel").notNull(),
  authorType: text("author_type").$type<"user" | "relay" | "teammate">().notNull(),
  authorName: text("author_name").notNull(),
  body: text("body").notNull(),
  taskId: text("task_id"),
  pageId: text("page_id"),
  spaceId: text("space_id"),
  kind: text("kind").$type<MessageKind>().notNull(),
  reactions: text("reactions", { mode: "json" }).$type<Reaction[]>().notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

// ---- Shared types ----

export type ProviderKey = "slack" | "gmail" | "google_calendar" | "google_drive" | "atlassian" | "zoom" | "figma" | "notion" | "github" | "linear" | "other";
export type ConnectorStatus = "connected" | "needs_auth" | "failed" | "pending" | "disabled";
export type ToolAnnotations = { readOnly?: boolean; destructive?: boolean; openWorld?: boolean };
/** `name` is the full gate-visible name, e.g. mcp__claude_ai_gmail__send_message. */
export type ConnectorTool = { name: string; kind: ToolKind; reversible: boolean; description?: string; annotations?: ToolAnnotations };

export type TaskStatus = "draft" | "active" | "awaiting_approval" | "completed" | "failed";
export type TaskSource = "inbox" | "home" | "search" | "space" | "monitor";
export type StepStatus = "pending" | "running" | "completed" | "awaiting_approval" | "failed";
export type RiskLevel = "low" | "medium" | "high";
export type PageType = "tracker" | "brief" | "summary" | "report";
export type PageStatus = "draft" | "review" | "approved";
export type ApprovalStatus = "pending" | "approved" | "changes_requested" | "rejected";
export type MonitorStatus = "pending_approval" | "active" | "paused";
export type MemorySource = "slack" | "drive" | "notion" | "gmail" | "calendar" | "jira" | "confluence" | "zoom" | "figma" | "relay" | "web";
export type ActivityKind = "read" | "draft" | "proposed_write" | "approval" | "write" | "system";
export type MessageKind = "text" | "ack" | "result" | "notification";
export type ToolKind = "read" | "write" | "internal";
export type ToolDecision = "allowed" | "approval_required" | "denied" | "executed" | "rejected";
export type RuleDecision = "allow" | "approve" | "deny";

export type WorkspaceSettings = {
  /** all_writes: every write asks. tiered: reversible writes run, irreversible writes ask. */
  approvalPolicy: "all_writes" | "tiered";
  /** Approving a monitor is a standing approval for its destination. */
  standingApprovalsForMonitors: boolean;
  /** Track approved patterns and offer to turn them into allow rules. */
  learnRules: boolean;
  notifyOnApprovalNeeded: boolean;
  notifyOnTaskComplete: boolean;
  retentionDays: number;
  model: string;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
  /** Hard stop per task run, in USD. Undefined on workspaces created before this field existed; treated as 2. */
  maxBudgetUsd?: number;
  /**
   * When a write would run automatically but a fact in its payload (recipient, date, amount, identifier)
   * is not grounded in anything Relay read, ask instead. Undefined on older workspaces; treated as true.
   */
  lowConfidenceAsks?: boolean;
};

export const DEFAULT_MAX_BUDGET_USD = 2;

/** Facts below this confidence are flagged on the approval card and, with `lowConfidenceAsks`, force a human decision. */
export const LOW_CONFIDENCE_THRESHOLD = 60;

export type FactKind = "recipient" | "destination" | "date" | "amount" | "identifier" | "url";
export type FactEvidence = "request" | "tool_result" | "memory" | "partial" | "none";

/** One fact pulled from a proposed tool call's input, with how sure Relay is that it is right and why. */
export type FactCheck = {
  /** Input field the fact came from, e.g. `to` or `body`. */
  field: string;
  value: string;
  kind: FactKind;
  /** 0–100. */
  confidence: number;
  evidence: FactEvidence;
  /** Plain-language reason, e.g. "stated in your request" or "not found in anything Relay read this task". */
  note: string;
};

/** Everything the policy engine consults, frozen at one moment. Rules keep their ids so a restore is exact. */
export type PolicySnapshot = {
  approvalPolicy: WorkspaceSettings["approvalPolicy"];
  standingApprovalsForMonitors: boolean;
  learnRules: boolean;
  lowConfidenceAsks: boolean;
  rules: Array<Omit<PolicyRule, "createdAt"> & { createdAt: number }>;
};

export type SpaceMetric = { label: string; value: string; delta?: string; tone?: "neutral" | "good" | "warn" | "bad" };

export type Reaction = { emoji: string; count: number };

export type Citation = {
  id: string;
  sourceType: MemorySource;
  label: string;
  excerpt: string;
  url: string;
  date?: string;
};

export type PageHistoryEntry = { at: number; actor: string; action: string };

export type PageBlock =
  | { id: string; type: "heading"; text: string }
  | { id: string; type: "paragraph"; text: string }
  | { id: string; type: "callout"; tone: "info" | "warn" | "risk" | "good"; title: string; text: string }
  | { id: string; type: "bullets"; items: string[] }
  | { id: string; type: "metrics"; items: SpaceMetric[] }
  | { id: string; type: "table"; columns: string[]; rows: string[][] };

export type ToolCallPayload = {
  kind: "tool_call";
  toolName: string;
  server: string;
  action: string;
  input: Record<string, unknown>;
  summary: string;
  destination: string | null;
  reversible: boolean;
  /** Name of the string field in `input` that can be edited before approval, if any. */
  editableField: string | null;
  /** Exact audit row and timeline step this proposal belongs to. */
  toolCallId?: string;
  stepId?: string;
  /** Fact checks over the input, lowest confidence first. Absent on proposals made before this existed. */
  facts?: FactCheck[];
  /** True when a low-confidence fact is what routed this call to approval (it would otherwise have run). */
  escalatedByConfidence?: boolean;
};

export type ApprovalPayload =
  | ToolCallPayload
  | {
      kind: "monitor";
      monitorId: string;
      name: string;
      source: string;
      condition: string;
      schedule: string;
      destination: string;
    }
  | { kind: "page_publish"; pageId: string; title: string };

export type Workspace = typeof workspaces.$inferSelect;
export type User = typeof users.$inferSelect;
export type Integration = typeof integrations.$inferSelect;
export type Space = typeof spaces.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type TaskStep = typeof taskSteps.$inferSelect;
export type ToolCall = typeof toolCalls.$inferSelect;
export type Page = typeof pages.$inferSelect;
export type Approval = typeof approvals.$inferSelect;
export type Monitor = typeof monitors.$inferSelect;
export type Memory = typeof memories.$inferSelect;
export type PolicyRule = typeof policyRules.$inferSelect;
export type ActivityEvent = typeof activityEvents.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type PolicyVersion = typeof policyVersions.$inferSelect;

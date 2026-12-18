import type { PolicyRule, RuleDecision, ToolKind, WorkspaceSettings } from "@/lib/db/schema";

/**
 * Policy engine. Every tool call the agent attempts passes through `decide()`.
 *
 * Order of evaluation:
 *   1. Explicit rules (user or learned), most specific first.
 *   2. Standing approval for the running monitor's destination (reversible writes only).
 *   3. Tier defaults: reads run; irreversible writes ask; reversible writes depend on approvalPolicy;
 *      anything the classifier cannot place asks.
 */

export type ToolClass = {
  toolName: string;
  /** Server segment of an MCP tool (e.g. "claude_ai_gmail") or "builtin" / "relay". */
  server: string;
  /** Tool action name without the server prefix (e.g. "send_message"). */
  action: string;
  kind: ToolKind;
  reversible: boolean;
  /** False when no verb matched; `decide()` routes these to approval regardless of tier. */
  known: boolean;
  destination: string | null;
  summary: string;
  /** Field of the input a reviewer may edit before approving (message text, body, etc.). */
  editableField: string | null;
};

export type PolicyDecision = {
  decision: RuleDecision;
  reason: string;
  matchedRule: PolicyRule | null;
};

export type PolicyContext = {
  settings: WorkspaceSettings;
  rules: PolicyRule[];
  /** Destination the running monitor was approved for, if any. */
  standingDestination?: string | null;
};

// Verbs are matched against whole tokens of the action name (snake_case and camelCase are both split).
const READ_VERBS = new Set(["get", "list", "search", "read", "find", "fetch", "describe", "query", "lookup", "retrieve", "view", "download", "check", "show", "count", "suggest", "browse", "export", "summarize", "history", "status", "capabilities", "profile", "whoami", "info", "preview", "resolve", "inspect", "recordings", "transcript"]);
const IRREVERSIBLE_VERBS = new Set(["send", "reply", "forward", "transition", "publish", "invite", "respond", "accept", "decline", "approve", "reject", "merge", "deploy", "pay", "purchase", "trash", "untrash", "spam", "unmark", "notify", "share", "unshare", "submit", "cancel", "revoke", "transfer", "grant"]);
const DELETE_VERBS = new Set(["delete", "remove", "destroy", "purge", "archive", "close", "wipe", "clear"]);
const WRITE_VERBS = new Set(["create", "add", "update", "edit", "set", "move", "copy", "upload", "write", "draft", "label", "unlabel", "comment", "assign", "rename", "mark", "tag", "pin", "star", "modify", "schedule", "post", "put", "patch", "insert", "append", "apply", "link", "worklog", "save", "generate", "make", "new", "control", "reopen"]);

/** Write verbs that, combined with an object below, produce something other people receive. */
const CREATION_VERBS = new Set(["create", "schedule", "new", "make", "generate", "update", "modify", "edit", "set", "post", "add", "move"]);
/** Objects that make a creation verb irreversible, e.g. create_event (invites attendees), schedule_message, meeting_create. */
const IRREVERSIBLE_OBJECTS = new Set(["event", "message", "meeting", "email", "mail", "invite", "payment", "transition"]);
/** Objects that stay private even when "sent" in name, e.g. send_message_draft. */
const DRAFT_TOKENS = new Set(["draft", "drafts"]);

const EDITABLE_FIELDS = ["text", "message", "body", "content", "comment", "description", "html_body", "note", "summary", "markdown"];
const DESTINATION_FIELDS = ["channel", "channel_id", "channel_name", "to", "recipient", "recipients", "to_emails", "email", "attendees", "issueKey", "issue_key", "cloudId", "pageId", "page_id", "parent_id", "thread_ts", "user", "user_id", "calendar_id", "calendarId", "folder_id", "file_id", "fileId", "meeting_id", "project_key", "projectKey", "spaceKey", "space_key"];

const READ_ONLY_BUILTINS = new Set(["WebSearch", "WebFetch", "ToolSearch"]);

export function parseToolName(toolName: string): { server: string; action: string } {
  if (toolName.startsWith("mcp__")) {
    const rest = toolName.slice(5);
    const idx = rest.indexOf("__");
    if (idx > 0) return { server: rest.slice(0, idx), action: rest.slice(idx + 2) };
    return { server: rest, action: rest };
  }
  return { server: "builtin", action: toolName };
}

/** Split `slack_send_message`, `addCommentToJiraIssue`, `hub_create_file_from_content` into lowercase tokens. */
export function tokenize(action: string): string[] {
  return action
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function firstString(v: unknown): string | null {
  if (typeof v === "string" && v.trim()) return v.trim();
  if (Array.isArray(v)) {
    const s = v.find((x) => typeof x === "string" && x.trim());
    return typeof s === "string" ? s.trim() : null;
  }
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    for (const k of ["email", "id", "name", "address"]) if (typeof o[k] === "string") return String(o[k]);
  }
  return null;
}

export function extractDestination(input: Record<string, unknown>): string | null {
  for (const f of DESTINATION_FIELDS) {
    if (f in input) {
      const d = firstString(input[f]);
      if (d) return d;
    }
  }
  return null;
}

type Verdict = { kind: ToolKind; reversible: boolean; known: boolean };

/**
 * Decide what an action does from its name alone.
 * Precedence: drafts are reversible; deletes and irreversible verbs ask; a leading read verb wins over
 * write-ish nouns later in the name (so get_settings and list_drafts are reads); remaining write verbs are
 * reversible; anything unrecognized is unknown and asks.
 */
export function classifyAction(action: string): Verdict {
  const tokens = tokenize(action);
  if (tokens.length === 0) return { kind: "write", reversible: false, known: false };
  const has = (set: Set<string>) => tokens.some((t) => set.has(t));
  const isDraft = has(DRAFT_TOKENS);
  const first = tokens[0];

  // A leading read verb is authoritative unless the name also carries an explicit destructive verb.
  if (READ_VERBS.has(first) && !has(DELETE_VERBS) && !has(IRREVERSIBLE_VERBS)) return { kind: "read", reversible: true, known: true };

  if (has(DELETE_VERBS)) return { kind: "write", reversible: false, known: true };
  if (has(IRREVERSIBLE_VERBS) && !isDraft) return { kind: "write", reversible: false, known: true };
  if (isDraft) return { kind: "write", reversible: true, known: true };

  if (has(WRITE_VERBS)) {
    // create_event / schedule_message / meeting_create / update_event reach other people; treat as irreversible.
    // Tagging verbs (label, mark, pin, star) on those objects stay reversible.
    const reachesOthers = has(CREATION_VERBS) && has(IRREVERSIBLE_OBJECTS);
    return { kind: "write", reversible: !reachesOthers, known: true };
  }

  if (has(READ_VERBS)) return { kind: "read", reversible: true, known: true };
  return { kind: "write", reversible: false, known: false };
}

export function classifyTool(toolName: string, input: Record<string, unknown>): ToolClass {
  const { server, action } = parseToolName(toolName);
  const destination = extractDestination(input);
  const editableField = EDITABLE_FIELDS.find((f) => typeof input[f] === "string") ?? null;
  const base = { toolName, server, action, destination, editableField };

  if (server === "relay") {
    return { ...base, kind: "internal", reversible: true, known: true, summary: `Relay internal: ${humanize(action)}` };
  }
  if (server === "builtin") {
    if (READ_ONLY_BUILTINS.has(action)) {
      const label = action === "ToolSearch" ? "Look up available tools" : action === "WebSearch" ? "Web search" : "Fetch web page";
      return { ...base, kind: "read", reversible: true, known: true, summary: label };
    }
    // Anything else built in (Bash, Write, Edit...) is disallowed at the SDK level; treat as irreversible if it ever arrives.
    return { ...base, kind: "write", reversible: false, known: true, summary: `Built-in tool ${action}` };
  }

  const v = classifyAction(action);
  const where = humanizeServer(server);
  const dest = destination ? (v.kind === "write" && !v.reversible ? ` → ${destination}` : ` (${destination})`) : "";
  const summary = v.kind === "read" ? `${humanize(action)} from ${where}` : v.known ? `${humanize(action)} ${v.reversible ? "in" : "via"} ${where}${dest}` : `${humanize(action)} in ${where}${dest} (unrecognized action)`;
  return { ...base, ...v, summary };
}

/**
 * Connector-declared annotations outrank name heuristics: `readOnly` makes a tool a read,
 * `destructive` makes it irreversible. `openWorld` alone (talks to external systems) is informational.
 */
export function applyAnnotations(cls: ToolClass, ann: { readOnly?: boolean; destructive?: boolean; openWorld?: boolean } | undefined): ToolClass {
  if (!ann || cls.kind === "internal") return cls;
  if (ann.readOnly) return { ...cls, kind: "read", reversible: true, known: true, summary: `${humanize(cls.action)} from ${humanizeServer(cls.server)}` };
  if (ann.destructive) return { ...cls, kind: "write", reversible: false, known: true, summary: `${humanize(cls.action)} via ${humanizeServer(cls.server)}${cls.destination ? ` → ${cls.destination}` : ""}` };
  if (!cls.known) return { ...cls, known: true, kind: "write", reversible: !ann.openWorld, summary: `${humanize(cls.action)} ${ann.openWorld ? "via" : "in"} ${humanizeServer(cls.server)}${cls.destination ? ` → ${cls.destination}` : ""}` };
  return cls;
}

export function humanize(action: string) {
  return tokenize(action).join(" ").replace(/^\w/, (c) => c.toUpperCase());
}

export function humanizeServer(server: string) {
  return server
    .replace(/^claude_ai_/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Minimal glob: `*` matches any run of characters, `?` one character. Case-insensitive. */
export function globMatch(pattern: string, value: string) {
  const re = new RegExp(`^${pattern.split("*").map((p) => p.split("?").map(escapeRe).join(".")).join(".*")}$`, "i");
  return re.test(value);
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function specificity(rule: PolicyRule) {
  const literal = rule.toolPattern.replace(/[*?]/g, "").length + (rule.destinationPattern?.replace(/[*?]/g, "").length ?? 0);
  return literal + (rule.destinationPattern ? 50 : 0);
}

export function decide(cls: ToolClass, ctx: PolicyContext): PolicyDecision {
  if (cls.kind === "internal") return { decision: "allow", reason: "Relay internal tool", matchedRule: null };

  const matching = ctx.rules
    .filter((r) => globMatch(r.toolPattern, cls.toolName) || globMatch(r.toolPattern, `${cls.server}__${cls.action}`) || globMatch(r.toolPattern, cls.action))
    .filter((r) => !r.destinationPattern || (cls.destination !== null && globMatch(r.destinationPattern, cls.destination)))
    .sort((a, b) => specificity(b) - specificity(a));
  if (matching.length > 0) {
    const rule = matching[0];
    return { decision: rule.decision, reason: `Matched rule “${rule.toolPattern}${rule.destinationPattern ? ` → ${rule.destinationPattern}` : ""}”: ${rule.note || rule.decision}`, matchedRule: rule };
  }

  if (cls.kind === "read") return { decision: "allow", reason: "Read-only action", matchedRule: null };

  if (!cls.known) return { decision: "approve", reason: "Relay could not tell what this action does from its name, so it asks rather than guessing", matchedRule: null };

  if (!cls.reversible) return { decision: "approve", reason: "Irreversible or external-facing action always requires a human decision", matchedRule: null };

  if (ctx.standingDestination && cls.destination && cls.destination.toLowerCase() === ctx.standingDestination.toLowerCase()) {
    return { decision: "allow", reason: `Standing approval for monitor destination ${ctx.standingDestination}`, matchedRule: null };
  }

  if (ctx.settings.approvalPolicy === "tiered") return { decision: "allow", reason: "Reversible write; tiered policy runs these automatically and logs them", matchedRule: null };
  return { decision: "approve", reason: "Write action; policy requires approval for all writes", matchedRule: null };
}

export function riskFor(cls: ToolClass): "low" | "medium" | "high" {
  if (cls.kind !== "write") return "low";
  return cls.reversible && cls.known ? "medium" : "high";
}

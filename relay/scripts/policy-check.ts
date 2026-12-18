/**
 * Policy classifier regression check. Run from relay/: `npx tsx scripts/policy-check.ts`
 * Exits non-zero if any expectation fails.
 */
import { classifyTool, decide } from "../src/lib/engine/policy";
import type { PolicyRule, WorkspaceSettings } from "../src/lib/db/schema";

const tiered: WorkspaceSettings = { approvalPolicy: "tiered", standingApprovalsForMonitors: true, learnRules: true, notifyOnApprovalNeeded: true, notifyOnTaskComplete: true, retentionDays: 90, model: "claude-opus-5", effort: "high" };
const allWrites: WorkspaceSettings = { ...tiered, approvalPolicy: "all_writes" };

const now = new Date();
const defaultRules: PolicyRule[] = [
  { id: "r1", workspaceId: "w", toolPattern: "*send*", destinationPattern: null, decision: "approve", note: "", source: "default", hits: 0, createdAt: now },
  { id: "r2", workspaceId: "w", toolPattern: "*delete*", destinationPattern: null, decision: "approve", note: "", source: "default", hits: 0, createdAt: now },
  { id: "r3", workspaceId: "w", toolPattern: "*draft*", destinationPattern: null, decision: "allow", note: "", source: "default", hits: 0, createdAt: now },
  { id: "r4", workspaceId: "w", toolPattern: "mcp__relay__*", destinationPattern: null, decision: "allow", note: "", source: "default", hits: 0, createdAt: now },
];
const opsRule: PolicyRule = { id: "r5", workspaceId: "w", toolPattern: "mcp__slack__*send*", destinationPattern: "#ops", decision: "allow", note: "ops ok", source: "user", hits: 0, createdAt: now };

type Expect = { tool: string; input?: Record<string, unknown>; kind: "read" | "write" | "internal"; reversible?: boolean; tiered: "allow" | "approve" | "deny"; allWrites?: "allow" | "approve" | "deny"; rules?: PolicyRule[] };

const cases: Expect[] = [
  // Gmail connector (claude.ai naming)
  { tool: "mcp__claude_ai_gmail__search_threads", input: { query: "x" }, kind: "read", tiered: "allow", allWrites: "allow" },
  { tool: "mcp__claude_ai_gmail__get_message", kind: "read", tiered: "allow" },
  { tool: "mcp__claude_ai_gmail__list_drafts", kind: "read", tiered: "allow" },
  { tool: "mcp__claude_ai_gmail__get_settings", kind: "read", tiered: "allow" },
  { tool: "mcp__claude_ai_gmail__create_draft", input: { to: "a@b.com", body: "hi" }, kind: "write", reversible: true, tiered: "allow", allWrites: "allow" },
  { tool: "mcp__claude_ai_gmail__update_draft", kind: "write", reversible: true, tiered: "allow" },
  { tool: "mcp__claude_ai_gmail__send_message", input: { to: "a@b.com" }, kind: "write", reversible: false, tiered: "approve", allWrites: "approve" },
  { tool: "mcp__claude_ai_gmail__reply", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__claude_ai_gmail__forward", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__claude_ai_gmail__label_message", kind: "write", reversible: true, tiered: "allow", allWrites: "approve" },
  { tool: "mcp__claude_ai_gmail__unlabel_thread", kind: "write", reversible: true, tiered: "allow" },
  { tool: "mcp__claude_ai_gmail__trash_message", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__claude_ai_gmail__mark_thread_spam", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__claude_ai_gmail__delete_label", kind: "write", reversible: false, tiered: "approve" },
  // Slack
  { tool: "mcp__slack__slack_search_public", kind: "read", tiered: "allow" },
  { tool: "mcp__slack__slack_read_channel", kind: "read", tiered: "allow" },
  { tool: "mcp__slack__slack_read_user_profile", kind: "read", tiered: "allow" },
  { tool: "mcp__slack__slack_send_message", input: { channel: "#leadership", text: "x" }, kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__slack__slack_send_message", input: { channel: "#ops", text: "x" }, kind: "write", reversible: false, tiered: "allow", rules: [...defaultRules, opsRule] },
  { tool: "mcp__slack__slack_send_message_draft", input: { channel: "#ops", text: "x" }, kind: "write", reversible: true, tiered: "allow" },
  { tool: "mcp__slack__slack_schedule_message", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__slack__slack_create_canvas", kind: "write", reversible: true, tiered: "allow" },
  { tool: "mcp__slack__slack_update_canvas", kind: "write", reversible: true, tiered: "allow" },
  // Atlassian (camelCase)
  { tool: "mcp__atlassian__searchJiraIssuesUsingJql", kind: "read", tiered: "allow" },
  { tool: "mcp__atlassian__getConfluencePageDescendants", kind: "read", tiered: "allow" },
  { tool: "mcp__atlassian__getTransitionsForJiraIssue", kind: "read", tiered: "allow" },
  { tool: "mcp__atlassian__addCommentToJiraIssue", input: { issueKey: "OPS-1", comment: "c" }, kind: "write", reversible: true, tiered: "allow" },
  { tool: "mcp__atlassian__createJiraIssue", kind: "write", reversible: true, tiered: "allow" },
  { tool: "mcp__atlassian__editJiraIssue", kind: "write", reversible: true, tiered: "allow" },
  { tool: "mcp__atlassian__transitionJiraIssue", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__atlassian__updateConfluencePage", kind: "write", reversible: true, tiered: "allow" },
  // Google Calendar
  { tool: "mcp__claude_ai_google_calendar__list_events", kind: "read", tiered: "allow" },
  { tool: "mcp__claude_ai_google_calendar__suggest_time", kind: "read", tiered: "allow" },
  { tool: "mcp__claude_ai_google_calendar__create_event", input: { attendees: ["a@b.com"] }, kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__claude_ai_google_calendar__update_event", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__claude_ai_google_calendar__respond_to_event", kind: "write", reversible: false, tiered: "approve" },
  // Drive
  { tool: "mcp__claude_ai_google_drive__read_file_content", kind: "read", tiered: "allow" },
  { tool: "mcp__claude_ai_google_drive__get_file_permissions", kind: "read", tiered: "allow" },
  { tool: "mcp__claude_ai_google_drive__update_file", kind: "write", reversible: true, tiered: "allow" },
  { tool: "mcp__claude_ai_google_drive__share_file", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__claude_ai_google_drive__trash_file", kind: "write", reversible: false, tiered: "approve" },
  // Zoom
  { tool: "mcp__zoom__recordings_list", kind: "read", tiered: "allow" },
  { tool: "mcp__zoom__get_recording_resource", kind: "read", tiered: "allow" },
  { tool: "mcp__zoom__meeting_create", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__zoom__meeting_delete", kind: "write", reversible: false, tiered: "approve" },
  { tool: "mcp__zoom__in_meeting_control", kind: "write", reversible: true, tiered: "allow" },
  { tool: "mcp__zoom__hub_create_file_from_content", kind: "write", reversible: true, tiered: "allow" },
  // Figma
  { tool: "mcp__figma__get_design_context", kind: "read", tiered: "allow" },
  { tool: "mcp__figma__use_figma", kind: "write", tiered: "approve" }, // unknown verb → ask
  // Built-ins and Relay
  { tool: "WebSearch", kind: "read", tiered: "allow" },
  { tool: "ToolSearch", kind: "read", tiered: "allow" },
  { tool: "mcp__relay__create_page", kind: "internal", tiered: "allow" },
  { tool: "mcp__relay__save_memory", kind: "internal", tiered: "allow" },
];

let failures = 0;
for (const c of cases) {
  const cls = classifyTool(c.tool, c.input ?? {});
  const rules = c.rules ?? defaultRules;
  const d1 = decide(cls, { settings: tiered, rules, standingDestination: null }).decision;
  const d2 = c.allWrites ? decide(cls, { settings: allWrites, rules, standingDestination: null }).decision : null;
  const problems: string[] = [];
  if (cls.kind !== c.kind) problems.push(`kind ${cls.kind} != ${c.kind}`);
  if (c.reversible !== undefined && cls.reversible !== c.reversible) problems.push(`reversible ${cls.reversible} != ${c.reversible}`);
  if (d1 !== c.tiered) problems.push(`tiered ${d1} != ${c.tiered}`);
  if (d2 && d2 !== c.allWrites) problems.push(`all_writes ${d2} != ${c.allWrites}`);
  const status = problems.length ? "FAIL" : "ok  ";
  if (problems.length) failures++;
  console.log(`${status} ${c.tool.padEnd(52)} ${cls.kind}${cls.kind === "write" ? (cls.reversible ? "/rev" : "/IRR") : ""}${cls.known ? "" : "/unknown"} → ${d1}${problems.length ? "   " + problems.join("; ") : ""}`);
}

// Standing approval: reversible write to the monitor destination runs; irreversible still asks.
const standingOk = decide(classifyTool("mcp__slack__slack_create_canvas", { channel: "#ops" }), { settings: allWrites, rules: [], standingDestination: "#ops" }).decision === "allow";
const standingIrr = decide(classifyTool("mcp__slack__slack_send_message", { channel: "#ops" }), { settings: tiered, rules: [], standingDestination: "#ops" }).decision === "approve";
if (!standingOk || !standingIrr) {
  failures++;
  console.log(`FAIL standing approval semantics (reversible=${standingOk}, irreversible asks=${standingIrr})`);
} else console.log("ok   standing approval semantics");

console.log(failures ? `\n${failures} failure(s)` : "\nall policy checks passed");
process.exit(failures ? 1 : 0);

import type { PageStatus, PageType, ProviderKey, RiskLevel, TaskStatus } from "@/lib/db/schema";

export const WORKSPACE_ID = "ws-personal";

export const DEMO_USER = {
  id: "user-owner",
  name: process.env.RELAY_USER_NAME ?? "Joe",
  title: "Workspace owner",
  email: process.env.RELAY_USER_EMAIL ?? "you@example.com",
};

/** The single conversation channel with Relay. */
export const RELAY_CHANNEL = "relay";

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  draft: "Draft",
  active: "Active",
  awaiting_approval: "Awaiting approval",
  completed: "Completed",
  failed: "Failed",
};

export const PAGE_STATUS_LABEL: Record<PageStatus, string> = {
  draft: "Draft",
  review: "In review",
  approved: "Approved",
};

export const PAGE_TYPE_LABEL: Record<PageType, string> = {
  tracker: "Tracker",
  brief: "Brief",
  summary: "Summary",
  report: "Report",
};

export const RISK_LABEL: Record<RiskLevel, string> = {
  low: "Low risk",
  medium: "Medium risk",
  high: "High risk",
};

export const PROVIDER_META: Record<ProviderKey, { name: string; color: string; short: string; description: string }> = {
  slack: { name: "Slack", color: "#611F69", short: "Sl", description: "Channels, threads, search, messages" },
  gmail: { name: "Gmail", color: "#D93025", short: "Gm", description: "Threads, drafts, sending, labels" },
  google_calendar: { name: "Google Calendar", color: "#1A73E8", short: "Gc", description: "Events, availability, invites" },
  google_drive: { name: "Google Drive", color: "#1FA463", short: "Gd", description: "Documents and files" },
  atlassian: { name: "Atlassian", color: "#0052CC", short: "At", description: "Jira issues and Confluence pages" },
  zoom: { name: "Zoom", color: "#2D8CFF", short: "Zm", description: "Meetings, recordings, notes" },
  figma: { name: "Figma", color: "#A259FF", short: "Fg", description: "Files, designs, comments" },
  notion: { name: "Notion", color: "#37352F", short: "No", description: "Wiki pages and databases" },
  github: { name: "GitHub", color: "#24292F", short: "Gh", description: "Repositories, issues, pull requests" },
  linear: { name: "Linear", color: "#5E6AD2", short: "Li", description: "Issues and projects" },
  other: { name: "Connector", color: "#64748B", short: "Mc", description: "MCP server" },
};

/** Map an SDK server name or tool prefix to a provider for icons and copy. */
export function providerFor(serverName: string): ProviderKey {
  const s = serverName.toLowerCase();
  if (s.includes("slack")) return "slack";
  if (s.includes("gmail") || s.includes("mail")) return "gmail";
  if (s.includes("calendar")) return "google_calendar";
  if (s.includes("drive")) return "google_drive";
  if (s.includes("atlassian") || s.includes("jira") || s.includes("confluence")) return "atlassian";
  if (s.includes("zoom")) return "zoom";
  if (s.includes("figma")) return "figma";
  if (s.includes("notion")) return "notion";
  if (s.includes("github")) return "github";
  if (s.includes("linear")) return "linear";
  return "other";
}

export const TOOL_LABEL: Record<string, string> = {
  relay: "Relay",
  pages: "Relay Pages",
  spaces: "Relay Spaces",
  monitors: "Relay Monitors",
  memory: "Relay memory",
  policy: "Relay policy",
  websearch: "Web search",
  webfetch: "Web fetch",
  toolsearch: "Tool search",
};

export const SUGGESTED_PROMPTS = [
  "Summarize what needs my attention in email from the last 24 hours",
  "What's on my calendar tomorrow, and what should I prepare for each meeting?",
  "Find the most recent Slack thread about our supplier decision and summarize it",
  "List my open Jira issues due this week with a one-line status each",
  "Draft a reply to the latest email from my manager (do not send)",
];

export const SUGGESTED_QUESTIONS = [
  "What did we decide in the last leadership thread?",
  "Which of my emails this week still need a reply?",
  "What meetings do I have with external people next week?",
  "Which Jira issues assigned to me are blocked?",
];

/** Recommended remote MCP servers and how to add them from an interactive `claude` terminal. */
export const CONNECTOR_SETUP: { provider: ProviderKey; name: string; via: "claude_ai" | "mcp_add"; url?: string; note: string }[] = [
  { provider: "gmail", name: "Gmail", via: "claude_ai", note: "Anthropic-hosted. Connect it at claude.ai/customize/connectors with the same account the claude CLI is signed in to." },
  { provider: "google_calendar", name: "Google Calendar", via: "claude_ai", note: "Anthropic-hosted. Connect at claude.ai/customize/connectors." },
  { provider: "google_drive", name: "Google Drive", via: "claude_ai", note: "Connect at claude.ai/customize/connectors." },
  { provider: "slack", name: "Slack", via: "mcp_add", url: "https://mcp.slack.com/mcp", note: "Your Slack workspace admin must approve the Slack MCP app before login succeeds." },
  { provider: "atlassian", name: "Atlassian", via: "mcp_add", url: "https://mcp.atlassian.com/v2/mcp", note: "Covers Jira and Confluence." },
  { provider: "zoom", name: "Zoom", via: "mcp_add", url: "https://mcp.zoom.us/mcp/zoom/streamable", note: "Meetings, recordings, and notes." },
  { provider: "figma", name: "Figma", via: "mcp_add", url: "https://mcp.figma.com/mcp", note: "Files and design context." },
];

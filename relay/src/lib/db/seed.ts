import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { DEMO_USER, RELAY_CHANNEL, WORKSPACE_ID } from "@/lib/constants";

type Db = BetterSQLite3Database<typeof schema>;

/** Minimal personal workspace. No synthetic business data; connectors are discovered at runtime. */
export function seedDatabase(db: Db) {
  const now = new Date();

  db.insert(schema.workspaces)
    .values({
      id: WORKSPACE_ID,
      name: `${DEMO_USER.name}'s workspace`,
      settings: {
        approvalPolicy: "tiered",
        standingApprovalsForMonitors: true,
        learnRules: true,
        notifyOnApprovalNeeded: true,
        notifyOnTaskComplete: true,
        retentionDays: 90,
        model: process.env.RELAY_MODEL ?? "claude-opus-5",
        effort: (process.env.RELAY_EFFORT as schema.WorkspaceSettings["effort"]) ?? "high",
        maxBudgetUsd: schema.DEFAULT_MAX_BUDGET_USD,
      },
      createdAt: now,
    })
    .run();

  db.insert(schema.users)
    .values([
      { id: DEMO_USER.id, workspaceId: WORKSPACE_ID, name: DEMO_USER.name, email: DEMO_USER.email, role: "owner", avatarUrl: "" },
      { id: "user-relay", workspaceId: WORKSPACE_ID, name: "Relay", email: "relay@local", role: "relay", avatarUrl: "" },
    ])
    .run();

  db.insert(schema.spaces)
    .values({
      id: "space-general",
      workspaceId: WORKSPACE_ID,
      name: "General",
      description: "Default space for work that doesn't belong to a specific operational area yet.",
      icon: "layout-grid",
      connectedIntegrationIds: [],
      metrics: [],
      createdAt: now,
    })
    .run();

  db.insert(schema.policyRules)
    .values([
      { id: "rule-send", workspaceId: WORKSPACE_ID, toolPattern: "*send*", destinationPattern: null, decision: "approve", note: "Anything that sends a message or email waits for a human.", source: "default", hits: 0, createdAt: now },
      { id: "rule-delete", workspaceId: WORKSPACE_ID, toolPattern: "*delete*", destinationPattern: null, decision: "approve", note: "Deletions are irreversible.", source: "default", hits: 0, createdAt: now },
      { id: "rule-draft", workspaceId: WORKSPACE_ID, toolPattern: "*draft*", destinationPattern: null, decision: "allow", note: "Drafts are private and reversible; Relay may create them freely.", source: "default", hits: 0, createdAt: now },
      { id: "rule-relay", workspaceId: WORKSPACE_ID, toolPattern: "mcp__relay__*", destinationPattern: null, decision: "allow", note: "Relay's own Pages and memory tools.", source: "default", hits: 0, createdAt: now },
    ])
    .run();

  db.insert(schema.memories)
    .values({
      id: "mem-policy",
      workspaceId: WORKSPACE_ID,
      spaceId: null,
      content: "Relay operating policy: reads run freely, reversible writes run and are logged, irreversible or external-facing writes (sending email or messages, deletions, calendar invites) always wait for approval.",
      sourceType: "relay",
      sourceLabel: "Relay operating policy",
      sourceUrl: "/settings",
      confidence: 100,
      tags: ["policy", "approval"],
      createdAt: now,
    })
    .run();

  db.insert(schema.messages)
    .values({
      id: "msg-welcome",
      channel: RELAY_CHANNEL,
      authorType: "relay",
      authorName: "Relay",
      body: `Hi ${DEMO_USER.name}. I'm connected to your Claude account's tools. Ask me to research, draft, track, or monitor anything across your email, calendar, Slack, Jira, Drive, Zoom, or Figma. I'll read freely, take reversible actions on my own, and stop for your approval before anything irreversible. Check [Integrations](/integrations) to see which connectors are ready.`,
      taskId: null,
      pageId: null,
      spaceId: null,
      kind: "text",
      reactions: [],
      createdAt: now,
    })
    .run();

  db.insert(schema.activityEvents)
    .values({
      id: "act-init",
      workspaceId: WORKSPACE_ID,
      taskId: null,
      actorType: "relay",
      actorName: "Relay",
      kind: "system",
      action: "Workspace initialized",
      tool: null,
      result: "Tiered approval policy with four default rules",
      createdAt: now,
    })
    .run();
}

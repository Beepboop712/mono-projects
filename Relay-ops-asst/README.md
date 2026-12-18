# Relay

Relay is a personal, approval-first operations teammate. You assign work in a chat-style Inbox; Relay runs the Claude Agent SDK against the MCP connectors on your Claude account (Gmail, Google Calendar, Google Drive, Slack, Atlassian, Zoom, Figma, and anything else you add), files results as reviewable Pages, remembers durable facts, and stops for your approval before anything irreversible.

Everything runs locally: Next.js 15, SQLite, and the Agent SDK. There is no hosted service, no API key, and no data leaves your machine except through the tools you already connected to Claude.

## Requirements

- Node 20+ and the `claude` CLI signed in with your claude.ai account (`claude auth status` should show `authMethod: claude.ai`). Connectors from claude.ai are only available under that login, not an API key.
- Connectors set up as described on the Integrations page inside the app (or below).

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The database is created at `data/relay.db` on first request. Go to **Integrations → Sync connectors** to discover what your login exposes.

## Connect your tools

Anthropic-hosted connectors (Gmail, Google Calendar, Google Drive) are connected at https://claude.ai/customize/connectors using the same account the CLI uses, then appear automatically. If they still show “needs sign-in”, try `claude mcp login "claude.ai Gmail"`.

Official remote MCP servers for the others are added once at user scope:

```bash
claude mcp add --transport http --scope user slack https://mcp.slack.com/mcp
claude mcp login slack

claude mcp add --transport http --scope user atlassian https://mcp.atlassian.com/v2/mcp
claude mcp login atlassian

claude mcp add --transport http --scope user zoom https://mcp.zoom.us/mcp/zoom/streamable
claude mcp login zoom

claude mcp add --transport http --scope user figma https://mcp.figma.com/mcp
claude mcp login figma
```

Slack requires your workspace admin to approve the Slack MCP app. Relay reads user-scoped servers from `~/.claude.json` and reuses the tokens the CLI stored.

## How approvals work

Every tool call the agent attempts passes through the policy engine in `src/lib/engine/policy.ts`:

1. **Explicit rules** (Settings → Rules) match the tool name and optionally the destination. Most specific wins.
2. **Standing approvals**: an approved monitor may write to its own destination without asking.
3. **Tier defaults**: reads run; irreversible writes (send, reply, delete, invite, transition) always ask; reversible writes run under the tiered policy or ask under “all writes”.

Gated calls become Approvals on the work item. Approving executes exactly the proposed tool call, once, through a locked-down executor run. Request changes re-runs the task with your note. Patterns you approve repeatedly are offered as allow rules.

## Layout

- `src/lib/engine/live.ts` — Agent SDK runner, `canUseTool` policy gate, in-process `create_page` / `save_memory` tools, connector discovery, approved-call executor.
- `src/lib/engine/policy.ts` — tool classification and decision logic.
- `src/lib/engine/monitors.ts` and `src/lib/scheduler.ts` — scheduled monitor runs (started from `src/instrumentation.ts`).
- `src/lib/actions.ts` — server actions; `src/lib/queries.ts` — reads.
- `src/lib/db` — Drizzle schema, SQLite bootstrap (recreated on schema version change), minimal seed.

## Notes

- Model and effort are set in Settings → Engine (defaults: `claude-opus-5`, `high`). Costs per run are shown on each work item.
- Relay never gets Bash, filesystem, or code tools; only connectors, web search, and its own Pages and memory tools.
- `data/` is git-ignored. Delete `data/relay.db` to start over, or use Settings → Reset workspace.

## Checks

```bash
npm run check
```

Runs the type check, lint, the policy classifier regression (`scripts/policy-check.ts`, representative connector tool names and standing-approval semantics) and the scheduler regression (`scripts/scheduler-check.ts`). Each is also available as `npm run typecheck`, `check:policy`, `check:scheduler`. See `CHANGELOG.md` for the improvement log.

## When Relay says it can't reach Claude

Relay checks the `claude` CLI login before every run and on Home and Integrations. Fix is always the same: open a terminal, run `claude`, choose your claude.ai account. An API key login is not enough, because connectors only load under the claude.ai login.

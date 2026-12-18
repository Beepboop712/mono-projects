# Relay Ops Assistant

A personal, approval-first operations teammate that runs locally. You assign work in a chat-style Inbox, and Relay uses your claude.ai connectors to do it, then stops for your approval before anything irreversible. Built with Next.js, SQLite, and the Claude Agent SDK.

## Features

- Chat-style Inbox for assigning tasks, with each task tracked as a work item and timeline
- Uses the connectors on your Claude account: Gmail, Google Calendar, Google Drive, Slack, Atlassian, Zoom, Figma, and more
- Approval-first policy engine: reads run, irreversible writes (send, reply, delete, invite, transition) always ask
- Approving runs exactly the proposed tool call, once. Request changes re-runs the task with your note
- Results filed as reviewable Pages, and durable facts saved as memory
- Scheduled monitors with standing approvals for their own destination
- Monitors from a plain-language description: Relay proposes the monitor, lists the connectors a run would touch, and shows what the policy will do with each notice before anything is saved
- Fact confidence on proposed writes: recipients, dates, amounts, identifiers and links are scored against what Relay actually read; a write that would have run on its own asks instead when a fact is ungrounded
- Policy versions with one-click restore, so rules can be loosened and undone safely
- Audit page: what Relay did on your behalf, under which rule, with what result, exportable as CSV
- No hosted service and no API key: data leaves your machine only through the tools you connected

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript
- **Agent:** Claude Agent SDK and MCP SDK
- **Database:** SQLite (better-sqlite3) with Drizzle ORM
- **UI:** Tailwind CSS 4, shadcn/ui, Base UI, Recharts, Sonner
- **State and forms:** Zustand, React Hook Form, Zod
- **Tooling:** ESLint, tsx regression scripts

## Getting Started

Requires Node 20+ and the `claude` CLI signed in with your claude.ai account (`claude auth status` should show `authMethod: claude.ai`). Connectors load only under that login, not under an API key.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The database is created at `data/relay.db` on first request. Go to **Integrations, then Sync connectors** to discover what your login exposes.

### Connect your tools

Gmail, Google Calendar, and Google Drive are connected at https://claude.ai/customize/connectors and appear automatically. Other servers are added once at user scope:

```bash
claude mcp add --transport http --scope user slack https://mcp.slack.com/mcp
claude mcp login slack
```

The same pattern works for Atlassian (`https://mcp.atlassian.com/v2/mcp`), Zoom (`https://mcp.zoom.us/mcp/zoom/streamable`), and Figma (`https://mcp.figma.com/mcp`). Slack requires your workspace admin to approve the Slack MCP app.

### Quality checks

```bash
npm run check           # typecheck, lint, policy, scheduler and fact-confidence regressions
npm run build           # production build
```

Copy `.env.example` to `.env.local` to change the model or database path. Do not set `ANTHROPIC_API_KEY`, because it stops Claude from loading your connectors.

## Project Structure

```
src/
├─ app/
│  ├─ (app)/           # inbox, work, pages, spaces, activity, audit, integrations, settings
│  └─ welcome/         # first-run page
├─ components/         # ui, shell, inbox, work, pages, spaces, settings, audit, relay
└─ lib/
   ├─ engine/
   │  ├─ live.ts       # Agent SDK runner, approval gate, connector discovery
   │  ├─ policy.ts     # tool classification and decisions
   │  ├─ confidence.ts # fact extraction and grounding scores for proposed writes
   │  ├─ policy-versions.ts # policy snapshots, diffs, restore
   │  ├─ monitors.ts   # scheduled monitor runs
   │  ├─ health.ts, retention.ts
   ├─ db/              # Drizzle schema, SQLite bootstrap, seed
   ├─ actions.ts       # server actions
   ├─ audit.ts         # audit timeline model
   ├─ queries.ts       # reads
   └─ scheduler.ts     # monitor scheduler
scripts/               # policy, scheduler and confidence regression checks
```

## Approval Logic

Every tool call the agent attempts passes through `src/lib/engine/policy.ts`:

- **Explicit rules** (Settings, then Rules) match the tool name and optionally the destination. The most specific rule wins.
- **Standing approvals** let an approved monitor write to its own destination without asking.
- **Tier defaults:** reads run. Irreversible writes always ask. Reversible writes run under the tiered policy or ask under "all writes".
- Tool names with an unrecognized verb always ask.
- **Fact confidence:** before a write runs on its own, the recipients, dates, amounts, identifiers and links in its payload are checked against your request, the tool results of the run, and memory. A fact found nowhere scores low; under 60% the write waits for you (Settings, then "Low-confidence facts ask"). Deterministic, no extra model call.
- Patterns you approve repeatedly are offered as allow rules.
- Every rule or approval-setting change is saved as a numbered policy version (Settings, then Policy history). Restore any earlier one; the restore is recorded as a new version.
- The Audit page shows each write with how it was decided (rule, tier, standing approval, irreversible, low confidence, or your own click), its outcome and its work item, with policy versions inline.

## Notes

- Model and effort are set in Settings, then Engine (defaults: `claude-opus-5`, `high`). Cost per run is shown on each work item.
- Relay never gets shell, filesystem, or code tools. It has only connectors, web search, and its own Pages and memory tools.
- `data/` is git-ignored. Delete `data/relay.db` to start over, or use Settings, then Reset workspace.
- If Relay cannot reach Claude, run `claude` in a terminal and choose your claude.ai account.
- See [CHANGELOG.md](CHANGELOG.md) for the improvement log.

## License

No license has been chosen yet.

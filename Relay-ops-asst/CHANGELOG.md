# Changelog

Entries are appended by improvement iterations. Newest at the bottom.

## 2026-10-22 · Iteration 1 · Policy classifier correctness

- Tool actions are now tokenized (snake_case and camelCase) and verbs matched against whole tokens instead of substrings. `get_settings`, `list_drafts`, and `getConfluencePageDescendants` are reads; previously substring matches on `set`, `new`, or `page` misclassified them as writes.
- A leading read verb is authoritative unless the name also carries a destructive verb.
- Reversible write verbs followed by an object that reaches other people (`create_event`, `schedule_message`, `meeting_create`) are classified irreversible.
- Actions whose verb is unrecognized are marked `known: false` and always ask, instead of being treated as reversible writes that the tiered policy would run automatically.
- Added `scripts/policy-check.ts`, a regression check over 50 representative connector tool names plus standing-approval semantics. Run with `npx tsx scripts/policy-check.ts`.

## 2026-10-22 · Iteration 2 · Recover tasks interrupted by a restart

- On server start, tasks still marked `active` with no agent behind them are settled: if they have pending approvals they become `awaiting_approval`, otherwise `failed` with a retry hint. Running steps are marked failed, an Activity event is logged, and Relay posts an "Interrupted" note in the conversation. Previously such tasks stayed `active` forever and the Inbox kept showing "Working".

## 2026-10-22 · Iteration 3 · Exact approval bookkeeping

- Each gated proposal now records the ids of its audit row and timeline step in the approval payload. Approve, request changes, and reject update those exact rows instead of matching by tool name or step label, which was ambiguous when a task proposed the same tool more than once.
- Rejecting a proposal marks its audit row `rejected` with the reviewer's note.

## 2026-10-22 · Iteration 4 · Retention enforced; no stacked monitor runs

- The "Keep activity for N days" setting is now enforced once a day by the scheduler: activity events older than the window are deleted, and tool-call audit rows for tasks finished before the window are removed. Tasks, Pages, approvals, memories, and rules are never pruned. Each prune is itself logged.
- A scheduled monitor whose previous run is still executing is skipped until the next tick, so hourly monitors cannot stack overlapping agent runs.

## 2026-10-22 · Iteration 5 · Live refresh on Home and Work

- Home and the Work list now re-fetch every 3 seconds while any task is active (only when the tab is visible), so progress, new approvals, and completions appear without a manual reload. The work-item page already did this.

## 2026-10-22 · Iteration 6 · Gate attaches to the real timeline step

- When a tool call is gated, the policy gate now converts the step the assistant's tool_use already created into the `awaiting_approval` step, instead of inserting a second step and deleting the placeholder by regex-matching the denial text. Blocked calls mark that step `failed` with the policy reason.
- Allowed calls now link their audit row to the step as well, so the tool result summary is recorded on the audit row (previously the link was always null and the summary was never saved).
- The result handler decides by step status rather than by matching strings in the tool result.

## 2026-10-22 · Iteration 7 · Actionable failure messages

- Raw Agent SDK failures are translated into instructions: an expired claude.ai sign-in, a missing `claude` CLI, and rate limits each get a specific message instead of the SDK's internal error text. The SDK result's `errors` array is used when present.
- Home shows a banner with the sign-in fix when the most recent run failed on authentication, linking to the work item to retry. Found by a live run during this loop: the CLI's claude.ai session on this Mac had expired since September and Relay's only signal was a one-line error on the task.
- A failed run no longer copies the raw error into "Relay's summary"; the summary shows only what the agent actually said.

## 2026-10-22 · Round 2, iteration 1 · CLI sign-in checked up front

- New `src/lib/engine/health.ts` runs `claude --version` and `claude auth status` (cached 60s) and distinguishes signed in with claude.ai, signed in with an API key (connectors will not load), signed out, and CLI missing, each with a specific instruction.
- Tasks fail immediately with that instruction instead of spawning the agent and surfacing an opaque OAuth error; the conversation gets a "Can't start" note.
- Connector sync refuses to run while the CLI is not ready and returns the instruction.
- Home shows the live CLI problem (not only the last failed task). Integrations shows a status line with the signed-in account and CLI version.

## 2026-10-22 · Round 2, iteration 2 · Per-task budget cap

- Each agent run now carries a hard USD budget (`maxBudgetUsd`, default $2.00) passed to the Agent SDK. Settings → Engine exposes it. A capped run reports exactly why it stopped and that completed work is kept; the max-turns stop gets a similarly specific message.

## 2026-10-22 · Round 2, iteration 3 · Policy tester in Settings

- Settings → Rules gains a "Test the policy" panel: enter a tool name and optional destination and see the classification (read, reversible or irreversible write, unrecognized), the decision, the reason, and which rule matched. Backed by a side-effect-free `simulatePolicy` server action that uses the same classifier and rule set as the live gate.

## 2026-10-22 · Round 2, iteration 4 · Scheduler regression check and `npm run check`

- Added `scripts/scheduler-check.ts` covering every schedule preset (weekday/weekend, already-ran-today, Friday→Monday carry, hourly and 15-minute intervals, unknown strings never fire). All 14 cases pass against the existing logic.
- `npm run check` runs type check, lint, the policy check, and the scheduler check in one command; `npm run typecheck`, `check:policy`, and `check:scheduler` are available individually.

## 2026-10-22 · Round 2, iteration 5 · Memory de-duplication; fail-fast verified live

- `save_memory` now compares the new fact against existing memories (word-set similarity ≥ 0.75) and refreshes the existing row (content, merged tags, max confidence, new source) instead of inserting a near-twin. Logged as "Refreshed memory".
- Verified live with the CLI signed out: a new Inbox task fails within seconds with the sign-in instruction and posts a "Can't start" note, instead of spawning the agent and returning an opaque OAuth error.

## 2026-10-22 · Round 2, iteration 6 · Approvals refuse to execute without a working login

- The approval card shows why execution is impossible (CLI signed out, API key active, CLI missing) and disables "Approve and execute" for tool calls, so a proposal is never marked approved and then fails to run.
- `approveAction` enforces the same check server-side before touching the approval row.

## 2026-10-22 · Post-loop fix · Connector discovery actually works

- Found with the CLI finally signed in: the init message lists claude.ai connectors with no tools and often no status, and they attach over the next few seconds. The old sync asked a one-turn question, read status once, and the process had exited by the time it polled, so every connector recorded as needs-sign-in or pending.
- Sync now holds the prompt stream open, polls `mcpServerStatus()` until nothing is pending (up to 20s), records, and aborts. Each connector's tool list now comes from the SDK status object, including the connector's own `readOnly` / `destructive` / `openWorld` annotations, instead of being reconstructed from the init tool-name list.
- Those annotations override the name heuristics in the policy gate and in the Integrations cards: a tool the connector declares `readOnly` is a read, one declared `destructive` is irreversible, regardless of its name.
- Verified live after the CLI was signed in: a real Gmail task ran two reads (allowed), created a draft (allowed by the drafts rule), and stopped on `send_message` with a pending approval showing the exact payload. Cost $0.61. First end-to-end confirmation of the approval gate on a live connector.
- Tool-name prefixes now preserve case to match the CLI (`mcp__claude_ai_Gmail__…`), so connector annotations line up with the names the gate sees. Connector row ids stay lowercase.
- 2026-10-23: approve→execute verified live. Approving the gated `send_message` ran the locked-down executor, which made exactly one tool call; Gmail returned the sent message id and `SENT` label, recorded on the approval, the audit row, the timeline step, and Activity. Executor cost $0.19 on top of the $0.61 run.

## 2026-12-18 · Iteration 8 · Describe a monitor, fact confidence, policy versions, Audit

Prompted by a comparison with Feathery's "describe it, review it, approve it" workflow. Four additions, all approval-first.

- **Monitors from plain language.** Create monitor opens with a description box. One model turn (no tools, $0.25 cap) proposes name, source, condition, schedule and destination; the schedule is snapped to the scheduler's presets and the "what the policy will do with each notice" preview is computed from the live rules by `decide()`, not by the model. Connectors a run would touch are listed with their status. Every field stays editable and nothing is saved until the owner plans and approves. "Fill in the fields myself" is the no-model path; when the CLI is signed out the error shows inline and that path remains.
- **Fact confidence on proposed writes.** `src/lib/engine/confidence.ts` extracts recipients, destinations, dates, amounts, identifiers and links from a tool call's input and scores each against the evidence the run has actually seen: the request (96), untruncated tool results (86), retained memory (72), partial matches on a known name or domain (44–62), nothing (28–50 by kind). Evidence is kept in memory per run and never persisted in full. A write the policy would have run automatically is escalated to approval when any fact scores under 60 (Settings → "Low-confidence facts ask", default on); the reason names the fact. The approval card shows every fact with its score and where it was found. `scripts/confidence-check.ts` is the regression (10 cases) and is part of `npm run check`.
- **Policy versions with restore.** New `policy_versions` table. Every rule add/change/remove, learned pattern, and approval-setting change records an immutable snapshot with a human-readable diff. Settings → Policy history lists them; Restore writes a version back and records that as a new version (append-only). Verified live: v1 → add rule → v2 → restore v1 → v3 with "Removed rule" in its diff.
- **Audit page.** `/audit` lists what Relay did on the owner's behalf, grouped by day: each write with how it was decided (matched rule, tiered default, standing approval, irreversible, unrecognized action, low-confidence fact, the owner's own decision), its outcome, confidence if any, and the work item. Reads collapse to a per-day count. Policy versions appear inline. Filter by decision path, window (today, 7 days, 30 days, all), and export CSV. Built from existing tool-call rows, approvals and versions; no new log.
- No schema version bump: the new table is created by the idempotent DDL, and fact checks live inside the approval payload JSON. Existing data is kept.

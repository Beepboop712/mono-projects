import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { seedDatabase } from "./seed";

const DDL = `
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, settings TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, avatar_url TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS integrations (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, server_name TEXT NOT NULL, tool_prefix TEXT NOT NULL, display_name TEXT NOT NULL,
  provider TEXT NOT NULL, status TEXT NOT NULL, tools TEXT NOT NULL, last_synced_at INTEGER, can_read INTEGER NOT NULL, can_write INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS spaces (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL, icon TEXT NOT NULL,
  connected_integration_ids TEXT NOT NULL, metrics TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, space_id TEXT, title TEXT NOT NULL, request TEXT NOT NULL,
  status TEXT NOT NULL, risk_level TEXT NOT NULL, confidence INTEGER NOT NULL, risk_notes TEXT NOT NULL, sources TEXT NOT NULL,
  narration TEXT NOT NULL, error TEXT, session_id TEXT, cost_usd REAL NOT NULL,
  created_by TEXT NOT NULL, source TEXT NOT NULL, channel TEXT, monitor_id TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS task_steps (
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL, position INTEGER NOT NULL, label TEXT NOT NULL, status TEXT NOT NULL, tool TEXT,
  detail TEXT NOT NULL, requires_approval INTEGER NOT NULL, tool_use_id TEXT, completed_at INTEGER
);
CREATE TABLE IF NOT EXISTS tool_calls (
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL, step_id TEXT, tool_name TEXT NOT NULL, server TEXT NOT NULL, action TEXT NOT NULL,
  kind TEXT NOT NULL, reversible INTEGER NOT NULL, destination TEXT, input TEXT NOT NULL, decision TEXT NOT NULL, reason TEXT NOT NULL,
  result_summary TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, space_id TEXT, task_id TEXT, title TEXT NOT NULL, type TEXT NOT NULL, summary TEXT NOT NULL,
  content TEXT NOT NULL, citations TEXT NOT NULL, history TEXT NOT NULL, status TEXT NOT NULL, owner_id TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY, task_id TEXT NOT NULL, proposed_action TEXT NOT NULL, tool TEXT NOT NULL, rationale TEXT NOT NULL, payload TEXT NOT NULL,
  status TEXT NOT NULL, review_note TEXT, reviewed_by TEXT, reviewed_at INTEGER, executed_at INTEGER, execution_result TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS monitors (
  id TEXT PRIMARY KEY, space_id TEXT NOT NULL, task_id TEXT, name TEXT NOT NULL, source TEXT NOT NULL, condition TEXT NOT NULL, prompt TEXT NOT NULL,
  schedule TEXT NOT NULL, destination TEXT NOT NULL, status TEXT NOT NULL, standing_approval INTEGER NOT NULL, last_run_at INTEGER, last_run_task_id TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, space_id TEXT, content TEXT NOT NULL, source_type TEXT NOT NULL, source_label TEXT NOT NULL,
  source_url TEXT NOT NULL, confidence INTEGER NOT NULL, tags TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS policy_rules (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, tool_pattern TEXT NOT NULL, destination_pattern TEXT, decision TEXT NOT NULL, note TEXT NOT NULL,
  source TEXT NOT NULL, hits INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS policy_versions (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, version INTEGER NOT NULL, snapshot TEXT NOT NULL, summary TEXT NOT NULL, changes TEXT NOT NULL,
  actor TEXT NOT NULL, restored_from_version INTEGER, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS activity_events (
  id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, task_id TEXT, actor_type TEXT NOT NULL, actor_name TEXT NOT NULL, kind TEXT NOT NULL,
  action TEXT NOT NULL, tool TEXT, result TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, channel TEXT NOT NULL, author_type TEXT NOT NULL, author_name TEXT NOT NULL, body TEXT NOT NULL, task_id TEXT, page_id TEXT,
  space_id TEXT, kind TEXT NOT NULL, reactions TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_steps_task ON task_steps(task_id, position);
CREATE INDEX IF NOT EXISTS idx_tool_calls_task ON tool_calls(task_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_channel ON messages(channel, created_at);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_events(created_at);
CREATE INDEX IF NOT EXISTS idx_policy_versions ON policy_versions(workspace_id, version);
`;

const TABLES = [
  "workspaces",
  "users",
  "integrations",
  "spaces",
  "tasks",
  "task_steps",
  "tool_calls",
  "pages",
  "approvals",
  "monitors",
  "memories",
  "policy_rules",
  "policy_versions",
  "activity_events",
  "messages",
];

export function dataDir() {
  const dir = process.env.RELAY_DATA_DIR ?? path.join(process.cwd(), "data");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function resolveDbPath() {
  if (process.env.RELAY_DB_PATH) return process.env.RELAY_DB_PATH;
  return path.join(dataDir(), "relay.db");
}

type Db = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { __relaySqlite?: Database.Database; __relayDb?: Db };

function connect() {
  if (globalForDb.__relayDb && globalForDb.__relaySqlite) {
    return { sqlite: globalForDb.__relaySqlite, db: globalForDb.__relayDb };
  }
  const sqlite = new Database(resolveDbPath());
  sqlite.pragma("journal_mode = WAL");
  const version = sqlite.pragma("user_version", { simple: true }) as number;
  if (version !== schema.SCHEMA_VERSION) {
    // Prototype-grade migration: recreate everything on a schema change.
    const existing = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
    for (const t of existing) sqlite.exec(`DROP TABLE IF EXISTS "${t.name}"`);
    sqlite.exec(DDL);
    sqlite.pragma(`user_version = ${schema.SCHEMA_VERSION}`);
  } else {
    sqlite.exec(DDL);
  }
  const db = drizzle(sqlite, { schema });
  const count = sqlite.prepare("SELECT COUNT(*) as c FROM workspaces").get() as { c: number };
  if (count.c === 0) seedDatabase(db);
  globalForDb.__relaySqlite = sqlite;
  globalForDb.__relayDb = db;
  return { sqlite, db };
}

export function getDb(): Db {
  return connect().db;
}

export function resetDatabase() {
  const { sqlite, db } = connect();
  const wipe = sqlite.transaction(() => {
    for (const t of TABLES) sqlite.prepare(`DELETE FROM ${t}`).run();
  });
  wipe();
  seedDatabase(db);
}

export { schema };

import "server-only";
import { execFile } from "node:child_process";

/**
 * Relay runs on the `claude` CLI's claude.ai login. This checks that login up front so a missing or
 * expired session is reported before a task is started, not after it fails.
 */

export type CliHealth = {
  ok: boolean;
  /** "claude.ai" when connectors can load; "api_key" when a key is active (connectors will not load); "none" when signed out. */
  authMethod: "claude.ai" | "api_key" | "none" | "unknown";
  email: string | null;
  version: string | null;
  /** Human instruction when not ok. */
  problem: string | null;
  checkedAt: number;
};

const TTL_MS = 60_000;
let cached: CliHealth | null = null;

function run(args: string[], timeoutMs = 8000): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    delete env.ANTHROPIC_AUTH_TOKEN;
    delete env.CLAUDE_CODE_OAUTH_TOKEN;
    execFile("claude", args, { timeout: timeoutMs, env }, (err, stdout, stderr) => {
      const code = err && typeof (err as NodeJS.ErrnoException).code === "number" ? ((err as NodeJS.ErrnoException).code as unknown as number) : err ? 1 : 0;
      resolve({ stdout: String(stdout ?? ""), stderr: String(stderr ?? ""), code: err ? code || 1 : 0 });
    });
  });
}

export const SIGN_IN_HINT = "The claude CLI is not signed in. Open a terminal, run `claude`, choose your claude.ai account, then retry.";
export const API_KEY_HINT = "The claude CLI is using an API key. Claude.ai connectors (Gmail, Calendar, Slack, …) only load under the claude.ai login. Run `claude /login` and pick your claude.ai account.";
export const CLI_MISSING_HINT = "The claude CLI was not found on PATH. Install it with `npm install -g @anthropic-ai/claude-code`, run `claude` once to sign in, then retry.";

export async function checkCliHealth(force = false): Promise<CliHealth> {
  if (!force && cached && Date.now() - cached.checkedAt < TTL_MS) return cached;
  const base: CliHealth = { ok: false, authMethod: "unknown", email: null, version: null, problem: null, checkedAt: Date.now() };

  const version = await run(["--version"], 5000);
  if (version.code !== 0 && !version.stdout) {
    cached = { ...base, problem: CLI_MISSING_HINT };
    return cached;
  }
  base.version = version.stdout.trim().split(/\s+/)[0] || null;

  const status = await run(["auth", "status"]);
  try {
    const json = JSON.parse(status.stdout.trim()) as { loggedIn?: boolean; authMethod?: string; email?: string; apiProvider?: string };
    if (json.loggedIn && json.authMethod === "claude.ai") {
      cached = { ...base, ok: true, authMethod: "claude.ai", email: json.email ?? null };
    } else if (json.loggedIn) {
      cached = { ...base, ok: false, authMethod: "api_key", email: json.email ?? null, problem: API_KEY_HINT };
    } else {
      cached = { ...base, ok: false, authMethod: "none", problem: SIGN_IN_HINT };
    }
  } catch {
    // Older CLIs print prose; fall back to a loose check.
    const text = `${status.stdout}\n${status.stderr}`;
    if (/logged in|claude\.ai/i.test(text) && !/not logged in/i.test(text)) cached = { ...base, ok: true, authMethod: "claude.ai" };
    else cached = { ...base, ok: false, authMethod: "none", problem: SIGN_IN_HINT };
  }
  return cached;
}

export function invalidateCliHealth() {
  cached = null;
}

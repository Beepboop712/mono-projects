import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import type { PolicyRule, PolicySnapshot, PolicyVersion, WorkspaceSettings } from "@/lib/db/schema";
import { DEMO_USER, WORKSPACE_ID } from "@/lib/constants";
import { logActivity, now } from "@/lib/db/helpers";
import { newId } from "@/lib/utils";

const { workspaces, policyRules, policyVersions } = schema;

/**
 * Policy versioning. Every change to the rules or to the approval settings records an immutable
 * snapshot. Restoring an earlier version writes the snapshot back and records that as a new version,
 * so history is append-only and the Audit page can show which policy was in force when.
 */

export function currentSnapshot(): PolicySnapshot {
  const db = getDb();
  const ws = db.select().from(workspaces).where(eq(workspaces.id, WORKSPACE_ID)).get()!;
  const rules = db.select().from(policyRules).where(eq(policyRules.workspaceId, WORKSPACE_ID)).orderBy(asc(policyRules.createdAt)).all();
  return snapshotFrom(ws.settings, rules);
}

export function snapshotFrom(settings: WorkspaceSettings, rules: PolicyRule[]): PolicySnapshot {
  return {
    approvalPolicy: settings.approvalPolicy,
    standingApprovalsForMonitors: settings.standingApprovalsForMonitors,
    learnRules: settings.learnRules,
    lowConfidenceAsks: settings.lowConfidenceAsks ?? true,
    rules: rules.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })),
  };
}

function ruleLabel(r: PolicySnapshot["rules"][number]) {
  return `${r.toolPattern}${r.destinationPattern ? ` → ${r.destinationPattern}` : ""}`;
}

const SETTING_LABEL: Record<Exclude<keyof PolicySnapshot, "rules">, string> = {
  approvalPolicy: "Approval policy",
  standingApprovalsForMonitors: "Standing approvals for monitors",
  learnRules: "Learn from approvals",
  lowConfidenceAsks: "Low-confidence facts ask",
};

function settingValue(k: Exclude<keyof PolicySnapshot, "rules">, v: PolicySnapshot[typeof k]) {
  if (k === "approvalPolicy") return v === "tiered" ? "tiered" : "all writes ask";
  return v ? "on" : "off";
}

/** Human-readable list of what differs between two snapshots. Hit counts are ignored. */
export function diffSnapshots(prev: PolicySnapshot | null, next: PolicySnapshot): string[] {
  const changes: string[] = [];
  if (!prev) return ["Initial policy"];
  for (const k of Object.keys(SETTING_LABEL) as Array<Exclude<keyof PolicySnapshot, "rules">>) {
    if (prev[k] !== next[k]) changes.push(`${SETTING_LABEL[k]}: ${settingValue(k, prev[k])} → ${settingValue(k, next[k])}`);
  }
  const prevById = new Map(prev.rules.map((r) => [r.id, r]));
  const nextById = new Map(next.rules.map((r) => [r.id, r]));
  for (const r of next.rules) {
    const before = prevById.get(r.id);
    if (!before) changes.push(`Added rule ${ruleLabel(r)}: ${r.decision}${r.source === "learned" ? " (learned)" : ""}`);
    else if (before.decision !== r.decision) changes.push(`Rule ${ruleLabel(r)}: ${before.decision} → ${r.decision}`);
    else if (before.toolPattern !== r.toolPattern || (before.destinationPattern ?? null) !== (r.destinationPattern ?? null)) changes.push(`Rule ${ruleLabel(before)} became ${ruleLabel(r)}`);
  }
  for (const r of prev.rules) if (!nextById.has(r.id)) changes.push(`Removed rule ${ruleLabel(r)} (${r.decision})`);
  return changes;
}

export function listPolicyVersions(): PolicyVersion[] {
  return getDb().select().from(policyVersions).where(eq(policyVersions.workspaceId, WORKSPACE_ID)).orderBy(desc(policyVersions.version)).all();
}

export function latestPolicyVersion(): PolicyVersion | null {
  return getDb().select().from(policyVersions).where(eq(policyVersions.workspaceId, WORKSPACE_ID)).orderBy(desc(policyVersions.version)).limit(1).get() ?? null;
}

/** Make sure version 1 exists for workspaces created before versioning. Returns the latest version. */
export function ensureBaselineVersion(): PolicyVersion {
  const latest = latestPolicyVersion();
  if (latest) return latest;
  return insertVersion(currentSnapshot(), "Initial policy", [], "Relay", null);
}

function insertVersion(snapshot: PolicySnapshot, summary: string, changes: string[], actor: string, restoredFromVersion: number | null): PolicyVersion {
  const db = getDb();
  const latest = latestPolicyVersion();
  const row: PolicyVersion = {
    id: newId("pv"),
    workspaceId: WORKSPACE_ID,
    version: (latest?.version ?? 0) + 1,
    snapshot,
    summary,
    changes,
    actor,
    restoredFromVersion,
    createdAt: now(),
  };
  db.insert(policyVersions).values(row).run();
  return row;
}

/**
 * Record the current policy as a new version if it differs from the latest one. Call after any rule or
 * approval-setting change. Returns the new version, or null when nothing policy-relevant changed.
 */
export function recordPolicyVersion(summary: string, actor = DEMO_USER.name): PolicyVersion | null {
  const baseline = ensureBaselineVersion();
  const next = currentSnapshot();
  const changes = diffSnapshots(baseline.snapshot, next);
  if (changes.length === 0) return null;
  const v = insertVersion(next, summary, changes, actor, null);
  logActivity({ actorType: actor === "Relay" ? "relay" : "user", kind: "system", action: `Policy version ${v.version}`, tool: "policy", result: changes.length === 1 ? changes[0] : `${summary} (${changes.length} changes)` });
  return v;
}

/** Write an earlier snapshot back over the live rules and settings, then record that as a new version. */
export function restorePolicyVersion(versionId: string): PolicyVersion {
  const db = getDb();
  const target = db.select().from(policyVersions).where(eq(policyVersions.id, versionId)).get();
  if (!target || target.workspaceId !== WORKSPACE_ID) throw new Error("Policy version not found");
  const ws = db.select().from(workspaces).where(eq(workspaces.id, WORKSPACE_ID)).get()!;
  const snap = target.snapshot;

  db.transaction((tx) => {
    tx.update(workspaces)
      .set({ settings: { ...ws.settings, approvalPolicy: snap.approvalPolicy, standingApprovalsForMonitors: snap.standingApprovalsForMonitors, learnRules: snap.learnRules, lowConfidenceAsks: snap.lowConfidenceAsks } })
      .where(eq(workspaces.id, WORKSPACE_ID))
      .run();
    tx.delete(policyRules).where(eq(policyRules.workspaceId, WORKSPACE_ID)).run();
    if (snap.rules.length) tx.insert(policyRules).values(snap.rules.map((r) => ({ ...r, createdAt: new Date(r.createdAt) }))).run();
  });

  const latest = latestPolicyVersion();
  const changes = diffSnapshots(latest?.snapshot ?? null, currentSnapshot());
  const v = insertVersion(currentSnapshot(), `Restored version ${target.version}`, changes.length ? changes : ["No differences from the previous version"], DEMO_USER.name, target.version);
  logActivity({ actorType: "user", kind: "system", action: `Restored policy version ${target.version}`, tool: "policy", result: `${changes.length} ${changes.length === 1 ? "change" : "changes"}; now version ${v.version}` });
  return v;
}

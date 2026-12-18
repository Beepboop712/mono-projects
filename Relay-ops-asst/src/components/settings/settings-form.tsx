"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Cpu, Database, Loader2, Plus, RotateCcw, Save, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { UserAvatar } from "@/components/relay/avatars";
import { StatusPill } from "@/components/relay/status-pill";
import { PolicyTester } from "@/components/settings/policy-tester";
import { PolicyHistory } from "@/components/settings/policy-history";
import { addPolicyRule, deletePolicyRule, resetDemoData, setRuleDecision, updateWorkspaceSettings } from "@/lib/actions";
import { DEFAULT_MAX_BUDGET_USD, LOW_CONFIDENCE_THRESHOLD, type PolicyRule, type PolicyVersion, type RuleDecision, type User, type WorkspaceSettings } from "@/lib/db/schema";

const MODELS = [
  { id: "claude-opus-5", label: "Claude Opus 5 (recommended)" },
  { id: "claude-sonnet-5", label: "Claude Sonnet 5" },
  { id: "claude-haiku-4-5", label: "Claude Haiku 4.5" },
];

export function SettingsForm({ settings: initial, members, connectedCount, rules, versions }: { settings: WorkspaceSettings; members: User[]; connectedCount: number; rules: PolicyRule[]; versions: PolicyVersion[] }) {
  const [settings, setSettings] = useState(initial);
  const [resetOpen, setResetOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [newRule, setNewRule] = useState({ toolPattern: "", destinationPattern: "", decision: "approve" as RuleDecision, note: "" });
  const router = useRouter();
  const dirty = JSON.stringify(settings) !== JSON.stringify(initial);
  const set = <K extends keyof WorkspaceSettings>(k: K, v: WorkspaceSettings[K]) => setSettings((s) => ({ ...s, [k]: v }));

  const save = () =>
    startTransition(async () => {
      await updateWorkspaceSettings(settings);
      toast.success("Settings saved");
      router.refresh();
    });

  const addRule = () =>
    startTransition(async () => {
      if (newRule.toolPattern.trim().length < 2) {
        toast.error("Enter a tool pattern such as *send* or mcp__slack__*");
        return;
      }
      await addPolicyRule({ ...newRule, destinationPattern: newRule.destinationPattern || null });
      setNewRule({ toolPattern: "", destinationPattern: "", decision: "approve", note: "" });
      toast.success("Rule added");
      router.refresh();
    });

  const changeDecision = (id: string, decision: RuleDecision) =>
    startTransition(async () => {
      await setRuleDecision(id, decision);
      router.refresh();
    });

  const removeRule = (id: string) =>
    startTransition(async () => {
      await deletePolicyRule(id);
      toast.success("Rule removed");
      router.refresh();
    });

  const reset = () =>
    startTransition(async () => {
      await resetDemoData();
      setResetOpen(false);
      toast.success("Workspace reset");
      router.push("/");
      router.refresh();
    });

  const learned = rules.filter((r) => r.source === "learned");
  const explicit = rules.filter((r) => r.source !== "learned");

  return (
    <div className="flex flex-col gap-4">
      <section className="card-surface p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="size-4 text-primary" /> Approval policy
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">Irreversible actions (sending, deleting, invites, transitions) always stop for you regardless of this setting.</p>
        <RadioGroup value={settings.approvalPolicy} onValueChange={(v) => set("approvalPolicy", v as WorkspaceSettings["approvalPolicy"])} className="mt-4 gap-2">
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5">
            <RadioGroupItem value="tiered" className="mt-0.5" />
            <span>
              <span className="block text-sm font-medium">Tiered (recommended)</span>
              <span className="block text-xs text-muted-foreground">Reads run. Reversible writes such as drafts, comments, documents, and Relay Pages run and are logged. Irreversible writes ask.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5">
            <RadioGroupItem value="all_writes" className="mt-0.5" />
            <span>
              <span className="block text-sm font-medium">All writes require approval</span>
              <span className="block text-xs text-muted-foreground">Every write, reversible or not, waits for you. Explicit allow rules below still apply.</span>
            </span>
          </label>
        </RadioGroup>
        <div className="mt-3 flex flex-col divide-y rounded-lg border px-3">
          <ToggleRow id="standing" label="Standing approvals for monitors" description="Approving a monitor once lets each run post to its destination without asking. Irreversible actions still ask." checked={settings.standingApprovalsForMonitors} onChange={(v) => set("standingApprovalsForMonitors", v)} />
          <ToggleRow id="learn" label="Learn from my approvals" description="Track patterns you approve repeatedly and offer to turn them into allow rules." checked={settings.learnRules} onChange={(v) => set("learnRules", v)} />
          <ToggleRow id="confidence" label="Low-confidence facts ask" description={`Before a write runs on its own, its recipients, dates, amounts and identifiers are checked against what Relay read this task. If any scores under ${LOW_CONFIDENCE_THRESHOLD}%, the write waits for you instead.`} checked={settings.lowConfidenceAsks ?? true} onChange={(v) => set("lowConfidenceAsks", v)} />
        </div>
      </section>

      <section className="card-surface p-5">
        <h2 className="text-sm font-semibold">Rules</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Rules match the tool name (glob, e.g. <code className="font-mono">*send*</code>, <code className="font-mono">mcp__claude_ai_slack__*</code>) and optionally the destination (channel, recipient, issue key). The most specific matching rule wins and overrides the tier defaults.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="pb-1.5 font-medium">Tool pattern</th>
                <th className="pb-1.5 font-medium">Destination</th>
                <th className="pb-1.5 font-medium">Decision</th>
                <th className="pb-1.5 font-medium">Note</th>
                <th className="pb-1.5 text-right font-medium">Hits</th>
                <th className="pb-1.5" />
              </tr>
            </thead>
            <tbody>
              {explicit.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="py-1.5 pr-3 font-mono">{r.toolPattern}</td>
                  <td className="py-1.5 pr-3 font-mono text-muted-foreground">{r.destinationPattern ?? "any"}</td>
                  <td className="py-1.5 pr-3">
                    <Select value={r.decision} onValueChange={(v) => changeDecision(r.id, v as RuleDecision)}>
                      <SelectTrigger size="sm" className="h-7 w-[110px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="allow">allow</SelectItem>
                        <SelectItem value="approve">approve</SelectItem>
                        <SelectItem value="deny">deny</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="max-w-[260px] truncate py-1.5 pr-3 text-muted-foreground" title={r.note}>
                    {r.note}
                    {r.source === "default" && <span className="ml-1 rounded bg-muted px-1 text-[10px]">default</span>}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{r.hits}</td>
                  <td className="py-1.5 pl-2 text-right">
                    <Button size="icon-xs" variant="ghost" onClick={() => removeRule(r.id)} disabled={pending} aria-label="Remove rule">
                      <Trash2 />
                    </Button>
                  </td>
                </tr>
              ))}
              <tr className="border-t">
                <td className="py-2 pr-2">
                  <Input value={newRule.toolPattern} onChange={(e) => setNewRule((n) => ({ ...n, toolPattern: e.target.value }))} placeholder="*create_issue*" className="h-7 font-mono text-xs" />
                </td>
                <td className="py-2 pr-2">
                  <Input value={newRule.destinationPattern} onChange={(e) => setNewRule((n) => ({ ...n, destinationPattern: e.target.value }))} placeholder="#ops (optional)" className="h-7 font-mono text-xs" />
                </td>
                <td className="py-2 pr-2">
                  <Select value={newRule.decision} onValueChange={(v) => setNewRule((n) => ({ ...n, decision: v as RuleDecision }))}>
                    <SelectTrigger size="sm" className="h-7 w-[110px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="allow">allow</SelectItem>
                      <SelectItem value="approve">approve</SelectItem>
                      <SelectItem value="deny">deny</SelectItem>
                    </SelectContent>
                  </Select>
                </td>
                <td className="py-2 pr-2">
                  <Input value={newRule.note} onChange={(e) => setNewRule((n) => ({ ...n, note: e.target.value }))} placeholder="Why" className="h-7 text-xs" />
                </td>
                <td />
                <td className="py-2 pl-2 text-right">
                  <Button size="icon-xs" onClick={addRule} disabled={pending} aria-label="Add rule">
                    {pending ? <Loader2 className="animate-spin" /> : <Plus />}
                  </Button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <PolicyTester />

        {learned.length > 0 && (
          <div className="mt-4 rounded-lg border border-dashed p-3">
            <p className="text-xs font-medium">Patterns you keep approving</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {learned.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2 text-xs">
                  <code className="font-mono">{r.toolPattern}</code>
                  {r.destinationPattern && <span className="text-muted-foreground">→ {r.destinationPattern}</span>}
                  <StatusPill kind="custom" value={`approved ${r.hits}×`} tone="neutral" />
                  <span className="ml-auto flex gap-1">
                    <Button size="xs" variant="outline" onClick={() => changeDecision(r.id, "allow")} disabled={pending}>
                      Auto-allow
                    </Button>
                    <Button size="icon-xs" variant="ghost" onClick={() => removeRule(r.id)} disabled={pending} aria-label="Dismiss">
                      <Trash2 />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <PolicyHistory versions={versions} />

      <section className="card-surface p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Cpu className="size-4 text-primary" /> Engine
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">Relay runs the Claude Agent SDK under your claude.ai login. Connected tools: {connectedCount}.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label className="text-xs">Model</Label>
            <Select value={settings.model} onValueChange={(v) => set("model", v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODELS.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs">Budget cap per task (USD)</Label>
            <Input
              type="number"
              min={0.25}
              step={0.25}
              value={settings.maxBudgetUsd ?? DEFAULT_MAX_BUDGET_USD}
              onChange={(e) => set("maxBudgetUsd", Math.max(0.25, Number(e.target.value) || DEFAULT_MAX_BUDGET_USD))}
            />
            <p className="text-[11px] text-muted-foreground">A run stops when it reaches this amount. Work completed before the stop is kept.</p>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs">Effort</Label>
            <Select value={settings.effort} onValueChange={(v) => set("effort", v as WorkspaceSettings["effort"])}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["low", "medium", "high", "xhigh", "max"] as const).map((e) => (
                  <SelectItem key={e} value={e}>
                    {e}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <section className="card-surface p-5">
        <h2 className="text-sm font-semibold">Notifications</h2>
        <div className="mt-3 flex flex-col divide-y">
          <ToggleRow id="n1" label="Approval needed" description="Show in the bell menu when Relay proposes a gated write." checked={settings.notifyOnApprovalNeeded} onChange={(v) => set("notifyOnApprovalNeeded", v)} />
          <ToggleRow id="n2" label="Task completed" description="Show when a task finishes." checked={settings.notifyOnTaskComplete} onChange={(v) => set("notifyOnTaskComplete", v)} />
        </div>
      </section>

      <section className="card-surface p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Database className="size-4 text-primary" /> Data
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Everything Relay stores lives in the local SQLite file in the data folder: tasks, tool-call audit, Pages, memories, and rules. Raw tool results are summarized, not stored in full.</p>
        <div className="mt-3 flex items-center gap-3">
          <Label className="text-sm">Keep activity for</Label>
          <Select value={String(settings.retentionDays)} onValueChange={(v) => set("retentionDays", Number(v))}>
            <SelectTrigger size="sm" className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30">30 days</SelectItem>
              <SelectItem value="90">90 days</SelectItem>
              <SelectItem value="365">1 year</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <ul className="mt-4 flex flex-col divide-y">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2 text-sm">
              <UserAvatar name={m.name} className="size-7" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{m.name}</span>
                <span className="block text-meta">{m.email}</span>
              </span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] capitalize text-muted-foreground">{m.role}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <Button variant="outline" onClick={() => setResetOpen(true)} disabled={pending}>
          <RotateCcw /> Reset workspace
        </Button>
        <Button onClick={save} disabled={pending || !dirty}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />} Save changes
        </Button>
      </div>

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset workspace?</AlertDialogTitle>
            <AlertDialogDescription>All tasks, Pages, monitors, memories, rules, and activity are deleted. Connectors are rediscovered on the next sync. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                reset();
              }}
              disabled={pending}
            >
              {pending && <Loader2 className="animate-spin" />} Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ToggleRow({ id, label, description, checked, onChange }: { id: string; label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

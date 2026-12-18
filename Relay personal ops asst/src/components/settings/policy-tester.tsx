"use client";

import { useState, useTransition } from "react";
import { FlaskConical, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusPill } from "@/components/relay/status-pill";
import { simulatePolicy } from "@/lib/actions";

type Result = Awaited<ReturnType<typeof simulatePolicy>>;

const EXAMPLES = ["mcp__claude_ai_gmail__send_message", "mcp__slack__slack_send_message", "mcp__atlassian__transitionJiraIssue", "mcp__claude_ai_google_drive__update_file"];

export function PolicyTester() {
  const [tool, setTool] = useState("");
  const [destination, setDestination] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (t = tool) => {
    if (t.trim().length < 3) return;
    startTransition(async () => {
      setResult(await simulatePolicy(t, destination));
    });
  };

  const tone = result ? (result.decision === "allow" ? "good" : result.decision === "approve" ? "warn" : "bad") : "neutral";

  return (
    <div className="mt-4 rounded-lg border p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium">
        <FlaskConical className="size-3.5 text-primary" /> Test the policy
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">Enter a tool name (as it appears in a work item&apos;s audit table) and an optional destination to see what Relay would do, with the current rules.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_180px_auto]">
        <div className="grid gap-1">
          <Label className="text-[11px]">Tool</Label>
          <Input
            value={tool}
            onChange={(e) => setTool(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") run();
            }}
            placeholder="mcp__claude_ai_gmail__send_message"
            className="h-8 font-mono text-xs"
          />
        </div>
        <div className="grid gap-1">
          <Label className="text-[11px]">Destination</Label>
          <Input value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="#ops or a@b.com" className="h-8 font-mono text-xs" />
        </div>
        <div className="flex items-end">
          <Button size="sm" onClick={() => run()} disabled={pending || tool.trim().length < 3}>
            {pending ? <Loader2 className="animate-spin" /> : <FlaskConical />} Test
          </Button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {EXAMPLES.map((e) => (
          <button
            key={e}
            type="button"
            onClick={() => {
              setTool(e);
              run(e);
            }}
            className="rounded-full border px-2 py-0.5 font-mono text-[10px] text-muted-foreground hover:text-foreground"
          >
            {e}
          </button>
        ))}
      </div>
      {result && (
        <div className="mt-3 rounded-md border bg-muted/40 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill kind="custom" value={result.decision === "allow" ? "Runs automatically" : result.decision === "approve" ? "Asks you first" : "Blocked"} tone={tone} />
            <StatusPill kind="custom" value={result.kind === "read" ? "read" : result.kind === "internal" ? "Relay internal" : result.reversible ? "reversible write" : "irreversible write"} tone={result.kind === "read" || result.kind === "internal" ? "muted" : result.reversible ? "warn" : "bad"} />
            {!result.known && <StatusPill kind="custom" value="unrecognized verb" tone="bad" />}
            <span className="text-muted-foreground">{result.summary}</span>
          </div>
          <p className="mt-2 leading-relaxed">{result.reason}</p>
          {result.matchedRule && (
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              rule: {result.matchedRule.toolPattern}
              {result.matchedRule.destinationPattern ? ` → ${result.matchedRule.destinationPattern}` : ""}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Eye, Loader2, Lock, PenLine, Power } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProviderMark } from "@/components/relay/tool-icon";
import { StatusPill } from "@/components/relay/status-pill";
import { setConnectorEnabled } from "@/lib/actions";
import { PROVIDER_META } from "@/lib/constants";
import type { Integration, RuleDecision } from "@/lib/db/schema";
import { cn, timeAgo } from "@/lib/utils";

const DECISION_LABEL: Record<RuleDecision, { label: string; tone: "good" | "warn" | "bad" }> = {
  allow: { label: "runs automatically", tone: "good" },
  approve: { label: "asks you first", tone: "warn" },
  deny: { label: "blocked", tone: "bad" },
};

export function IntegrationCard({ integration, writeDecisions }: { integration: Integration; writeDecisions: Record<string, RuleDecision> }) {
  const meta = PROVIDER_META[integration.provider];
  const [showReads, setShowReads] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const reads = integration.tools.filter((t) => t.kind === "read");
  const writes = integration.tools.filter((t) => t.kind === "write");
  const short = (name: string) => name.replace(`mcp__${integration.toolPrefix}__`, "");

  const toggle = () =>
    startTransition(async () => {
      const enable = integration.status === "disabled";
      await setConnectorEnabled(integration.id, enable);
      toast.success(enable ? `${integration.displayName} enabled` : `${integration.displayName} disabled in Relay`);
      router.refresh();
    });

  return (
    <div className={cn("card-surface flex h-full flex-col p-4", integration.status === "disabled" && "opacity-70")}>
      <div className="flex items-start gap-3">
        <ProviderMark provider={integration.provider} className="size-10 rounded-lg text-sm" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">{integration.displayName}</p>
            <StatusPill kind="integration" value={integration.status} />
          </div>
          <p className="text-xs text-muted-foreground">{meta.description}</p>
        </div>
      </div>

      {integration.status === "needs_auth" && (
        <div className="mt-3 rounded-md border border-warning/40 bg-warning/8 p-2.5 text-xs leading-relaxed">
          <span className="font-medium">Needs sign-in.</span> Run <code className="rounded bg-card px-1 font-mono">claude mcp login &quot;{integration.serverName}&quot;</code> in a terminal, or reconnect it on claude.ai, then sync again.
        </div>
      )}

      <div className="mt-4 grid gap-3">
        <div>
          <button type="button" onClick={() => setShowReads((s) => !s)} className="flex w-full items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            <Eye className="size-3.5" /> Reads ({reads.length}) <ChevronDown className={cn("ml-auto size-3.5 transition-transform", showReads && "rotate-180")} />
          </button>
          {reads.length === 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">No read tools reported yet. Sync after signing in.</p>
          ) : (
            showReads && (
              <ul className="mt-1.5 flex flex-wrap gap-1">
                {reads.map((t) => (
                  <li key={t.name} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]">
                    {short(t.name)}
                  </li>
                ))}
              </ul>
            )
          )}
        </div>
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            <PenLine className="size-3.5" /> Writes ({writes.length})
          </p>
          {writes.length === 0 ? (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5" /> No write tools reported.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {writes.map((t) => {
                const d = DECISION_LABEL[writeDecisions[t.name] ?? "approve"];
                return (
                  <li key={t.name} className="flex items-center gap-2 text-xs">
                    <code className="truncate font-mono text-[10px]">{short(t.name)}</code>
                    <span className={cn("ml-auto shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium", d.tone === "good" ? "bg-success/12 text-success" : d.tone === "warn" ? "bg-warning/12 text-warning" : "bg-danger/12 text-danger")}>
                      {t.reversible ? "" : "irreversible · "}
                      {d.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
        <span className="text-meta">{integration.lastSyncedAt ? `Synced ${timeAgo(integration.lastSyncedAt)}` : "Never synced"}</span>
        <Button size="sm" variant="ghost" onClick={toggle} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Power />} {integration.status === "disabled" ? "Enable" : "Disable in Relay"}
        </Button>
      </div>
    </div>
  );
}

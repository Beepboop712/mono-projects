import { Bot, Brain, FileText, Globe, LayoutGrid, Radar, Search, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { PROVIDER_META, TOOL_LABEL, providerFor } from "@/lib/constants";
import type { ProviderKey } from "@/lib/db/schema";

export function ProviderMark({ provider, className }: { provider: ProviderKey; className?: string }) {
  const meta = PROVIDER_META[provider];
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white", className)} style={{ backgroundColor: meta.color }} aria-hidden>
      {meta.short}
    </span>
  );
}

const RELAY_TOOLS: Record<string, React.ComponentType<{ className?: string }>> = {
  relay: Bot,
  pages: FileText,
  spaces: LayoutGrid,
  monitors: Radar,
  memory: Brain,
  policy: ShieldCheck,
  websearch: Globe,
  webfetch: Globe,
  toolsearch: Search,
};

/** Icon for a tool/server identifier: a provider key, an MCP server prefix like "claude_ai_gmail", or a Relay-internal tool. */
export function ToolIcon({ tool, className }: { tool: string | null | undefined; className?: string }) {
  const size = cn("size-5", className);
  if (!tool) return <Bot className={cn(size, "text-muted-foreground")} />;
  const key = tool.toLowerCase();
  const Internal = RELAY_TOOLS[key];
  if (Internal) {
    return (
      <span className={cn(size, "inline-flex items-center justify-center rounded-md bg-primary/10 text-primary")}>
        <Internal className="size-[60%]" />
      </span>
    );
  }
  const provider = key in PROVIDER_META ? (key as ProviderKey) : providerFor(key);
  return <ProviderMark provider={provider} className={size} />;
}

export function toolLabel(tool: string | null | undefined) {
  if (!tool) return "Relay";
  const key = tool.toLowerCase();
  if (TOOL_LABEL[key]) return TOOL_LABEL[key];
  if (key in PROVIDER_META) return PROVIDER_META[key as ProviderKey].name;
  const provider = providerFor(key);
  if (provider !== "other") return PROVIDER_META[provider].name;
  return key.replace(/^claude_ai_/, "").replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function SourceChips({ sources, className }: { sources: string[]; className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {sources.map((s) => (
        <span key={s} className="inline-flex h-6 items-center gap-1.5 rounded-full border bg-card px-2 text-[11px] font-medium">
          <ToolIcon tool={s} className="size-3.5 rounded-sm text-[8px]" />
          {toolLabel(s)}
        </span>
      ))}
    </div>
  );
}

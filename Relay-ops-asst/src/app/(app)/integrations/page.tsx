import { ShieldCheck, Terminal } from "lucide-react";
import { PageContainer, PageHeader, SectionLabel } from "@/components/relay/page-header";
import { IntegrationCard } from "@/components/integrations/integration-card";
import { SyncConnectorsButton } from "@/components/integrations/sync-button";
import { ProviderMark } from "@/components/relay/tool-icon";
import { getIntegrations, getPolicyRules, getWorkspace } from "@/lib/queries";
import { classifyTool, decide } from "@/lib/engine/policy";
import { checkCliHealth } from "@/lib/engine/health";
import { CONNECTOR_SETUP } from "@/lib/constants";
import type { RuleDecision } from "@/lib/db/schema";

export const dynamic = "force-dynamic";
export const metadata = { title: "Integrations" };

export default async function IntegrationsPage() {
  const [integrations, workspace, rules, health] = await Promise.all([getIntegrations(), getWorkspace(), getPolicyRules(), checkCliHealth()]);
  const connected = integrations.filter((i) => i.status === "connected").length;

  // Pre-compute what the policy would do with each write tool so the card can show it.
  const decisions: Record<string, Record<string, RuleDecision>> = {};
  for (const i of integrations) {
    decisions[i.id] = {};
    for (const t of i.tools) {
      if (t.kind === "write") decisions[i.id][t.name] = decide(classifyTool(t.name, {}), { settings: workspace.settings, rules }).decision;
    }
  }

  const known = new Set(integrations.map((i) => i.provider));
  const missing = CONNECTOR_SETUP.filter((c) => !known.has(c.provider));

  return (
    <PageContainer wide>
      <PageHeader
        title="Integrations"
        description="Relay works through the MCP connectors on your Claude account. Each card lists exactly which tools are reads, which are writes, and what the policy does with them."
        actions={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs">
              <ShieldCheck className="size-3.5 text-success" /> {connected} of {integrations.length} connected
            </span>
            <SyncConnectorsButton />
          </>
        }
        className="mb-4"
      />

      <div className={`card-surface mb-4 flex items-start gap-3 p-3 ${health.ok ? "" : "border-danger/40 bg-danger/6"}`}>
        <Terminal className={`mt-0.5 size-4 shrink-0 ${health.ok ? "text-success" : "text-danger"}`} />
        <div className="min-w-0 flex-1 text-sm">
          {health.ok ? (
            <p>
              <span className="font-medium">claude CLI signed in</span>
              <span className="text-muted-foreground">
                {" "}
                as {health.email ?? "your claude.ai account"}
                {health.version ? ` · v${health.version}` : ""}. Connectors from this account are available to Relay.
              </span>
            </p>
          ) : (
            <p>
              <span className="font-medium">claude CLI not ready.</span> <span className="text-muted-foreground">{health.problem}</span>
            </p>
          )}
        </div>
      </div>

      {integrations.length === 0 ? (
        <div className="card-surface mb-6 p-6 text-center">
          <p className="text-sm font-medium">No connectors discovered yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">Sync asks the Agent SDK which connectors your Claude login exposes. It takes a few seconds and does not run a task.</p>
          <div className="mt-4 flex justify-center">
            <SyncConnectorsButton />
          </div>
        </div>
      ) : (
        <ul className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {integrations.map((i) => (
            <li key={i.id} id={i.provider}>
              <IntegrationCard integration={i} writeDecisions={decisions[i.id]} />
            </li>
          ))}
        </ul>
      )}

      <SectionLabel>Set up connectors</SectionLabel>
      <div className="card-surface p-4">
        <p className="text-sm">
          Relay reuses the login and connector tokens stored by the <code className="rounded bg-muted px-1 font-mono text-xs">claude</code> CLI. Run these once in a regular terminal, then click <span className="font-medium">Sync connectors</span> above.
        </p>
        <ol className="mt-3 flex flex-col gap-3 text-sm">
          <li className="flex gap-3">
            <Step n={1} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">Update the CLI and confirm you are signed in with your claude.ai account</p>
              <Code>{`claude update\nclaude auth status`}</Code>
              <p className="mt-1 text-xs text-muted-foreground">
                The status output should say <code className="font-mono">authMethod: claude.ai</code>. If it shows an API key, run <code className="font-mono">claude /login</code> and pick your claude.ai account. Connectors are not loaded when an API key is active.
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <Step n={2} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">Gmail, Google Calendar, Google Drive</p>
              <p className="mt-1 text-xs text-muted-foreground">
                These are Anthropic-hosted connectors and must be connected at{" "}
                <a href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer" className="text-primary hover:underline">
                  claude.ai/customize/connectors
                </a>{" "}
                using the same account the CLI is signed in to. Then try signing them in from the CLI:
              </p>
              <Code>{`claude mcp login "claude.ai Gmail"\nclaude mcp login "claude.ai Google Calendar"\nclaude mcp login "claude.ai Google Drive"`}</Code>
              <p className="mt-1 text-xs text-muted-foreground">If the CLI says the connector is Anthropic-hosted and cannot be authorized locally, reconnect it on claude.ai and re-sync here.</p>
            </div>
          </li>
          <li className="flex gap-3">
            <Step n={3} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">Slack, Atlassian, Zoom, Figma</p>
              <p className="mt-1 text-xs text-muted-foreground">Add each official remote MCP server at user scope, then log in. A browser window opens for OAuth.</p>
              <Code>
                {CONNECTOR_SETUP.filter((c) => c.via === "mcp_add")
                  .map((c) => `claude mcp add --transport http --scope user ${c.provider} ${c.url}\nclaude mcp login ${c.provider}`)
                  .join("\n\n")}
              </Code>
              <ul className="mt-2 flex flex-col gap-1">
                {CONNECTOR_SETUP.filter((c) => c.via === "mcp_add").map((c) => (
                  <li key={c.provider} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <ProviderMark provider={c.provider} className="size-4 text-[8px]" /> <span className="font-medium text-foreground">{c.name}:</span> {c.note}
                  </li>
                ))}
              </ul>
            </div>
          </li>
          <li className="flex gap-3">
            <Step n={4} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">Sync</p>
              <p className="mt-1 text-xs text-muted-foreground">Click Sync connectors. Anything still marked “needs sign-in” has not completed OAuth for the account the CLI uses.</p>
            </div>
          </li>
        </ol>
        {missing.length > 0 && integrations.length > 0 && (
          <p className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Terminal className="size-3.5" /> Not discovered yet: {missing.map((m) => m.name).join(", ")}.
          </p>
        )}
      </div>
    </PageContainer>
  );
}

function Step({ n }: { n: number }) {
  return <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{n}</span>;
}

function Code({ children }: { children: string }) {
  return <pre className="mt-1.5 overflow-x-auto rounded-md border bg-muted/50 p-3 font-mono text-[11px] leading-relaxed whitespace-pre">{children}</pre>;
}

import { PageContainer, PageHeader } from "@/components/relay/page-header";
import { SettingsForm } from "@/components/settings/settings-form";
import { getIntegrations, getPolicyRules, getUsers, getWorkspace } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [workspace, users, integrations, rules] = await Promise.all([getWorkspace(), getUsers(), getIntegrations(), getPolicyRules()]);
  return (
    <PageContainer>
      <PageHeader title="Settings" description={`Approval policy, rules, and engine preferences for ${workspace.name}.`} className="mb-4" />
      <SettingsForm settings={workspace.settings} members={users.filter((u) => u.role !== "relay")} connectedCount={integrations.filter((i) => i.status === "connected").length} rules={rules} />
    </PageContainer>
  );
}

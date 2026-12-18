import { PageContainer, PageHeader } from "@/components/relay/page-header";
import { PagesBrowser } from "@/components/pages/pages-browser";
import { getPages, getSpaces, getUsers } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pages" };

export default async function PagesPage() {
  const [pages, spaces, users] = await Promise.all([getPages(), getSpaces(), getUsers()]);
  return (
    <PageContainer wide>
      <PageHeader title="Pages" description="Documents Relay generated from company data: trackers, briefs, summaries, and reports. Approve them to make them team-visible." className="mb-4" />
      <PagesBrowser pages={pages} spaces={spaces.map((s) => ({ id: s.id, name: s.name }))} users={users.map((u) => ({ id: u.id, name: u.name }))} />
    </PageContainer>
  );
}

import { Suspense } from "react";
import { PageContainer, PageHeader } from "@/components/relay/page-header";
import { AuditTimeline } from "@/components/audit/audit-timeline";
import { getAuditData } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit" };

function parseDays(v: string | string[] | undefined): number | null {
  const raw = Array.isArray(v) ? v[0] : v;
  if (raw === "all") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 7;
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const days = parseDays(sp.days);
  const data = await getAuditData(days);
  return (
    <PageContainer wide>
      <PageHeader title="Audit" description="What Relay did on your behalf, under which rule, with what result. Built from the tool-call audit, your approval decisions, and policy versions." className="mb-4" />
      <Suspense>
        <AuditTimeline entries={data.entries} summary={data.summary} days={data.days} />
      </Suspense>
    </PageContainer>
  );
}

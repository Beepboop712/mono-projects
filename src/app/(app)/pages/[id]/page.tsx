import { notFound } from "next/navigation";
import { PageContainer } from "@/components/relay/page-header";
import { PageRenderer } from "@/components/pages/page-renderer";
import { getPage, getSpace, getUsers } from "@/lib/queries";
import { DEMO_USER } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const page = await getPage(id);
  return { title: page?.title ?? "Page" };
}

export default async function PageDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const page = await getPage(id);
  if (!page) notFound();
  const [space, users] = await Promise.all([page.spaceId ? getSpace(page.spaceId) : Promise.resolve(null), getUsers()]);
  const ownerName = users.find((u) => u.id === page.ownerId)?.name ?? DEMO_USER.name;
  return (
    <PageContainer>
      <PageRenderer page={page} space={space} ownerName={ownerName} />
    </PageContainer>
  );
}

import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/relay/page-header";
import { EmptyState } from "@/components/relay/empty-state";

export default function NotFound() {
  return (
    <PageContainer>
      <EmptyState
        icon={SearchX}
        title="Nothing here"
        description="That item may have been removed when demo data was reset, or the link is out of date."
        action={
          <Button asChild size="sm">
            <Link href="/">Back to Home</Link>
          </Button>
        }
        className="mt-10"
      />
    </PageContainer>
  );
}

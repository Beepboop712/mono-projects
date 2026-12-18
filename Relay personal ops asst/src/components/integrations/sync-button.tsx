"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { syncConnectorsAction } from "@/lib/actions";

export function SyncConnectorsButton() {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <Button
      size="sm"
      onClick={() =>
        startTransition(async () => {
          const res = await syncConnectorsAction();
          if (res.ok && res.error) toast.warning(`Found ${res.count} connectors`, { description: res.error, duration: 8000 });
          else if (res.ok) toast.success(`Found ${res.count} ${res.count === 1 ? "connector" : "connectors"}`);
          else toast.error("Sync failed", { description: res.error, duration: 8000 });
          router.refresh();
        })
      }
      disabled={pending}
    >
      {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />} {pending ? "Syncing…" : "Sync connectors"}
    </Button>
  );
}

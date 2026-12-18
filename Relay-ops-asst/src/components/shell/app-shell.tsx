"use client";

import { Sidebar, SidebarNav } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/top-bar";
import { CommandSearch, type SearchIndex } from "@/components/shell/command-search";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useUiStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { NotificationItem } from "@/components/shell/notifications";

export function AppShell({
  children,
  workspaceName,
  searchIndex,
  notifications,
}: {
  children: React.ReactNode;
  workspaceName: string;
  searchIndex: SearchIndex;
  notifications: NotificationItem[];
}) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const mobileOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileOpen = useUiStore((s) => s.setMobileNavOpen);

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          "hidden shrink-0 border-r bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex lg:flex-col",
          collapsed ? "w-[60px]" : "w-[232px]",
        )}
      >
        <Sidebar workspaceName={workspaceName} collapsed={collapsed} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[260px] p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarNav workspaceName={workspaceName} collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar notifications={notifications} />
        <main className="flex-1">{children}</main>
      </div>

      <CommandSearch index={searchIndex} />
    </div>
  );
}

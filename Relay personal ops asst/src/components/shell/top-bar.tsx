"use client";

import { Menu, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { UserMenu } from "@/components/shell/user-menu";
import { Notifications, type NotificationItem } from "@/components/shell/notifications";
import { useUiStore } from "@/lib/store";

export function TopBar({ notifications }: { notifications: NotificationItem[] }) {
  const setCommandOpen = useUiStore((s) => s.setCommandOpen);
  const setMobileOpen = useUiStore((s) => s.setMobileNavOpen);
  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-4">
      <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
        <Menu />
      </Button>
      <button
        onClick={() => setCommandOpen(true)}
        className="flex h-8 min-w-0 flex-1 max-w-md items-center gap-2 rounded-lg border bg-card px-2.5 text-left text-sm text-muted-foreground shadow-xs hover:bg-muted/60"
        aria-label="Open global search"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate">Search Pages, Spaces, work, or ask Relay…</span>
        <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">⌘K</kbd>
      </button>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <ThemeToggle />
        <Notifications items={notifications} />
        <UserMenu />
      </div>
    </header>
  );
}

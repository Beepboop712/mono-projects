"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChevronsUpDown,
  FileText,
  Home,
  Inbox,
  LayoutGrid,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Plus,
  ScrollText,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useUiStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { RelayLogo } from "@/components/relay/relay-logo";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/work", label: "Work", icon: ListChecks },
  { href: "/pages", label: "Pages", icon: FileText },
  { href: "/spaces", label: "Spaces", icon: LayoutGrid },
  { href: "/integrations", label: "Integrations", icon: Plug },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/audit", label: "Audit", icon: ScrollText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ workspaceName, collapsed }: { workspaceName: string; collapsed: boolean }) {
  const toggle = useUiStore((s) => s.toggleSidebar);
  return (
    <div className="flex h-full flex-col">
      <SidebarNav workspaceName={workspaceName} collapsed={collapsed} />
      <div className={cn("border-t p-2", collapsed && "flex justify-center")}>
        <Button variant="ghost" size={collapsed ? "icon-sm" : "sm"} className={cn(!collapsed && "w-full justify-start text-muted-foreground")} onClick={toggle}>
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          {!collapsed && <span>Collapse</span>}
        </Button>
      </div>
    </div>
  );
}

export function SidebarNav({ workspaceName, collapsed, onNavigate }: { workspaceName: string; collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-1 flex-col">
      <div className={cn("flex items-center gap-2 px-3 pt-3 pb-2", collapsed && "justify-center px-0")}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={cn("flex items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-sidebar-accent", collapsed && "px-0")} aria-label="Switch workspace">
              <RelayLogo className="size-7" />
              {!collapsed && (
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="text-sm font-semibold">Relay</span>
                  <span className="truncate text-[11px] text-muted-foreground">{workspaceName}</span>
                </span>
              )}
              {!collapsed && <ChevronsUpDown className="ml-1 size-3.5 text-muted-foreground" />}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel className="text-meta">Workspaces</DropdownMenuLabel>
            <DropdownMenuItem className="font-medium">{workspaceName}</DropdownMenuItem>
            <DropdownMenuItem disabled>Acme Wholesale (demo)</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>Create workspace</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className={cn("px-3 pb-2", collapsed && "px-2")}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button asChild size="icon-sm" className="w-full">
                <Link href="/?compose=1" onClick={onNavigate} aria-label="New task">
                  <Plus />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">New task</TooltipContent>
          </Tooltip>
        ) : (
          <Button asChild size="sm" className="w-full justify-start">
            <Link href="/?compose=1" onClick={onNavigate}>
              <Plus />
              New task
            </Link>
          </Button>
        )}
      </div>

      <nav className={cn("flex flex-col gap-0.5 px-2", collapsed && "items-center")}>
        {NAV.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const link = (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
                active && "bg-primary/8 text-primary hover:bg-primary/10 hover:text-primary dark:bg-primary/15",
                collapsed && "size-8 justify-center px-0",
              )}
            >
              <item.icon className="size-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
          if (!collapsed) return link;
          return (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="mt-auto px-4 pb-3">
          <div className="rounded-lg border border-dashed p-2.5 text-[11px] leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Approval-first.</span> Relay never performs external writes without a human sign-off. Integrations in this demo are simulated.
          </div>
        </div>
      )}
    </div>
  );
}

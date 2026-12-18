"use client";

import Link from "next/link";
import { LogOut, Settings, UserRound } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/relay/avatars";
import { DEMO_USER } from "@/lib/constants";

export function UserMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="ml-1 flex items-center gap-2 rounded-lg p-1 hover:bg-muted" aria-label="User menu">
          <UserAvatar name={DEMO_USER.name} className="size-7" />
          <span className="hidden text-left leading-tight md:block">
            <span className="block text-xs font-medium">{DEMO_USER.name}</span>
            <span className="block text-[11px] text-muted-foreground">{DEMO_USER.title}</span>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="text-sm font-medium">{DEMO_USER.name}</div>
          <div className="text-meta font-normal">{DEMO_USER.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled>
          <UserRound /> Profile
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings /> Workspace settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/welcome">
            <LogOut /> Leave demo workspace
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

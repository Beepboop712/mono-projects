"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn, timeAgo } from "@/lib/utils";

export type NotificationItem = {
  id: string;
  title: string;
  detail: string;
  href: string;
  tone: "warn" | "good" | "neutral";
  at: Date;
};

export function Notifications({ items }: { items: NotificationItem[] }) {
  const count = items.filter((i) => i.tone === "warn").length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative" aria-label={`Notifications${count ? `, ${count} need attention` : ""}`}>
          <Bell />
          {count > 0 && <span className="absolute top-1 right-1 size-2 rounded-full bg-warning ring-2 ring-background" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <span className="text-sm font-medium">Notifications</span>
          <span className="text-meta">{items.length} recent</span>
        </div>
        <ul className="max-h-80 divide-y overflow-auto">
          {items.length === 0 && <li className="p-4 text-center text-meta">You&apos;re all caught up.</li>}
          {items.map((n) => (
            <li key={n.id}>
              <Link href={n.href} className="flex gap-2.5 px-3 py-2.5 hover:bg-muted/60">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.tone === "warn" ? "bg-warning" : n.tone === "good" ? "bg-success" : "bg-muted-foreground")} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium">{n.title}</span>
                  <span className="block truncate text-sm">{n.detail}</span>
                  <span className="block text-[11px] text-muted-foreground">{timeAgo(n.at)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

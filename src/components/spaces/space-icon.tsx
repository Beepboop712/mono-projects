import { Calendar, Factory, LayoutGrid, Mail, Package, TrendingUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  package: Package,
  "trending-up": TrendingUp,
  factory: Factory,
  "layout-grid": LayoutGrid,
  mail: Mail,
  calendar: Calendar,
};

export function SpaceIcon({ icon, className }: { icon: string; className?: string }) {
  const Icon = ICONS[icon] ?? LayoutGrid;
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary", className)}>
      <Icon className="size-[55%]" />
    </span>
  );
}

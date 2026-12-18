import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { RelayLogo } from "@/components/relay/relay-logo";
import { cn, initials } from "@/lib/utils";

const PALETTE = ["bg-indigo-100 text-indigo-700", "bg-teal-100 text-teal-700", "bg-amber-100 text-amber-700", "bg-rose-100 text-rose-700", "bg-sky-100 text-sky-700", "bg-violet-100 text-violet-700"];

function colorFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 997;
  return PALETTE[h % PALETTE.length];
}

export function UserAvatar({ name, className }: { name: string; className?: string }) {
  if (name === "Relay") return <RelayLogo className={cn("size-8", className)} />;
  return (
    <Avatar className={cn("size-8", className)}>
      <AvatarFallback className={cn("text-[11px] font-semibold dark:brightness-90", colorFor(name))}>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

export function AvatarStack({ names, max = 4, className }: { names: string[]; max?: number; className?: string }) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <div className={cn("flex -space-x-2", className)}>
      {shown.map((n) => (
        <UserAvatar key={n} name={n} className="size-6 ring-2 ring-card" />
      ))}
      {rest > 0 && <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-medium ring-2 ring-card">+{rest}</span>}
    </div>
  );
}

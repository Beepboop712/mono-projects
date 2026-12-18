import { cn } from "@/lib/utils";

export function RelayLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center justify-center rounded-lg bg-primary text-primary-foreground", className)} aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" className="size-[60%]" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 19V6.5A1.5 1.5 0 0 1 6.5 5H13a4 4 0 0 1 0 8H8.5" />
        <path d="M12 13l6 6" />
      </svg>
    </span>
  );
}

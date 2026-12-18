export { cn } from "cn";
import { formatDistanceToNowStrict, format, isToday, isYesterday } from "date-fns";

export function newId(prefix = "id") {
  const rand = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

export function timeAgo(date: Date | number | null | undefined) {
  if (!date) return "—";
  const d = typeof date === "number" ? new Date(date) : date;
  const diff = Date.now() - d.getTime();
  if (diff < 60_000) return "just now";
  return `${formatDistanceToNowStrict(d, { addSuffix: false })} ago`;
}

export function shortDate(date: Date | number | null | undefined) {
  if (!date) return "—";
  const d = typeof date === "number" ? new Date(date) : date;
  return format(d, "MMM d");
}

export function fullDate(date: Date | number | null | undefined) {
  if (!date) return "—";
  const d = typeof date === "number" ? new Date(date) : date;
  return format(d, "MMM d, yyyy 'at' h:mm a");
}

export function chatTime(date: Date | number) {
  const d = typeof date === "number" ? new Date(date) : date;
  if (isToday(d)) return format(d, "h:mm a");
  if (isYesterday(d)) return `Yesterday ${format(d, "h:mm a")}`;
  return format(d, "MMM d, h:mm a");
}

export function dayLabel(date: Date | number) {
  const d = typeof date === "number" ? new Date(date) : date;
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "EEEE, MMMM d");
}

export function currency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function pluralize(n: number, word: string, plural = `${word}s`) {
  return `${n} ${n === 1 ? word : plural}`;
}

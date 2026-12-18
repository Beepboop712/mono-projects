import Link from "next/link";
import { Fragment } from "react";

/**
 * Renders Relay's lightweight message markup: **bold**, [label](href), @mentions, and newlines.
 * Deliberately tiny; not a markdown parser.
 */
export function MessageBody({ text, onLinkClick }: { text: string; onLinkClick?: (href: string) => void }) {
  const lines = text.split("\n");
  return (
    <div className="text-sm leading-relaxed break-words whitespace-pre-wrap">
      {lines.map((line, i) => (
        <Fragment key={i}>
          {renderInline(line, onLinkClick)}
          {i < lines.length - 1 && "\n"}
        </Fragment>
      ))}
    </div>
  );
}

const TOKEN = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|@Relay)/g;

function renderInline(line: string, onLinkClick?: (href: string) => void) {
  const parts = line.split(TOKEN);
  return parts.map((part, i) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, href] = link;
      return (
        <Link key={i} href={href} onClick={() => onLinkClick?.(href)} className="font-medium text-primary underline-offset-2 hover:underline">
          {label}
        </Link>
      );
    }
    if (part === "@Relay") {
      return (
        <span key={i} className="rounded bg-primary/10 px-1 font-medium text-primary">
          @Relay
        </span>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

import Link from "next/link";
import { ArrowRight, CheckCircle2, Eye, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RelayLogo } from "@/components/relay/relay-logo";

export const metadata = { title: "Welcome" };

const POINTS = [
  { icon: ShieldCheck, title: "Approval-first by default", text: "Relay researches and drafts on its own, but every external write waits for a human sign-off." },
  { icon: Eye, title: "Visible execution", text: "Each task shows the plan, the tools touched, and a step-by-step timeline you can audit." },
  { icon: CheckCircle2, title: "Reusable company knowledge", text: "Decisions, policies, and trackers live in Spaces so the next request starts from context." },
];

export default function WelcomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex h-14 items-center gap-2 px-6">
        <RelayLogo className="size-7" />
        <span className="text-sm font-semibold">Relay</span>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 pb-24">
        <p className="mb-3 text-xs font-medium tracking-wide text-primary uppercase">AI operations teammate</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Assign work in chat. Review finished outputs. Approve what matters.</h1>
        <p className="mt-4 max-w-xl text-base text-muted-foreground">
          Relay connects to the tools your team already uses, researches with retained company context, and returns trackers, briefs, and monitors ready for human sign-off.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Button asChild size="lg">
            <Link href="/">
              Enter demo workspace <ArrowRight />
            </Link>
          </Button>
          <span className="text-meta">Acme Commerce · seeded data · no integrations are live</span>
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-3">
          {POINTS.map((p) => (
            <li key={p.title} className="card-surface p-4">
              <p.icon className="mb-2 size-5 text-primary" />
              <p className="text-sm font-medium">{p.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{p.text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

// Small pieces of the dashboard home, shared with the design preview page
// (app/preview/console) so the preview draws the real thing.

import { CheckCircle2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StatCard({
  icon,
  label,
  value,
  delta,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  delta?: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-secondary p-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card text-foreground">{icon}</div>
      <div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl font-bold leading-none tracking-tight tabular-nums">{value.toLocaleString()}</span>
          {!!delta && <span className="text-[12px] font-semibold text-emerald-600">+{delta} this week</span>}
        </div>
        <div className="mt-1 text-[13px] text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}

export function SetupStep({
  number,
  title,
  detail,
  done,
  href,
  action,
}: {
  number: number;
  title: string;
  detail: string;
  done: boolean;
  href: string;
  action: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center">
        {done ? (
          <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-label="Done" />
        ) : (
          <Circle className="h-6 w-6 text-muted-foreground" aria-label="Not done yet" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold">
          {number}. {title}
        </div>
        <div className="text-[13px] text-muted-foreground">{detail}</div>
      </div>
      <Button asChild size="sm" variant={done ? "ghost" : "default"} className="shrink-0">
        <a href={href}>{done ? "Edit" : action}</a>
      </Button>
    </div>
  );
}

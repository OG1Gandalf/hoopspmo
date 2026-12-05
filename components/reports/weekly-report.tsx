"use client";

import { addDays, format, parseISO } from "date-fns";
import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useReport } from "@/lib/hooks/use-report";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups, useTasks } from "@/lib/hooks/use-workspace-data";
import { localDate, type ReportFilters } from "@/lib/reports";
import { weekRange } from "@/lib/utils/dates";
import { formatH } from "./reports-page";

/** One-page summary meant for the browser's "Save as PDF". */
export function WeeklyReport() {
  const params = useSearchParams();
  const { workspace, team } = useIdentity();
  const today = useToday();
  const week = weekRange(today, workspace.week_starts_on);
  const filters: ReportFilters = {
    start: params.get("start") ?? week.start,
    end: params.get("end") ?? week.end,
    clientId: params.get("client"),
    projectId: params.get("project"),
    personId: params.get("person"),
  };
  const { report, isLoading } = useReport(filters);
  const { tasks } = useTasks();
  const { statusById, clientById, projectById } = useLookups();
  const personName = (id: string | null) => (id ? (team.find((m) => m.id === id)?.full_name ?? "Unknown") : "Unassigned");

  const scope = [
    filters.clientId ? clientById.get(filters.clientId)?.name : null,
    filters.projectId ? projectById.get(filters.projectId)?.name : null,
    filters.personId ? personName(filters.personId) : null,
  ].filter(Boolean);

  const hoursByPerson = new Map<string, number>();
  for (const log of report.logs) hoursByPerson.set(log.userId, (hoursByPerson.get(log.userId) ?? 0) + log.minutes / 60);

  const horizon = format(addDays(parseISO(today), 7), "yyyy-MM-dd");
  const upcoming = tasks
    .filter(
      (t) =>
        statusById.get(t.statusId)?.category !== "done" &&
        t.dueDate !== null &&
        t.dueDate >= today &&
        t.dueDate <= horizon &&
        (!filters.personId || t.assigneeId === filters.personId) &&
        (!filters.projectId || t.projectId === filters.projectId) &&
        (!filters.clientId || projectById.get(t.projectId)?.clientId === filters.clientId),
    )
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  if (isLoading) return <Skeleton className="mx-auto h-[40rem] max-w-3xl rounded-2xl" />;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Button nativeButton={false} variant="ghost" size="sm" render={<Link href="/reports" />}>
          <ArrowLeft /> Reports
        </Button>
        <Button variant="primary" className="rounded-xl" onClick={() => window.print()}>
          <Printer /> Print or save as PDF
        </Button>
      </div>

      <article className="space-y-6 rounded-2xl bg-card p-8 shadow-xs print:p-0 print:shadow-none">
        <header className="border-b border-border pb-4">
          <p className="text-sm font-semibold text-muted-foreground">{workspace.name}</p>
          <h1 className="text-2xl font-extrabold tracking-tight">Weekly report</h1>
          <p className="text-sm text-muted-foreground">
            {format(parseISO(filters.start), "d MMM")} – {format(parseISO(filters.end), "d MMM yyyy")}
            {scope.length > 0 ? ` · ${scope.join(" · ")}` : ""}
          </p>
        </header>

        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Tasks completed" value={String(report.tiles.completed)} />
          <Stat label="On time" value={report.tiles.onTimePct === null ? "—" : `${report.tiles.onTimePct}%`} />
          <Stat label="Hours logged" value={formatH(report.tiles.hours)} />
          <Stat label="Overdue now" value={String(report.tiles.overdue)} />
        </dl>

        {report.tiles.cycle ? (
          <p className="text-sm">
            <span className="font-bold">{report.tiles.cycle.name}:</span> {report.tiles.cycle.done} of {report.tiles.cycle.total} tasks done.
          </p>
        ) : null}

        <Section title={`Shipped (${report.completed.length})`}>
          {report.completed.length === 0 ? (
            <Muted>Nothing completed in this range.</Muted>
          ) : (
            <Table
              head={["Task", "Client", "Who", "Done"]}
              rows={report.completed.map((t) => {
                const project = projectById.get(t.projectId);
                return [
                  `${t.key} ${t.title}`,
                  project?.clientId ? (clientById.get(project.clientId)?.name ?? "") : "",
                  personName(t.assigneeId),
                  t.completedAt ? format(parseISO(localDate(t.completedAt, workspace.timezone)), "EEE d MMM") : "",
                ];
              })}
            />
          )}
        </Section>

        <div className="grid gap-6 sm:grid-cols-2">
          <Section title="Hours by client">
            {report.byClient.length === 0 ? (
              <Muted>No hours logged.</Muted>
            ) : (
              <Table head={["Client", "Hours"]} rows={report.byClient.map((c) => [c.name, formatH(c.hours)])} />
            )}
          </Section>
          <Section title="Hours by person">
            {hoursByPerson.size === 0 ? (
              <Muted>No hours logged.</Muted>
            ) : (
              <Table head={["Person", "Hours"]} rows={[...hoursByPerson].map(([id, h]) => [personName(id), formatH(h)])} />
            )}
          </Section>
        </div>

        <Section title="Needs attention">
          {report.attention.length === 0 ? (
            <Muted>Nothing overdue or blocked.</Muted>
          ) : (
            <Table
              head={["Task", "Who", "Due", "Why"]}
              rows={report.attention.map((a) => [
                `${a.task.key} ${a.task.title}`,
                personName(a.task.assigneeId),
                a.task.dueDate ? format(parseISO(a.task.dueDate), "d MMM") : "—",
                [a.overdueDays > 0 ? `${a.overdueDays}d late` : null, a.blocked ? "blocked" : null].filter(Boolean).join(", "),
              ])}
            />
          )}
        </Section>

        <Section title="Due in the next 7 days">
          {upcoming.length === 0 ? (
            <Muted>Nothing due.</Muted>
          ) : (
            <Table
              head={["Task", "Who", "Due"]}
              rows={upcoming.map((t) => [`${t.key} ${t.title}`, personName(t.assigneeId), format(parseISO(t.dueDate ?? today), "EEE d MMM")])}
            />
          )}
        </Section>

        <p className="text-xs text-muted-foreground">Generated {format(new Date(), "d MMM yyyy, h:mm a")} by Hoops.</p>
      </article>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border p-3">
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-extrabold tabular-nums">{value}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid space-y-2">
      <h2 className="text-sm font-extrabold uppercase tracking-wide text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-muted-foreground">
          {head.map((h) => (
            <th key={h} className="pb-1 pr-3 font-bold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-t border-border">
            {row.map((cell, j) => (
              <td key={j} className="py-1.5 pr-3">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

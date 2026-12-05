"use client";

import { format, parseISO } from "date-fns";
import { AlertTriangle, CalendarCheck, CheckCircle2, Clock, Download, Printer, Rocket, Target } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { downloadCsv } from "@/lib/csv";
import { TASK_TYPES } from "@/lib/domain";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useReport } from "@/lib/hooks/use-report";
import { useToday } from "@/lib/hooks/use-today";
import { useLookups } from "@/lib/hooks/use-workspace-data";
import type { ReportFilters } from "@/lib/reports";
import { cn } from "@/lib/utils";
import { Segmented } from "@/components/calendar/content-calendar";
import {
  ContentOutputChart,
  CycleTimeChart,
  HoursBars,
  HoursPie,
  ThroughputChart,
  VelocityChart,
  WorkloadChart,
} from "./report-charts";
import { rangeForPreset, ReportFiltersBar, type Preset } from "./report-filters";

export function ReportsPage() {
  const { workspace } = useIdentity();
  const today = useToday();
  const [preset, setPreset] = useState<Preset>("this_week");
  const [customRange, setCustomRange] = useState<{ start: string; end: string } | null>(null);
  const [scope, setScope] = useState<Pick<ReportFilters, "clientId" | "projectId" | "personId">>({
    clientId: null,
    projectId: null,
    personId: null,
  });
  const range = (preset === "custom" ? customRange : null) ??
    rangeForPreset(preset, today, workspace.week_starts_on) ?? { start: today, end: today };
  const filters: ReportFilters = { ...range, ...scope };

  const { report, isLoading } = useReport(filters);
  const [hoursView, setHoursView] = useState<"client" | "project">("client");
  const rangeLabel = `${format(parseISO(filters.start), "d MMM")} – ${format(parseISO(filters.end), "d MMM yyyy")}`;
  const fileSuffix = `${filters.start}_${filters.end}`;

  const weeklyHref = `/reports/weekly?${new URLSearchParams({
    start: filters.start,
    end: filters.end,
    ...(filters.clientId ? { client: filters.clientId } : {}),
    ...(filters.projectId ? { project: filters.projectId } : {}),
    ...(filters.personId ? { person: filters.personId } : {}),
  }).toString()}`;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">Delivery, workload and hours · {rangeLabel}</p>
        </div>
        <Button nativeButton={false} variant="primary" className="rounded-xl" render={<Link href={weeklyHref} />}>
          <Printer /> Weekly report
        </Button>
      </header>

      <ReportFiltersBar
        preset={preset}
        onPreset={(next) => {
          if (next === "custom") setCustomRange({ start: filters.start, end: filters.end });
          setPreset(next);
        }}
        filters={filters}
        onChange={({ start, end, ...rest }) => {
          if (start || end) {
            setCustomRange({ start: start ?? filters.start, end: end ?? filters.end });
            setPreset("custom");
          }
          if (Object.keys(rest).length > 0) setScope((s) => ({ ...s, ...rest }));
        }}
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Tile icon={CheckCircle2} tone="text-done bg-done/10" label="Tasks completed" value={String(report.tiles.completed)} />
            <Tile
              icon={Target}
              tone="text-primary bg-primary/10"
              label="On-time delivery"
              value={report.tiles.onTimePct === null ? "—" : `${report.tiles.onTimePct}%`}
              hint={report.tiles.onTimeOf > 0 ? `of ${report.tiles.onTimeOf} with a due date` : "No due dates in range"}
            />
            <Tile
              icon={AlertTriangle}
              tone={report.tiles.overdue > 0 ? "text-overdue bg-overdue/10" : "text-muted-foreground bg-muted"}
              label="Overdue now"
              value={String(report.tiles.overdue)}
            />
            <Tile icon={Clock} tone="text-cyan-600 bg-cyan-500/10 dark:text-cyan-300" label="Hours logged" value={formatH(report.tiles.hours)} />
            <Tile
              icon={Rocket}
              tone="text-pink-600 bg-pink-500/10 dark:text-pink-300"
              label={report.tiles.cycle ? report.tiles.cycle.name : "Active cycle"}
              value={report.tiles.cycle ? `${report.tiles.cycle.done}/${report.tiles.cycle.total}` : "—"}
              hint={report.tiles.cycle ? "tasks done" : "No active cycle"}
              progress={report.tiles.cycle && report.tiles.cycle.total > 0 ? report.tiles.cycle.done / report.tiles.cycle.total : undefined}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <ReportCard
              title="Workload by person"
              description="Estimated hours of open tasks against a 40h week. Red means overloaded."
              onCsv={() =>
                downloadCsv(`workload-${fileSuffix}`, ["Person", "Open tasks", "Estimated hours", "Capacity hours"], report.workload.map((w) => [w.name, w.openTasks, w.hours, w.capacity]))
              }
            >
              <WorkloadChart data={report.workload} />
            </ReportCard>

            <ReportCard
              title={hoursView === "client" ? "Hours by client" : "Hours by project"}
              description="Where the time went in this range."
              action={
                <Segmented
                  value={hoursView}
                  onChange={(v) => setHoursView(v as "client" | "project")}
                  options={[
                    { value: "client", label: "Client" },
                    { value: "project", label: "Project" },
                  ]}
                />
              }
              onCsv={() => {
                const rows = hoursView === "client" ? report.byClient : report.byProject;
                downloadCsv(`hours-by-${hoursView}-${fileSuffix}`, [hoursView === "client" ? "Client" : "Project", "Hours"], rows.map((r) => [r.name, r.hours]));
              }}
            >
              {hoursView === "client" ? <HoursPie data={report.byClient} /> : <HoursBars data={report.byProject} />}
            </ReportCard>

            <ReportCard
              title="Throughput"
              description="Tasks completed per week."
              onCsv={() => downloadCsv(`throughput-${fileSuffix}`, ["Week starting", "Completed"], report.throughput.map((t) => [t.week, t.completed]))}
            >
              <ThroughputChart data={report.throughput} />
            </ReportCard>

            <ReportCard
              title="Cycle velocity"
              description="Tasks completed in each weekly cycle."
              onCsv={() => downloadCsv(`velocity-${fileSuffix}`, ["Cycle", "Tasks in cycle", "Completed"], report.velocity.map((v) => [v.name, v.planned, v.completed]))}
            >
              <VelocityChart data={report.velocity} />
            </ReportCard>

            <ReportCard
              title="Cycle time"
              description="Average days from created to done, by task type."
              onCsv={() =>
                downloadCsv(`cycle-time-${fileSuffix}`, ["Type", "Average days", "Tasks"], report.cycleTime.map((c) => [TASK_TYPES[c.type].label, c.days, c.count]))
              }
            >
              <CycleTimeChart data={report.cycleTime} />
            </ReportCard>

            <ReportCard
              title="Content output"
              description="Reels, posts, carousels and stories published per client per month."
              onCsv={() =>
                downloadCsv(
                  `content-output-${fileSuffix}`,
                  ["Month", ...report.contentClients.map((c) => c.name)],
                  report.contentOutput.map((row) => [String(row.month), ...report.contentClients.map((c) => Number(row[c.id] ?? 0))]),
                )
              }
            >
              <ContentOutputChart data={report.contentOutput} clients={report.contentClients} />
            </ReportCard>
          </div>

          <AttentionTable attention={report.attention} fileSuffix={fileSuffix} />
        </>
      )}
    </div>
  );
}

export function formatH(hours: number): string {
  if (hours === 0) return "0h";
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (m === 60) return `${h + 1}h`;
  return h === 0 ? `${m}m` : m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function Tile({
  icon: Icon,
  tone,
  label,
  value,
  hint,
  progress,
}: {
  icon: typeof Clock;
  tone: string;
  label: string;
  value: string;
  hint?: string;
  progress?: number;
}) {
  return (
    <div className="rounded-2xl bg-card p-4 shadow-xs">
      <div className="flex items-center gap-2">
        <span className={cn("grid size-8 place-items-center rounded-full", tone)}>
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="truncate text-sm font-semibold text-muted-foreground">{label}</span>
      </div>
      <p className="mt-2 text-3xl font-extrabold tabular-nums">{value}</p>
      {progress !== undefined ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-pink-500" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      ) : null}
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function ReportCard({
  title,
  description,
  action,
  onCsv,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  onCsv: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-card p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-extrabold">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {action}
          <Button variant="ghost" size="icon-sm" aria-label={`Download ${title} as CSV`} title="Download CSV" onClick={onCsv}>
            <Download />
          </Button>
        </div>
      </div>
      {children}
    </section>
  );
}

function AttentionTable({
  attention,
  fileSuffix,
}: {
  attention: ReturnType<typeof useReport>["report"]["attention"];
  fileSuffix: string;
}) {
  const { team } = useIdentity();
  const { statusById } = useLookups();
  const { openTask } = useOpenTask();
  const today = useToday();
  const personById = new Map(team.map((m) => [m.id, m]));

  return (
    <ReportCard
      title="Overdue and blocked"
      description={`Open tasks past their due date or waiting on another task · as of ${format(parseISO(today), "d MMM")}`}
      onCsv={() =>
        downloadCsv(
          `overdue-blocked-${fileSuffix}`,
          ["Key", "Title", "Status", "Assignee", "Due date", "Days overdue", "Blocked"],
          attention.map((a) => [
            a.task.key,
            a.task.title,
            statusById.get(a.task.statusId)?.name ?? "",
            a.task.assigneeId ? (personById.get(a.task.assigneeId)?.full_name ?? "") : "",
            a.task.dueDate ?? "",
            a.overdueDays,
            a.blocked ? "yes" : "no",
          ]),
        )
      }
    >
      {attention.length === 0 ? (
        <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <CalendarCheck className="size-4 text-done" aria-hidden /> Nothing overdue or blocked. Lovely.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-3 font-bold">Task</th>
                <th className="py-2 pr-3 font-bold">Status</th>
                <th className="py-2 pr-3 font-bold">Assignee</th>
                <th className="py-2 pr-3 font-bold">Due</th>
                <th className="py-2 font-bold">Why</th>
              </tr>
            </thead>
            <tbody>
              {attention.map(({ task, overdueDays, blocked }) => {
                const person = task.assigneeId ? personById.get(task.assigneeId) : undefined;
                return (
                  <tr key={task.id} className="border-t border-border">
                    <td className="py-2 pr-3">
                      <button type="button" className="text-left hover:underline" onClick={() => openTask(task.key)}>
                        <span className="mr-1.5 font-bold tabular-nums text-muted-foreground">{task.key}</span>
                        {task.title}
                      </button>
                    </td>
                    <td className="py-2 pr-3">{statusById.get(task.statusId)?.name ?? ""}</td>
                    <td className="py-2 pr-3">
                      {person ? (
                        <span className="inline-flex items-center gap-1.5">
                          <PersonAvatar person={person} size="sm" /> {person.full_name.split(" ")[0]}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Unassigned</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{task.dueDate ? format(parseISO(task.dueDate), "d MMM") : "—"}</td>
                    <td className="py-2">
                      <span className="flex flex-wrap gap-1">
                        {overdueDays > 0 ? (
                          <span className="rounded-full bg-overdue/10 px-2 py-0.5 text-xs font-bold text-overdue">
                            {overdueDays} {overdueDays === 1 ? "day" : "days"} late
                          </span>
                        ) : null}
                        {blocked ? (
                          <span className="rounded-full bg-soon/15 px-2 py-0.5 text-xs font-bold text-soon">Blocked</span>
                        ) : null}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </ReportCard>
  );
}

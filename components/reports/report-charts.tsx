"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TASK_TYPES } from "@/lib/domain";
import type { Report } from "@/lib/reports";

const AXIS = { fontSize: 11, fill: "var(--muted-foreground)" };
const GRID = "var(--border)";
const TOOLTIP = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    fontSize: 12,
    color: "var(--popover-foreground)",
  },
  cursor: { fill: "var(--muted)", opacity: 0.6 },
};
const OVER = "var(--overdue)";
const ACCENT = "var(--chart-1)";

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="grid h-56 place-items-center text-center text-sm text-muted-foreground">{children}</p>;
}

export function WorkloadChart({ data }: { data: Report["workload"] }) {
  if (data.length === 0) return <Empty>No people match these filters.</Empty>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} unit="h" domain={[0, (max: number) => Math.max(45, Math.ceil(max / 5) * 5)]} />
        <Tooltip
          {...TOOLTIP}
          formatter={(value, _name, item) => [`${value}h estimated · ${(item.payload as { openTasks: number }).openTasks} open tasks`, "Workload"]}
        />
        <ReferenceLine y={40} stroke="var(--muted-foreground)" strokeDasharray="4 3" label={{ value: "40h", position: "right", ...AXIS }} />
        <Bar dataKey="hours" radius={[8, 8, 0, 0]} maxBarSize={56}>
          {data.map((d) => (
            <Cell key={d.id} fill={d.over ? OVER : ACCENT} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function HoursPie({ data }: { data: { id: string; name: string; color: string; hours: number }[] }) {
  if (data.length === 0) return <Empty>No hours logged in this range.</Empty>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={data} dataKey="hours" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2} stroke="var(--card)">
          {data.map((d) => (
            <Cell key={d.id} fill={d.color} />
          ))}
        </Pie>
        <Tooltip {...TOOLTIP} formatter={(value) => [`${value}h`, "Hours"]} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function HoursBars({ data }: { data: { id: string; name: string; color: string; hours: number }[] }) {
  if (data.length === 0) return <Empty>No hours logged in this range.</Empty>;
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 44)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 8 }}>
        <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} unit="h" />
        <YAxis type="category" dataKey="name" tick={AXIS} tickLine={false} axisLine={false} width={140} />
        <Tooltip {...TOOLTIP} formatter={(value) => [`${value}h`, "Hours"]} />
        <Bar dataKey="hours" radius={[0, 8, 8, 0]} maxBarSize={28}>
          {data.map((d) => (
            <Cell key={d.id} fill={d.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ThroughputChart({ data }: { data: Report["throughput"] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -24 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip {...TOOLTIP} cursor={{ stroke: "var(--border)" }} formatter={(value) => [value, "Completed"]} labelFormatter={(l) => `Week of ${l}`} />
        <Line type="monotone" dataKey="completed" stroke="var(--chart-5)" strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function VelocityChart({ data }: { data: Report["velocity"] }) {
  if (data.length === 0) return <Empty>No cycles have started yet.</Empty>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip {...TOOLTIP} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="planned" name="In cycle" fill="var(--chart-2)" radius={[8, 8, 0, 0]} maxBarSize={36} />
        <Bar dataKey="completed" name="Completed" fill="var(--chart-1)" radius={[8, 8, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CycleTimeChart({ data }: { data: Report["cycleTime"] }) {
  if (data.length === 0) return <Empty>Nothing was completed in this range.</Empty>;
  const rows = data.map((d) => ({ ...d, label: TASK_TYPES[d.type].label }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, rows.length * 44)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 80, bottom: 0, left: 8 }}>
        <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} unit="d" allowDecimals={false} domain={[0, (max: number) => Math.max(1, Math.ceil(max))]} />
        <YAxis type="category" dataKey="label" tick={AXIS} tickLine={false} axisLine={false} width={96} />
        <Tooltip
          {...TOOLTIP}
          formatter={(value, _n, item) => [`${value} days avg (${(item.payload as { count: number }).count} tasks)`, "Cycle time"]}
        />
        <Bar dataKey="days" fill="var(--chart-3)" radius={[0, 8, 8, 0]} maxBarSize={28} minPointSize={4}>
          <LabelList
            dataKey="days"
            position="right"
            style={AXIS}
            formatter={(v) => (Number(v) < 1 ? "under a day" : `${v} days`)}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ContentOutputChart({ data, clients }: { data: Report["contentOutput"]; clients: Report["contentClients"] }) {
  if (clients.length === 0) return <Empty>No reels, posts, carousels or stories published in these months.</Empty>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip {...TOOLTIP} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        {clients.map((c, i) => (
          <Bar
            key={c.id}
            dataKey={c.id}
            name={c.name}
            stackId="clients"
            fill={c.color}
            radius={i === clients.length - 1 ? [8, 8, 0, 0] : 0}
            maxBarSize={40}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

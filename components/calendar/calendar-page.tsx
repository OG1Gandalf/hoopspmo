"use client";

import { useState } from "react";
import { ContentCalendar, Segmented } from "./content-calendar";
import { TeamSchedule } from "./team-schedule";

type Tab = "content" | "schedule";

export function CalendarPage() {
  const [tab, setTab] = useState<Tab>("content");
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Calendar</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {tab === "content" ? "What goes live when, by publish date." : "Who is doing what this week."}
          </p>
        </div>
        <Segmented
          value={tab}
          onChange={(v) => setTab(v as Tab)}
          options={[
            { value: "content", label: "Content" },
            { value: "schedule", label: "Team schedule" },
          ]}
        />
      </header>
      {tab === "content" ? <ContentCalendar /> : <TeamSchedule />}
    </div>
  );
}

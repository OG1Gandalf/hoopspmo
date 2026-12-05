import type { Json } from "@/lib/supabase/database.types";
import type { TaskType } from "@/lib/types";

const text = (value: string) => ({ type: "text", text: value });
const heading = (value: string) => ({ type: "heading", attrs: { level: 3 }, content: [text(value)] });
const paragraph = (value?: string) => (value ? { type: "paragraph", content: [text(value)] } : { type: "paragraph" });
/** A grey-ish italic prompt the author overwrites. */
const prompt = (value: string) => ({
  type: "paragraph",
  content: [{ type: "text", text: value, marks: [{ type: "italic" }] }],
});
const checklist = (items: string[]) => ({
  type: "taskList",
  content: items.map((item) => ({ type: "taskItem", attrs: { checked: false }, content: [paragraph(item)] })),
});

type Section = { title: string; hint?: string; checklist?: string[] };

const OUTLINES: Record<TaskType, Section[]> = {
  reel: [
    { title: "Hook (first 3 seconds)", hint: "What stops the scroll?" },
    { title: "Concept", hint: "One-line idea and the story arc." },
    { title: "Shot list", checklist: ["Opening shot", "Product close-up", "Reaction / lifestyle shot", "End card"] },
    { title: "Music & caption", hint: "Track, caption, hashtags." },
    { title: "Before publishing", checklist: ["Client approved", "Cover frame picked", "Scheduled"] },
  ],
  post: [
    { title: "Message", hint: "What should people take away?" },
    { title: "Copy", hint: "Caption draft." },
    { title: "Visual", hint: "Design brief or reference link." },
    { title: "Before publishing", checklist: ["Client approved", "Hashtags added", "Scheduled"] },
  ],
  carousel: [
    { title: "Topic", hint: "What is this carousel about?" },
    { title: "Slides", checklist: ["Slide 1: hook", "Slide 2", "Slide 3", "Last slide: call to action"] },
    { title: "Caption", hint: "Caption draft." },
  ],
  story: [
    { title: "Idea", hint: "Poll, countdown, behind-the-scenes…" },
    { title: "Frames", checklist: ["Frame 1", "Frame 2", "Frame 3"] },
  ],
  ad_campaign: [
    { title: "Objective", hint: "Leads, sales, awareness?" },
    { title: "Audience", hint: "Location, age, interests." },
    { title: "Budget & schedule", hint: "Daily budget, start and end date." },
    { title: "Creatives", checklist: ["Primary creative", "Variation A", "Variation B", "Ad copy"] },
    { title: "Tracking", hint: "Pixel, UTM links, success metric." },
  ],
  shoot: [
    { title: "Location & time", hint: "Address, call time, contact on site." },
    { title: "Shot list", checklist: ["Hero shots", "B-roll", "Behind the scenes"] },
    { title: "Gear", checklist: ["Camera + lenses", "Lights", "Audio", "Batteries & cards"] },
    { title: "After the shoot", checklist: ["Footage backed up", "Shared with editor"] },
  ],
  edit: [
    { title: "Source footage", hint: "Link to the folder." },
    { title: "Edit notes", hint: "Style, pacing, music, text overlays." },
    { title: "Delivery", checklist: ["Rough cut", "Client feedback", "Final export"] },
  ],
  design: [
    { title: "Brief", hint: "What are we designing and where will it be used?" },
    { title: "References", hint: "Links and inspiration." },
    { title: "Deliverables", checklist: ["Draft", "Revisions", "Final files exported"] },
  ],
  copywriting: [
    { title: "Goal", hint: "Who is this for and what should they do?" },
    { title: "Draft", hint: "Write it here." },
    { title: "Review", checklist: ["Proofread", "Client approved"] },
  ],
  meeting: [
    { title: "Agenda", hint: "What do we need to cover?" },
    { title: "Notes" },
    { title: "Action items", checklist: ["Action item"] },
  ],
  admin: [{ title: "Details" }, { title: "Checklist", checklist: ["First step"] }],
  other: [{ title: "Details" }],
};

/** A starter outline for a task description, shaped by the task type. */
export function templateFor(type: TaskType): Json {
  const content = OUTLINES[type].flatMap((section) => [
    heading(section.title),
    section.checklist ? checklist(section.checklist) : section.hint ? prompt(section.hint) : paragraph(),
  ]);
  return { type: "doc", content } as Json;
}

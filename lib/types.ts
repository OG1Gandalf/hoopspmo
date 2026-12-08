/**
 * App-level types. The generated database types describe columns as plain strings;
 * these narrow the columns that are constrained by CHECK constraints in the schema.
 */

export const TASK_TYPE_KEYS = [
  "reel", "post", "carousel", "story", "ad_campaign", "shoot",
  "edit", "design", "copywriting", "meeting", "admin", "other",
] as const;
export type TaskType = (typeof TASK_TYPE_KEYS)[number];

export const PRIORITY_KEYS = ["urgent", "high", "medium", "low"] as const;
export type TaskPriority = (typeof PRIORITY_KEYS)[number];

export const PLATFORM_KEYS = [
  "instagram", "facebook", "youtube", "linkedin", "google_ads", "meta_ads", "other",
] as const;
export type Platform = (typeof PLATFORM_KEYS)[number];

export type StatusCategory = "todo" | "in_progress" | "review" | "done";
export type ProjectStatus = "active" | "on_hold" | "completed";
export type CycleStatus = "planned" | "active" | "completed";

export const MOOD_KEYS = ["great", "good", "ok", "tired", "sick"] as const;
export type Mood = (typeof MOOD_KEYS)[number];

export type Workspace = {
  id: string;
  name: string;
  timezone: string;
  week_starts_on: number;
  settings: Record<string, unknown>;
};

export type MemberRole = "owner" | "admin" | "member";

export type TeamMember = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  role_title: string | null;
  emoji_status: string | null;
  current_streak: number;
  xp: number;
  /** Workspace authz role (owner/admin/member). Job title stays in role_title. */
  member_role?: MemberRole;
};

export type WorkflowStatus = {
  id: string;
  /** Per-project board column (legacy workspace-default rows no longer exist). */
  projectId: string;
  name: string;
  emoji: string | null;
  color: string;
  /** Fractional index (text collate C). */
  position: string;
  category: StatusCategory;
  wipLimit: number | null;
  showsOnCalendar?: boolean;
};

export type Client = {
  id: string;
  name: string;
  logoUrl: string | null;
  brandColor: string;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  instagramHandle: string | null;
  notes: string | null;
  isArchived: boolean;
};

export type Project = {
  id: string;
  clientId: string | null;
  name: string;
  key: string;
  description: string | null;
  color: string;
  emoji: string;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
};

export type Label = { id: string; name: string; color: string };

export type CycleReport = {
  completed: number;
  unfinished: number;
  hoursLogged: number;
  topContributorId: string | null;
  goalMet: boolean;
};

export type Cycle = {
  id: string;
  name: string;
  goal: string | null;
  startDate: string;
  endDate: string;
  status: CycleStatus;
  completedAt: string | null;
  report: CycleReport | null;
};

/** A task as shown on a board card. Heavy fields (description) are loaded on demand. */
export type TaskCard = {
  id: string;
  projectId: string;
  number: number;
  key: string; // VEGA-12
  title: string;
  type: TaskType;
  statusId: string;
  priority: TaskPriority;
  assigneeId: string | null;
  reporterId: string | null;
  cycleId: string | null;
  boardRank: string | null;
  backlogRank: string | null;
  dueDate: string | null;
  publishDate: string | null;
  platform: Platform | null;
  estimateMinutes: number | null;
  storyPoints: number | null;
  parentTaskId: string | null;
  completedAt: string | null;
  createdAt: string;
  labelIds: string[];
  subtasksTotal: number;
  subtasksDone: number;
  commentCount: number;
  attachmentCount: number;
};

/** Everything the board needs besides tasks. */
export type WorkspaceMeta = {
  statuses: WorkflowStatus[];
  clients: Client[];
  projects: Project[];
  labels: Label[];
  cycles: Cycle[];
};

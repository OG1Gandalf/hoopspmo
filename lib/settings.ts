import { TASK_TYPE_KEYS, type TaskType, type Workspace } from "@/lib/types";

/** Workspace preferences stored in `workspaces.settings` (jsonb), with defaults. */
export type WorkspacePrefs = {
  storyPointsEnabled: boolean;
  soundsEnabled: boolean;
  leaderboardEnabled: boolean;
  autoRollover: boolean;
  /** "HH:MM" in the workspace timezone. Used by Phase 6 reminders. */
  standupReminder: string;
  disabledTaskTypes: TaskType[];
};

export const PREF_KEYS = {
  storyPointsEnabled: "story_points_enabled",
  soundsEnabled: "sounds_enabled",
  leaderboardEnabled: "leaderboard_enabled",
  autoRollover: "auto_rollover",
  standupReminder: "standup_reminder",
  disabledTaskTypes: "disabled_task_types",
} as const satisfies Record<keyof WorkspacePrefs, string>;

export function readPrefs(settings: Workspace["settings"]): WorkspacePrefs {
  const disabled = Array.isArray(settings[PREF_KEYS.disabledTaskTypes])
    ? (settings[PREF_KEYS.disabledTaskTypes] as unknown[]).filter((t): t is TaskType =>
        (TASK_TYPE_KEYS as readonly unknown[]).includes(t),
      )
    : [];
  const reminder = settings[PREF_KEYS.standupReminder];
  return {
    storyPointsEnabled: settings[PREF_KEYS.storyPointsEnabled] === true,
    soundsEnabled: settings[PREF_KEYS.soundsEnabled] === true,
    leaderboardEnabled: settings[PREF_KEYS.leaderboardEnabled] !== false,
    autoRollover: settings[PREF_KEYS.autoRollover] === true,
    standupReminder: typeof reminder === "string" && /^\d{2}:\d{2}$/.test(reminder) ? reminder : "10:00",
    disabledTaskTypes: disabled,
  };
}

export function writePrefs(settings: Workspace["settings"], prefs: WorkspacePrefs): Record<string, unknown> {
  const next: Record<string, unknown> = { ...settings };
  for (const key of Object.keys(PREF_KEYS) as (keyof WorkspacePrefs)[]) {
    next[PREF_KEYS[key]] = prefs[key];
  }
  return next;
}

/** Task types offered in pickers. Keeps `current` so an existing task never loses its type. */
export function enabledTaskTypes(settings: Workspace["settings"], current?: TaskType): TaskType[] {
  const disabled = new Set(readPrefs(settings).disabledTaskTypes);
  return TASK_TYPE_KEYS.filter((t) => !disabled.has(t) || t === current);
}

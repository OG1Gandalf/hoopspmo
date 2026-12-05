import type { Supabase } from "@/lib/supabase/client";
import type { ProjectStatus } from "@/lib/types";


export type ClientInput = {
  name: string;
  brandColor: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  instagramHandle: string;
  notes: string;
};

export type ProjectInput = {
  name: string;
  key: string;
  clientId: string | null;
  color: string;
  description: string;
  startDate: string;
  endDate: string;
};

const blankToNull = (value: string) => (value.trim() === "" ? null : value.trim());

function clientColumns(input: ClientInput) {
  return {
    name: input.name.trim(),
    brand_color: input.brandColor,
    contact_name: blankToNull(input.contactName),
    contact_phone: blankToNull(input.contactPhone),
    contact_email: blankToNull(input.contactEmail),
    instagram_handle: blankToNull(input.instagramHandle.replace(/^@/, "")),
    notes: blankToNull(input.notes),
  };
}

function projectColumns(input: ProjectInput) {
  return {
    name: input.name.trim(),
    key: input.key.trim().toUpperCase(),
    client_id: input.clientId,
    emoji: "",
    color: input.color,
    description: blankToNull(input.description),
    start_date: blankToNull(input.startDate),
    end_date: blankToNull(input.endDate),
  };
}

/** Turns "duplicate key" database errors into something a person can act on. */
function friendly(error: { code?: string; message: string }, key?: string): Error {
  if (error.code === "23505" && key) return new Error(`The key ${key.toUpperCase()} is already used by another project. Pick a different one.`);
  return new Error(error.message);
}

export async function createClient(supabase: Supabase, workspaceId: string, input: ClientInput, actorId: string | null) {
  const res = await supabase.from("clients").insert({ workspace_id: workspaceId, updated_by: actorId, ...clientColumns(input) });
  if (res.error) throw friendly(res.error);
}

export async function updateClient(supabase: Supabase, id: string, input: ClientInput, actorId: string | null) {
  const res = await supabase.from("clients").update({ updated_by: actorId, ...clientColumns(input) }).eq("id", id);
  if (res.error) throw friendly(res.error);
}

export async function setClientArchived(supabase: Supabase, id: string, archived: boolean, actorId: string | null) {
  const res = await supabase.from("clients").update({ is_archived: archived, updated_by: actorId }).eq("id", id);
  if (res.error) throw friendly(res.error);
}

export async function deleteClient(supabase: Supabase, id: string, actorId: string | null) {
  const res = await supabase.from("clients").update({ deleted_at: new Date().toISOString(), updated_by: actorId }).eq("id", id);
  if (res.error) throw friendly(res.error);
}

export async function createProject(supabase: Supabase, workspaceId: string, input: ProjectInput, actorId: string | null) {
  const res = await supabase.from("projects").insert({ workspace_id: workspaceId, updated_by: actorId, ...projectColumns(input) });
  if (res.error) throw friendly(res.error, input.key);
}

export async function updateProject(supabase: Supabase, id: string, input: ProjectInput, actorId: string | null) {
  const res = await supabase.from("projects").update({ updated_by: actorId, ...projectColumns(input) }).eq("id", id);
  if (res.error) throw friendly(res.error, input.key);
}

export async function setProjectStatus(supabase: Supabase, id: string, status: ProjectStatus, actorId: string | null) {
  const res = await supabase.from("projects").update({ status, updated_by: actorId }).eq("id", id);
  if (res.error) throw friendly(res.error);
}

export async function deleteProject(supabase: Supabase, id: string, actorId: string | null) {
  const res = await supabase.from("projects").update({ deleted_at: new Date().toISOString(), updated_by: actorId }).eq("id", id);
  if (res.error) throw friendly(res.error);
}

/** "Vega Helmets" -> VEGA, "Sky Line Builders" -> SLB; avoids keys that are already taken. */
export function suggestKey(name: string, taken: string[]): string {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  let base = words.length > 1 ? words.map((w) => w[0]).join("").slice(0, 4) : (words[0] ?? "").slice(0, 4);
  if (words.length > 1 && base.length < 3) base = words.join("").slice(0, 4);
  if (!/^[A-Z]/.test(base)) base = `P${base}`;
  base = base.slice(0, 8);
  if (base.length < 2) base = `${base || "P"}X`;
  let candidate = base;
  for (let n = 2; taken.includes(candidate); n += 1) candidate = `${base}${n}`.slice(0, 10);
  return candidate;
}


import type { Json } from "@/lib/supabase/database.types";

type DocNode = { type?: string; attrs?: { id?: string; label?: string }; content?: DocNode[]; text?: string };

/** All @mentioned profile ids in a Tiptap document (de-duplicated). */
export function extractMentionIds(doc: Json | null): string[] {
  const ids = new Set<string>();
  const walk = (node: DocNode | null | undefined) => {
    if (!node || typeof node !== "object") return;
    if (node.type === "mention" && node.attrs?.id) ids.add(node.attrs.id);
    node.content?.forEach(walk);
  };
  walk(doc as DocNode | null);
  return [...ids];
}

/** Plain-text preview of a Tiptap document (for notifications and activity lines). */
export function docToText(doc: Json | null, max = 140): string {
  const parts: string[] = [];
  const walk = (node: DocNode | null | undefined) => {
    if (!node || typeof node !== "object") return;
    if (node.type === "mention") parts.push(`@${node.attrs?.label ?? "someone"}`);
    else if (typeof node.text === "string") parts.push(node.text);
    node.content?.forEach(walk);
    if (node.type === "paragraph" || node.type === "heading") parts.push(" ");
  };
  walk(doc as DocNode | null);
  const text = parts.join("").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function isDocEmpty(doc: Json | null): boolean {
  return docToText(doc, 1).length === 0 && !JSON.stringify(doc ?? {}).includes('"image"') && !JSON.stringify(doc ?? {}).includes('"mention"');
}

"use client";

import { formatDistanceToNow, parseISO } from "date-fns";
import { Pencil, SmilePlus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { RichContent } from "@/components/editor/rich-content";
import { RichEditor } from "@/components/editor/rich-editor";
import { useIdentity } from "@/components/identity/identity-provider";
import { PersonAvatar } from "@/components/identity/person-avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { queryKeys } from "@/lib/hooks/query-keys";
import { useComments, useRefreshTask } from "@/lib/hooks/use-task-detail";
import { docToText, extractMentionIds, isDocEmpty } from "@/lib/mentions";
import {
  addComment, deleteComment, editComment, notifyMentions, setReaction, type TaskComment,
} from "@/lib/queries/task-details";
import { REACTIONS } from "@/lib/reactions";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { Json } from "@/lib/supabase/database.types";
import type { TaskCard } from "@/lib/types";

type Props = {
  task: TaskCard;
  typingNames: string[];
  onTyping: (typing: boolean) => void;
};

export function TaskComments({ task, typingNames, onTyping }: Props) {
  const { me, team, workspace } = useIdentity();
  const refresh = useRefreshTask();
  const { data: comments = [], isPending } = useComments(task.id);
  const [draft, setDraft] = useState<Json | null>(null);
  const [composerKey, setComposerKey] = useState(0);
  const [posting, setPosting] = useState(false);
  const typingTimer = useRef<number | undefined>(undefined);
  const key = queryKeys.comments(task.id);

  const people = useMemo(() => team.map((m) => ({ id: m.id, label: m.full_name })), [team]);

  // Never leave "…is typing" stuck on if the drawer closes.
  useEffect(() => () => {
    window.clearTimeout(typingTimer.current);
    onTyping(false);
  }, [onTyping]);

  const notify = async (body: Json, alreadyNotified: string[] = []) => {
    if (!me) return;
    const ids = extractMentionIds(body).filter((id) => id !== me.id && !alreadyNotified.includes(id));
    try {
      await notifyMentions(getBrowserSupabase(), {
        workspaceId: workspace.id, userIds: ids, actorName: me.full_name, taskKey: task.key, taskTitle: task.title, preview: docToText(body),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't notify mentioned teammates");
    }
  };

  const post = async () => {
    if (!me || posting) return;
    if (!draft || isDocEmpty(draft)) return;
    setPosting(true);
    try {
      await addComment(getBrowserSupabase(), task.id, me.id, draft);
      await notify(draft);
      setDraft(null);
      setComposerKey((k) => k + 1);
      onTyping(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't post the comment");
    }
    setPosting(false);
    await refresh(task.id, [key]);
  };

  const handleTyping = () => {
    onTyping(true);
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => onTyping(false), 2500);
  };

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    }
    await refresh(task.id, [key]);
  };

  return (
    <div className="space-y-4">
      {isPending ? <p className="text-sm text-muted-foreground">Loading comments…</p> : null}
      {!isPending && comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet. Be the first.</p>
      ) : null}

      <ul className="space-y-4" aria-label="Comments">
        {comments.map((comment) => (
          <CommentItem
            key={comment.id}
            comment={comment}
            task={task}
            meId={me?.id ?? null}
            onEdit={async (body) => {
              await run(() => editComment(getBrowserSupabase(), comment.id, body));
              await notify(body, extractMentionIds(comment.body));
            }}
            onDelete={() => run(() => deleteComment(getBrowserSupabase(), comment.id))}
            onReact={(emoji, on) => me ? run(() => setReaction(getBrowserSupabase(), comment.id, me.id, emoji, on)) : Promise.resolve()}
          />
        ))}
      </ul>

      <div className="space-y-1.5">
        <RichEditor
          key={composerKey}
          variant="mini"
          value={draft}
          onChange={(doc) => setDraft(doc)}
          onTyping={handleTyping}
          onSubmit={() => void post()}
          placeholder={me ? "Write a comment… @ to mention. Ctrl+Enter to send" : "Pick who you are (top right) to comment"}
          ariaLabel="Write a comment"
          people={people}
        />
        <div className="flex items-center justify-between gap-2">
          <p role="status" className="min-h-4 text-xs font-semibold text-muted-foreground">
            {typingNames.length > 0 ? `${typingNames.join(", ")} ${typingNames.length === 1 ? "is" : "are"} typing…` : ""}
          </p>
          <Button onClick={() => void post()} disabled={!me || posting || !draft || isDocEmpty(draft)}>
            {posting ? "Posting…" : "Comment"}
          </Button>
        </div>
      </div>
    </div>
  );
}

type ItemProps = {
  comment: TaskComment;
  task: TaskCard;
  meId: string | null;
  onEdit: (body: Json) => Promise<void>;
  onDelete: () => Promise<void>;
  onReact: (emoji: string, on: boolean) => Promise<void>;
};

function CommentItem({ comment, meId, onEdit, onDelete, onReact }: ItemProps) {
  const { team } = useIdentity();
  const author = team.find((m) => m.id === comment.authorId);
  const people = useMemo(() => team.map((m) => ({ id: m.id, label: m.full_name })), [team]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Json>(comment.body);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mine = meId !== null && comment.authorId === meId;

  const grouped = REACTIONS.map((reaction) => {
    const users = comment.reactions.filter((r) => r.emoji === reaction.id).map((r) => r.userId);
    return { ...reaction, count: users.length, mine: meId !== null && users.includes(meId), names: users.map((id) => team.find((m) => m.id === id)?.full_name ?? "someone") };
  });

  return (
    <li className="flex gap-2.5">
      {author ? <PersonAvatar person={author} /> : <span aria-hidden className="size-8 rounded-full bg-muted" />}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-bold">{author?.full_name ?? "Someone"}</span>
          <time dateTime={comment.createdAt} className="text-xs text-muted-foreground" title={new Date(comment.createdAt).toLocaleString()}>
            {formatDistanceToNow(parseISO(comment.createdAt), { addSuffix: true })}
          </time>
          {comment.editedAt ? <span className="text-xs italic text-muted-foreground">(edited)</span> : null}
        </p>

        {editing ? (
          <div className="space-y-1.5">
            <RichEditor variant="mini" value={draft} onChange={setDraft} ariaLabel="Edit comment" people={people} placeholder="Edit your comment" autoFocus />
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={isDocEmpty(draft)}
                onClick={async () => {
                  await onEdit(draft);
                  setEditing(false);
                }}
              >
                Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setDraft(comment.body); setEditing(false); }}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <RichContent doc={comment.body} />
          </div>
        )}

        {!editing ? (
          <div className="flex flex-wrap items-center gap-1">
            {grouped.filter((g) => g.count > 0).map((g) => (
              <button
                key={g.id}
                type="button"
                title={g.names.join(", ")}
                aria-pressed={g.mine}
                aria-label={`${g.label} ${g.count}${g.mine ? ", you reacted" : ""}`}
                onClick={() => void onReact(g.id, !g.mine)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-xs font-bold outline-none aria-pressed:border-primary aria-pressed:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <g.icon className="size-3.5" aria-hidden /> {g.count}
              </button>
            ))}
            {meId ? (
              <Popover>
                <PopoverTrigger render={<Button variant="ghost" size="icon-xs" aria-label="Add reaction" />}>
                  <SmilePlus aria-hidden />
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto flex-row gap-1 p-1.5">
                  {grouped.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      aria-label={g.label}
                      onClick={() => void onReact(g.id, !g.mine)}
                      className="grid size-8 place-items-center rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <g.icon className="size-4" aria-hidden />
                    </button>
                  ))}
                </PopoverContent>
              </Popover>
            ) : null}
            {mine ? (
              <span className="ml-auto flex items-center gap-0.5">
                <Button variant="ghost" size="icon-xs" aria-label="Edit comment" onClick={() => { setDraft(comment.body); setEditing(true); }}>
                  <Pencil aria-hidden />
                </Button>
                {confirmDelete ? (
                  <span className="flex items-center gap-1 text-xs font-semibold">
                    Delete?
                    <Button variant="destructive" size="xs" onClick={() => void onDelete()}>Yes</Button>
                    <Button variant="ghost" size="xs" onClick={() => setConfirmDelete(false)}>No</Button>
                  </span>
                ) : (
                  <Button variant="ghost" size="icon-xs" aria-label="Delete comment" onClick={() => setConfirmDelete(true)}>
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

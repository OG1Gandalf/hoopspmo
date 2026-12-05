"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import {
  Bold, Heading3, ImagePlus, Italic, Link2, List, ListChecks, ListOrdered, Redo2, Strikethrough, Undo2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { normalizeUrl } from "@/lib/attachments";
import type { Json } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import { buildExtensions } from "./extensions";
import type { MentionPerson } from "./mention-suggestion";

const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] };

type Props = {
  value: Json | null;
  onChange: (doc: Json) => void;
  placeholder: string;
  people: MentionPerson[];
  ariaLabel: string;
  variant?: "full" | "mini";
  autoFocus?: boolean;
  /** Ctrl/Cmd+Enter */
  onSubmit?: () => void;
  onTyping?: () => void;
  onBlur?: () => void;
  className?: string;
  /** Rendered on the right side of the toolbar (e.g. a template picker). */
  toolbarExtra?: ReactNode;
  /** Lets the parent drive the editor (e.g. insert a template). */
  editorRef?: RefObject<Editor | null>;
};

export function RichEditor({
  value, onChange, placeholder, people, ariaLabel, variant = "full", autoFocus, onSubmit, onTyping, onBlur, className, toolbarExtra, editorRef,
}: Props) {
  // Latest callbacks live in a ref so the editor isn't rebuilt on every render.
  // `people` must be memoised by the caller (it only changes if the team does).
  const cbs = useRef({ onChange, onSubmit, onTyping, onBlur });
  useEffect(() => {
    cbs.current = { onChange, onSubmit, onTyping, onBlur };
  });

  const extensions = useMemo(
    () => buildExtensions({ placeholder, getPeople: () => people }),
    [placeholder, people],
  );

  const editor = useEditor({
    extensions,
    content: (value as object | null) ?? EMPTY_DOC,
    immediatelyRender: false,
    autofocus: autoFocus ? "end" : false,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": ariaLabel,
        class: cn("tiptap-content outline-none", variant === "full" ? "min-h-40 px-3 py-2.5" : "min-h-16 px-3 py-2"),
      },
      handleKeyDown: (_view, event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && cbs.current.onSubmit) {
          event.preventDefault();
          cbs.current.onSubmit();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      cbs.current.onChange(ed.getJSON() as Json);
      cbs.current.onTyping?.();
    },
    onBlur: () => cbs.current.onBlur?.(),
  });

  useEffect(() => {
    if (editorRef) editorRef.current = editor;
  }, [editor, editorRef]);

  // Pick up changes made elsewhere (a teammate's edit) unless this editor is being used right now.
  useEffect(() => {
    if (!editor || editor.isFocused) return;
    const next = (value as object | null) ?? EMPTY_DOC;
    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(next)) {
      editor.commands.setContent(next, { emitUpdate: false });
    }
  }, [editor, value]);

  return (
    <div
      className={cn(
        "rounded-xl border border-input bg-card transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30",
        className,
      )}
    >
      <Toolbar editor={editor} variant={variant} extra={toolbarExtra} />
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ editor, variant, extra }: { editor: Editor | null; variant: "full" | "mini"; extra?: ReactNode }) {
  if (!editor) return <div className="h-9 border-b border-border" />;
  const full = variant === "full";

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-border px-1.5 py-1" role="toolbar" aria-label="Formatting">
      <Tool label="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold />
      </Tool>
      <Tool label="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic />
      </Tool>
      <Tool label="Strikethrough" active={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough />
      </Tool>
      {full ? (
        <Tool label="Heading" active={editor.isActive("heading")} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
          <Heading3 />
        </Tool>
      ) : null}
      <Tool label="Bulleted list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List />
      </Tool>
      <Tool label="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered />
      </Tool>
      {full ? (
        <Tool label="Checklist" active={editor.isActive("taskList")} onClick={() => editor.chain().focus().toggleTaskList().run()}>
          <ListChecks />
        </Tool>
      ) : null}
      <UrlTool
        label="Link"
        icon={<Link2 />}
        active={editor.isActive("link")}
        onApply={(url) => editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run()}
        onRemove={editor.isActive("link") ? () => editor.chain().focus().unsetLink().run() : undefined}
      />
      {full ? (
        <UrlTool
          label="Image from URL"
          icon={<ImagePlus />}
          onApply={(url) => editor.chain().focus().setImage({ src: url }).run()}
        />
      ) : null}
      {full ? (
        <>
          <Tool label="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
            <Undo2 />
          </Tool>
          <Tool label="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
            <Redo2 />
          </Tool>
        </>
      ) : null}
      {extra ? <div className="ml-auto">{extra}</div> : null}
    </div>
  );
}

function Tool({
  label, active, disabled, onClick, children,
}: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      type="button"
      variant={active ? "secondary" : "ghost"}
      size="icon-sm"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the selection in the editor while clicking the toolbar.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function UrlTool({
  label, icon, active, onApply, onRemove,
}: { label: string; icon: ReactNode; active?: boolean; onApply: (url: string) => void; onRemove?: () => void }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const clean = normalizeUrl(url);
    if (!clean) {
      setError("Enter a web address starting with http:// or https://");
      return;
    }
    onApply(clean);
    setUrl("");
    setError(null);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant={active ? "secondary" : "ghost"}
            size="icon-sm"
            aria-label={label}
            title={label}
            onMouseDown={(e) => e.preventDefault()}
          />
        }
      >
        {icon}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="grid gap-2"
        >
          <label className="text-xs font-semibold" htmlFor={`url-${label}`}>
            {label}
          </label>
          <Input id={`url-${label}`} autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
          {error ? <p role="alert" className="text-xs font-semibold text-destructive">{error}</p> : null}
          <div className="flex gap-2">
            <Button type="submit" size="sm">Apply</Button>
            {onRemove ? (
              <Button type="button" size="sm" variant="ghost" onClick={() => { onRemove(); setOpen(false); }}>
                Remove link
              </Button>
            ) : null}
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

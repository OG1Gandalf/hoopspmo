"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useMemo, useRef } from "react";
import type { Json } from "@/lib/supabase/database.types";
import { buildExtensions } from "./extensions";

/** Read-only rendering of a saved Tiptap document (comments). */
export function RichContent({ doc }: { doc: Json }) {
  const extensions = useMemo(() => buildExtensions({ getPeople: () => [] }), []);
  const editor = useEditor({
    extensions,
    content: doc as object,
    editable: false,
    immediatelyRender: false,
    editorProps: { attributes: { class: "tiptap-content" } },
  });

  const last = useRef(JSON.stringify(doc));
  useEffect(() => {
    const next = JSON.stringify(doc);
    if (editor && next !== last.current) {
      last.current = next;
      editor.commands.setContent(doc as object, { emitUpdate: false });
    }
  }, [editor, doc]);

  return <EditorContent editor={editor} />;
}

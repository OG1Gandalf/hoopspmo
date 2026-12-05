import Image from "@tiptap/extension-image";
import Mention from "@tiptap/extension-mention";
import Placeholder from "@tiptap/extension-placeholder";
import { TaskItem } from "@tiptap/extension-task-item";
import { TaskList } from "@tiptap/extension-task-list";
import StarterKit from "@tiptap/starter-kit";
import { createMentionSuggestion, type MentionPerson } from "./mention-suggestion";

/** The one set of Tiptap extensions used for editing and for read-only rendering. */
export function buildExtensions(options: { placeholder?: string; getPeople: () => MentionPerson[] }) {
  return [
    // StarterKit v3 already bundles Link, lists, history, etc.
    StarterKit.configure({
      heading: { levels: [2, 3] },
      link: {
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      },
    }),
    ...(options.placeholder ? [Placeholder.configure({ placeholder: options.placeholder })] : []),
    TaskList,
    TaskItem.configure({ nested: true }),
    Image.configure({ HTMLAttributes: { class: "rounded-lg" } }),
    Mention.configure({
      HTMLAttributes: { class: "mention" },
      suggestion: createMentionSuggestion(options.getPeople),
    }),
  ];
}

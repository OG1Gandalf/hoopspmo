import type { SuggestionKeyDownProps, SuggestionOptions, SuggestionProps } from "@tiptap/suggestion";

export type MentionPerson = { id: string; label: string };

/**
 * "@name" autocomplete for Tiptap. The popup is plain DOM (no extra dependency) and is
 * keyboard-driven: arrows to move, Enter/Tab to pick, Escape to dismiss.
 */
export function createMentionSuggestion(getPeople: () => MentionPerson[]): Omit<SuggestionOptions<MentionPerson>, "editor"> {
  return {
    char: "@",
    items: ({ query }) =>
      getPeople()
        .filter((p) => p.label.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 6),
    render: () => {
      let popup: HTMLDivElement | null = null;
      let selected = 0;
      let current: SuggestionProps<MentionPerson> | null = null;

      const draw = () => {
        if (!popup || !current) return;
        popup.replaceChildren();
        if (current.items.length === 0) {
          const empty = document.createElement("div");
          empty.className = "px-3 py-2 text-sm text-muted-foreground";
          empty.textContent = "No one by that name";
          popup.append(empty);
        }
        current.items.forEach((item, index) => {
          const option = document.createElement("button");
          option.type = "button";
          option.setAttribute("role", "option");
          option.setAttribute("aria-selected", String(index === selected));
          option.className =
            "flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm font-medium aria-selected:bg-accent aria-selected:text-accent-foreground";
          option.textContent = `@${item.label}`;
          // mousedown (not click) so the editor keeps focus.
          option.addEventListener("mousedown", (event) => {
            event.preventDefault();
            current?.command(item);
          });
          popup?.append(option);
        });
        const rect = current.clientRect?.();
        if (rect) {
          popup.style.left = `${Math.min(rect.left, window.innerWidth - 220)}px`;
          popup.style.top = `${rect.bottom + 6}px`;
        }
      };

      return {
        onStart: (props) => {
          current = props;
          selected = 0;
          popup = document.createElement("div");
          popup.setAttribute("role", "listbox");
          popup.setAttribute("aria-label", "Mention a teammate");
          popup.className =
            "fixed z-[100] w-52 rounded-xl bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10";
          document.body.append(popup);
          draw();
        },
        onUpdate: (props) => {
          current = props;
          selected = Math.min(selected, Math.max(0, props.items.length - 1));
          draw();
        },
        onKeyDown: ({ event }: SuggestionKeyDownProps) => {
          if (!current) return false;
          const count = current.items.length;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            if (count === 0) return true;
            selected = (selected + (event.key === "ArrowDown" ? 1 : count - 1)) % count;
            draw();
            return true;
          }
          if (event.key === "Enter" || event.key === "Tab") {
            const item = current.items[selected];
            if (!item) return false;
            current.command(item);
            return true;
          }
          return false;
        },
        onExit: () => {
          popup?.remove();
          popup = null;
          current = null;
        },
      };
    },
  };
}

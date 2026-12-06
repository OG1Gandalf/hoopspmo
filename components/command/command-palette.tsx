"use client";

import { Moon, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useNewTask } from "@/components/task/new-task-provider";
import {
  Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut,
} from "@/components/ui/command";
import { TypeIcon } from "@/components/glyphs";
import { NAV_ITEMS } from "@/components/shell/nav-items";
import { useOpenTask } from "@/lib/hooks/use-open-task";
import { useTasks, useWorkspaceMeta } from "@/lib/hooks/use-workspace-data";

export const OPEN_PALETTE_EVENT = "hoops:open-palette";
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT));

/** Ctrl/⌘+K: jump to a task, project or screen, or run an action. */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { setTheme, resolvedTheme } = useTheme();
  // Defer the heavy workspace fetch until the palette is actually opened.
  const { tasks } = useTasks({ enabled: open });
  const { meta } = useWorkspaceMeta({ enabled: open });
  const { openTask } = useOpenTask();
  const { openNewTask } = useNewTask();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
  }, []);

  const run = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Search and commands" description="Find a task, project or screen, or run a command">
      <Command>
      <CommandInput placeholder="Search tasks, projects, screens…" />
      <CommandList>
        <CommandEmpty>Nothing found</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem value="new task create add" onSelect={() => run(() => openNewTask())}>
            <Plus aria-hidden /> New task <CommandShortcut>C</CommandShortcut>
          </CommandItem>
          <CommandItem
            value="toggle dark light theme mode"
            onSelect={() => run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}
          >
            <Moon aria-hidden /> Toggle dark mode
          </CommandItem>
        </CommandGroup>
        <CommandGroup heading="Go to">
          {NAV_ITEMS.map((item) => (
            <CommandItem key={item.href} value={`go ${item.label}`} onSelect={() => run(() => router.push(item.href))}>
              <item.icon className={item.tint} aria-hidden /> {item.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Projects">
          {meta.projects.map((p) => (
            <CommandItem key={p.id} value={`project ${p.name} ${p.key}`} onSelect={() => run(() => router.push(`/projects/${p.id}/board`))}>
              {p.name}
              <CommandShortcut>{p.key}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Tasks">
          {tasks.map((t) => (
            <CommandItem key={t.id} value={`${t.key} ${t.title}`} onSelect={() => run(() => openTask(t.key))}>
              <TypeIcon type={t.type} className="size-4 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{t.title}</span>
              <CommandShortcut>{t.key}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
      </Command>
    </CommandDialog>
  );
}

"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { circleButton } from "./top-nav";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // Icons switch via CSS (dark: variant), so there is no hydration mismatch.
  return (
    <button
      type="button"
      aria-label="Toggle dark mode"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className={`${circleButton} hidden sm:grid`}
    >
      <Sun className="dark:hidden" />
      <Moon className="hidden dark:block" />
    </button>
  );
}

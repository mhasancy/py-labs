"use client";

import { useState } from "react";
import { Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui";
import { NavTooltip } from "@/components/nav-tooltip";
import type { Theme } from "@/lib/theme";

interface ThemeToggleProps {
  initialTheme?: Theme;
}

export function ThemeToggle({ initialTheme = "dark" }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);

    // Instant DOM class toggle: 0ms latency
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    // The browser keeps the choice in a cookie the server reads on the next
    // page; no server request is needed to store it.
    try {
      document.cookie = `MahadiLabs_theme=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore in restricted environments
    }
  };

  return (
    <NavTooltip
      label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      <Button
        variant="ghost"
        size="icon"
        type="button"
        onClick={toggle}
        aria-label={
          theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
        }
        data-testid="button-theme"
      >
        {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
      </Button>
    </NavTooltip>
  );
}

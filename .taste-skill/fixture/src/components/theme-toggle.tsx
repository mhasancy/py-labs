"use client";

import { useTransition, useState } from "react";
import { Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui";
import { NavTooltip } from "@/components/nav-tooltip";
import { setThemeCookieAction } from "@/app/actions/theme";
import type { Theme } from "@/lib/theme";

interface ThemeToggleProps {
  initialTheme?: Theme;
}

export function ThemeToggle({ initialTheme = "dark" }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [, startTransition] = useTransition();

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);

    // Instant DOM class toggle: 0ms latency
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }

    // Direct browser cookie sync for instantaneous navigation persistence
    try {
      document.cookie = `MahadiLabs_theme=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore in restricted environments
    }

    // Asynchronous background persistence to server cookies
    startTransition(async () => {
      await setThemeCookieAction(next);
    });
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
        {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
      </Button>
    </NavTooltip>
  );
}

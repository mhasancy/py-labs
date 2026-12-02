"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui-select";

export type SeasonPickerOption = { value: string; label: string; href: string };

/**
 * Leaderboard season picker (X5). The server works out every option's link
 * (keeping the course tab), so picking one is a plain navigation; the page
 * reads the board from the query string.
 */
export function SeasonPicker({ options, value }: { options: SeasonPickerOption[]; value: string }) {
  const router = useRouter();
  return (
    <Select
      id="leaderboard-season"
      aria-label="Season"
      data-testid="leaderboard-season"
      options={options.map(({ value: option, label }) => ({ value: option, label }))}
      value={value}
      onValueChange={(next) => {
        const href = options.find((option) => option.value === next)?.href;
        if (href) router.push(href, { scroll: false });
      }}
      className="min-w-0 shrink sm:w-80"
    />
  );
}

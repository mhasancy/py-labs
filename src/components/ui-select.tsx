/**
 * The kit's Select, apart from ui.tsx: it carries a listbox library that only
 * the pages with a select should load.
 */
import {
  Select as ShadSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type SelectOption = {
  value: string;
  label: string;
};

/**
 * A themed select built on Radix's listbox. The trigger borrows the input
 * chrome, and the popup reuses the nav menu's card, blur and entrance
 * animation, so it never falls back to an OS-rendered dropdown. Passing `name`
 * still submits the value through a hidden native select for form actions.
 */
export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  name,
  required,
  disabled,
  placeholder,
  id,
  className,
  "aria-label": ariaLabel,
  "data-testid": dataTestId,
}: {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "data-testid"?: string;
}) {
  return (
    <ShadSelect
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      name={name}
      required={required}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        data-testid={dataTestId}
        className={cn(
          "h-11 pointer-fine:h-10 w-full rounded-md border border-input bg-popover px-3 text-base text-foreground shadow-none transition-colors duration-(--motion-quick) hover:border-muted-foreground",
          "data-[size=default]:h-11 pointer-fine:data-[size=default]:h-10 data-[size=sm]:h-10",
          "",
          "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary-border focus-visible:outline-none",
          "data-[placeholder]:text-muted-foreground",
          "[&_svg]:transition-transform [&_svg]:duration-(--motion-quick) [&_svg]:ease-crisp data-[state=open]:[&_svg]:rotate-180",
          className,
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        position="popper"
        sideOffset={6}
        className="min-w-[var(--radix-select-trigger-width)] rounded-lg border border-border bg-popover p-1.5 shadow-card"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="cursor-pointer rounded-md py-2 pr-column pl-3 text-sm text-foreground focus:bg-muted focus:text-foreground"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </ShadSelect>
  );
}

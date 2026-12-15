"use client";

/**
 * A password field with a show/hide toggle. The eye button is type="button"
 * so it never submits the surrounding form, and the input keeps every prop it
 * was given (name, autoComplete, value, onChange, pattern, …).
 */
import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui";

export function PasswordInput({
  className,
  "data-testid": testId,
  ...rest
}: React.ComponentProps<typeof Input> & { "data-testid"?: string }) {
  const [show, setShow] = useState(false);
  const generated = useId();
  // The toggle controls the input, so both share the input's id (a Field label may supply it).
  const id = rest.id ?? generated;

  return (
    <div className="relative">
      <Input
        {...rest}
        id={id}
        type={show ? "text" : "password"}
        data-testid={testId}
        className={`pr-affix ${className ?? ""}`}
      />
      <button
        type="button"
        onClick={() => setShow((visible) => !visible)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        aria-controls={id}
        className="tap absolute top-1/2 right-0 flex size-9 sm:right-1 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
        data-testid={testId ? `${testId}-toggle` : undefined}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

import type { ReactNode } from "react";
import { isPlaceholderEmail } from "@/lib/account-rules";

type UserHandleProps = {
  username?: string | null;
  email?: string | null;
  className?: string;
  size?: "xs" | "sm" | "md" | "lg";
};

/**
 * Standardized, readable user handle display matching platform theme.
 * Adds a clear space after the primary-accented '@' sign and uses the clean sans font.
 */
export function UserHandle({
  username,
  email,
  className = "",
  size = "sm",
}: UserHandleProps): ReactNode {
  let handle = username;
  if (!handle && email) {
    handle = isPlaceholderEmail(email) ? "learner" : email;
  }
  if (!handle) {
    return <span className="text-muted-foreground">-</span>;
  }

  const sizeClasses = {
    xs: "text-xs",
    sm: "text-sm",
    md: "text-base",
    lg: "text-lg font-semibold",
  }[size];

  return (
    <span
      className={`inline-flex items-center font-sans tracking-normal ${sizeClasses} ${className}`}
    >
      <span className="font-semibold text-primary-text select-none mr-1">@</span>
      <span className="font-sans font-medium text-foreground">{handle}</span>
    </span>
  );
}

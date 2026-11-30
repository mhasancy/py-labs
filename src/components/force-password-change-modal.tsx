"use client";

import { useEffect, useState, type ComponentType } from "react";
import { readCookie } from "@/lib/browser-cookie";

/** Shows the required password change when the account needs it; the form loads only then. */
export function ForcePasswordChangeModal() {
  const [Form, setForm] = useState<ComponentType | null>(null);

  useEffect(() => {
    const needed = readCookie("pylabs_require_password_upgrade") === "1" || window.location.search.includes("upgrade_password=1");
    if (!needed) return;
    let cancelled = false;
    void import("./force-password-change-form").then((module) => {
      if (!cancelled) setForm(() => module.ForcePasswordChangeForm);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return Form ? <Form /> : null;
}

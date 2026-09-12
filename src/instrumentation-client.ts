import { reportClientError } from "./lib/client-error";
try {
  window.addEventListener("error", () => reportClientError("client_runtime"));
  window.addEventListener("unhandledrejection", () => reportClientError("client_rejection"));
} catch {
  // Monitoring must not prevent application hydration.
}

import { FileText, KeyRound, ListChecks, ShieldQuestion, Smartphone, Trophy } from "lucide-react";
import { GoogleMark } from "@/components/google-mark";
import { CodeWindow, Eyebrow } from "@/components/run-it";

/**
 * The Run it side column beside the sign-in and recovery forms (R5). Display
 * only: the form beside it owns the page `h1`, so these use `h2`.
 */
export function SignInAside() {
  return (
    <div className="space-y-6" data-testid="signin-aside">
      <div className="space-y-3">
        <Eyebrow>Your PyLabs ID</Eyebrow>
        <h2 className="text-2xl font-bold leading-snug tracking-tight sm:text-3xl">Pick up where you left off</h2>
      </div>
      <CodeWindow
        file="welcome_back.py"
        label="A small program that greets you back"
        lines={['name = "you"', 'print(f"Welcome back, {name}!")']}
        output="Welcome back, you!"
      />
      <ul className="space-y-3 text-sm">
        {[
          { icon: ListChecks, text: "Lessons, Lab passes and quiz marks" },
          { icon: Trophy, text: "XP, level and your season standing" },
          { icon: FileText, text: "Notes, bookmarks and Drive files" },
        ].map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3">
            <Icon size={16} className="shrink-0 text-primary-text" aria-hidden="true" />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The recovery methods the forgot form offers, read like a checklist. */
export function RecoverAside() {
  return (
    <div className="space-y-6" data-testid="recover-aside">
      <div className="space-y-3">
        <Eyebrow>Ways back in</Eyebrow>
        <h2 className="text-2xl font-bold leading-snug tracking-tight sm:text-3xl">Locked out? Use a method you set up</h2>
        <p className="text-base leading-relaxed text-muted-foreground">
          Recovery works with the methods saved on your ID from the Account page.
        </p>
      </div>
      <ul className="divide-y divide-border-subtle overflow-hidden rounded-xl border border-border bg-popover text-sm shadow-card">
        {[
          { icon: <ShieldQuestion size={16} className="text-primary-text" aria-hidden="true" />, title: "Security questions", body: "Answer the two private questions you saved." },
          { icon: <GoogleMark size={16} />, title: "Google", body: "Continue with the Google account linked to your ID." },
          { icon: <Smartphone size={16} className="text-primary-text" aria-hidden="true" />, title: "SMS code", body: "Get a code on the phone number you verified." },
          { icon: <KeyRound size={16} className="text-primary-text" aria-hidden="true" />, title: "New password", body: "Then choose a new password; other devices are signed out." },
        ].map((item) => (
          <li key={item.title} className="flex items-start gap-3 px-4 py-3">
            <span className="mt-0.5 shrink-0">{item.icon}</span>
            <span>
              <span className="block font-medium text-foreground">{item.title}</span>
              <span className="block text-muted-foreground">{item.body}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

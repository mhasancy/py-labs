import { CodeWindow } from "@/components/run-it";
import { PHONE_RECOVERY_ENABLED } from "@/lib/recovery-channels";

/**
 * The field beside the sign-in and recovery forms. Display only: the form owns
 * the page `h1`, so these use `h2`.
 */
export function SignInAside() {
  return (
    <div className="flex h-full flex-col justify-center gap-group" data-testid="signin-aside">
      <p className="max-w-xl text-headline text-balance">Pick up where you left off</p>
      <div className="max-w-xl space-y-block">
        <CodeWindow
          file="welcome_back.py"
          label="A small program that greets you back"
          lines={['name = "you"', { text: 'print(f"Welcome back, {name}!")', mark: "now" }]}
          output="Welcome back, you!"
        />
        <p className="text-base">
          Your lessons, Lab passes and quiz marks are here, with your XP, your season standing, your notes and your Drive files.
        </p>
      </div>
    </div>
  );
}

const METHODS = [
  { title: "Security questions", body: "Answer the two private questions you saved." },
  { title: "Google", body: "Continue with the Google account linked to your ID." },
  ...(PHONE_RECOVERY_ENABLED ? [{ title: "SMS code", body: "Get a code on the phone number you verified." }] : []),
  { title: "Administrator help", body: "Ask for a supervised one-time reset in this browser." },
];

/** The recovery methods the forgot form offers, in plain words. */
export function RecoverAside() {
  return (
    <div className="flex h-full flex-col justify-center gap-group" data-testid="recover-aside">
      <div>
        <p className="max-w-xl text-headline text-balance">Locked out? Use a method you set up</p>
        <p className="mt-4 max-w-lg text-lede">
          Recovery works with the methods saved on your ID from the Account page. Then you choose a new password, and other devices
          are signed out.
        </p>
      </div>
      <ul className="grid max-w-xl gap-x-column sm:grid-cols-2">
        {METHODS.map((item) => (
          <li key={item.title} className="border-t-2 border-primary-foreground py-3">
            <p className="font-semibold">{item.title}</p>
            <p className="text-base">{item.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

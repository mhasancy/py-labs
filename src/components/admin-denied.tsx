import { ButtonLink } from "@/components/ui";

/** What a signed-in learner sees on an admin page. A plain function, so the page itself renders it. */
export function adminDenied() {
  return (
    <div className="page-center">
      <section className="scope max-w-xl space-y-4 py-2" aria-labelledby="admin-denied-title">
        <h1 id="admin-denied-title" className="text-title">
          You need an admin account
        </h1>
        <p className="text-lede text-muted-foreground">This console is only available to administrators.</p>
        <ButtonLink href="/dashboard">Go to your dashboard</ButtonLink>
      </section>
    </div>
  );
}

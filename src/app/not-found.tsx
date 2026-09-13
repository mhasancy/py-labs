import Link from "next/link";
import { Compass, Library } from "lucide-react";
import { ButtonLink, Card } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center px-4 py-12">
      <Card className="w-full space-y-5 p-7 text-center sm:p-10 glass-card border border-primary/20 pop-in gradient-border-spin">
        <Compass size={30} className="mx-auto text-primary spin-slow" />
        <div className="space-y-2">
          <p className="font-mono text-sm font-semibold tracking-[0.16em] uppercase text-primary">
            [ 404: Not Found ]
          </p>
          <h1 className="text-3xl font-semibold">That page is not here</h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-fg">
            The address may be outdated, or the page may have moved. You can
            continue with the course or browse the reference library.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          <ButtonLink href="/course">Browse the course</ButtonLink>
          <ButtonLink href="/reference" variant="outline">
            <Library size={16} /> Reference library
          </ButtonLink>
        </div>
        <Link
          href="/"
          className="inline-block text-sm font-medium text-primary hover:underline"
        >
          Back to the home page
        </Link>
      </Card>
    </main>
  );
}

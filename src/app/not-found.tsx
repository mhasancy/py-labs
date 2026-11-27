import Link from "next/link";
import { Compass, Library } from "lucide-react";
import { ButtonLink, Card } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="page-center pop-in">
      <Card className="w-full max-w-xl space-y-5 p-7 text-center sm:p-10 glass-card border border-primary-border gradient-border-spin">
        <Compass size={30} className="mx-auto text-primary-text spin-slow" />
        <div className="space-y-2">
          <p className="font-mono text-sm font-semibold tracking-[0.16em] uppercase text-primary-text">
            [ 404: Not Found ]
          </p>
          <h1 className="text-3xl font-semibold">That page is not here</h1>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">
            The address may be outdated, or the page may have moved. You can
            pick a course or browse the reference library.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          <ButtonLink href="/courses">Browse courses</ButtonLink>
          <ButtonLink href="/reference" variant="outline">
            <Library size={16} /> Reference library
          </ButtonLink>
        </div>
        <Link
          href="/"
          className="inline-flex min-h-6 items-center text-sm font-medium text-primary-text hover:underline"
        >
          Back to the home page
        </Link>
      </Card>
    </div>
  );
}

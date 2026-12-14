import { PrintJoinCardButton } from "@/components/print-join-card-button";

/**
 * A class's join card (competitor review plan T7): hidden on screen, it is the
 * only thing printed from a teacher's class page (see `.class-page` in
 * globals.css), so a teacher can put the code on the board or the wall.
 */
export function ClassJoinCard({ name, code, classesUrl }: { name: string; code: string; classesUrl: string }) {
  const address = classesUrl.replace(/^https?:\/\//, "");
  return (
    <div className="join-card space-y-block" data-testid="join-card">
      <p className="text-headline">{name}</p>
      <p className="text-sm text-muted-foreground">Join the class on PyLabs with this code:</p>
      <p className="font-mono text-page">{code}</p>
      <ol className="list-decimal space-y-1 pl-block text-base">
        <li>
          Open <strong>{address}</strong>
        </li>
        <li>Sign in or create a free ID</li>
        <li>Type the code and press Join</li>
      </ol>
    </div>
  );
}

export { PrintJoinCardButton };

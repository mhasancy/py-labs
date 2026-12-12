import type { Metadata } from "next";
import { FlashcardDeck } from "@/components/flashcard-deck";
import { MODULES, STATS, moduleQuestions } from "@/content";
import { currentUser } from "@/lib/session";
import { publicQuestion } from "@/lib/assessment-contract";

export const metadata: Metadata = {
  title: "Python flashcards",
  description: `Free Python flashcards built from ${STATS.questions} real quiz questions: flip a card, check the answer and learn syntax, output and common bugs at your own pace.`,
};

const KEYS: { keys: string[]; does: string }[] = [
  { keys: ["Space", "Enter"], does: "Flip the focused card" },
  { keys: ["←", "→"], does: "Previous or next card" },
  { keys: ["1"], does: "Still learning, after flipping" },
  { keys: ["2"], does: "Know it, after flipping" },
];

export default async function FlashcardsPage({ searchParams }: { searchParams?: Promise<{ deck?: string | string[] }> } = {}) {
  const [user, { deck }] = await Promise.all([currentUser(), searchParams ?? Promise.resolve({ deck: undefined })]);
  const decks = await Promise.all(MODULES.map(async (courseModule) => ({
    id: courseModule.id,
    title: courseModule.title,
    // Answers are revealed per flipped card by a server action; the exam
    // question bank is never shipped with its keys.
    questions: (await moduleQuestions(courseModule.id)).map(publicQuestion),
  })));

  return (
    <div className="bench-fit">
      <FlashcardDeck decks={decks} signedIn={Boolean(user)} initialDeckId={typeof deck === "string" ? deck : undefined} heading={<h1 id="flashcards-title" className="text-page">Flashcards</h1>}>
        <ul className="flex flex-wrap gap-x-column gap-y-2 text-sm max-md:hidden" aria-label="Keyboard shortcuts" data-testid="flashcards-keys">
          {KEYS.map((item) => (
            <li key={item.does} className="flex items-center gap-2">
              <span className="flex shrink-0 items-center gap-1">
                {item.keys.map((key) => (
                  <kbd key={key} className="rounded-sm border border-border px-1.5 py-0.5 font-mono text-xs text-foreground">
                    {key}
                  </kbd>
                ))}
              </span>
              <span className="text-muted-foreground">{item.does}</span>
            </li>
          ))}
        </ul>
      </FlashcardDeck>
    </div>
  );
}

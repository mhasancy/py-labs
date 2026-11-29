import type { Metadata } from "next";
import { FlashcardDeck } from "@/components/flashcard-deck";
import { PageHero } from "@/components/run-it";
import { MODULES, moduleQuestions } from "@/content";
import { currentUser } from "@/lib/session";
import { publicQuestion } from "@/lib/assessment-contract";

export const metadata: Metadata = {
  title: "Interactive Flashcards",
  description: "A self-paced flashcard deck built from PyLabs quiz questions.",
};

const KEYS: { keys: string[]; does: string }[] = [
  { keys: ["Space", "Enter"], does: "Flip the focused card" },
  { keys: ["←", "→"], does: "Previous or next card" },
];

export default async function FlashcardsPage() {
  const user = await currentUser();
  const decks = await Promise.all(MODULES.map(async (courseModule) => ({
    id: courseModule.id,
    title: courseModule.title,
    // Answers are revealed per flipped card by a server action; the exam
    // question bank is never shipped with its keys.
    questions: (await moduleQuestions(courseModule.id)).map(publicQuestion),
  })));
  const cardCount = decks.reduce((total, deck) => total + deck.questions.length, 0);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <PageHero
        id="flashcards-title"
        size="compact"
        title="Interactive Flashcards"
        lede={`${cardCount} cards in ${decks.length} decks. Say the answer to yourself, then flip the card to check it.`}
      />
      <FlashcardDeck decks={decks} signedIn={Boolean(user)} />
      <ul className="flex flex-wrap gap-x-8 gap-y-2 text-sm max-md:hidden" aria-label="Keyboard shortcuts" data-testid="flashcards-keys">
        {KEYS.map((item) => (
          <li key={item.does} className="flex items-center gap-2.5">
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
    </div>
  );
}

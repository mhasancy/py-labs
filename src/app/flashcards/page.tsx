import type { Metadata } from "next";
import { Keyboard, Layers3 } from "lucide-react";
import { FlashcardDeck } from "@/components/flashcard-deck";
import { PageHero, Window } from "@/components/run-it";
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
    <div className="mx-auto max-w-6xl space-y-10">
      <PageHero
        id="flashcards-title"
        eyebrow="Syntax & Concept Recall"
        title="Interactive Flashcards"
        lede="Choose a module or mix the whole course. Flip each card when you are ready to check your answer."
        panel={
          <Window
            label="keyboard ready"
            status={<Keyboard size={14} className="text-primary-text" aria-hidden="true" />}
            testId="flashcards-keys"
          >
            <p className="flex items-baseline gap-2 font-mono text-4xl font-medium tabular-nums text-foreground">
              {cardCount}
              <span className="flex items-center gap-1.5 text-base text-primary-text">
                <Layers3 size={16} aria-hidden="true" /> cards in {decks.length} decks
              </span>
            </p>
            <ul className="mt-4 space-y-2 border-t border-border-subtle pt-3 text-sm" aria-label="Keyboard shortcuts">
              {KEYS.map((item) => (
                <li key={item.does} className="flex items-center gap-3">
                  <span className="flex shrink-0 items-center gap-1">
                    {item.keys.map((key) => (
                      <kbd key={key} className="rounded-md border border-border-subtle bg-muted px-1.5 py-0.5 font-mono text-2xs text-foreground">
                        {key}
                      </kbd>
                    ))}
                  </span>
                  <span className="text-muted-foreground">{item.does}</span>
                </li>
              ))}
            </ul>
          </Window>
        }
      />
      <FlashcardDeck decks={decks} signedIn={Boolean(user)} />
    </div>
  );
}

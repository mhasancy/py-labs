import type { Metadata } from "next";
import { Layers3 } from "lucide-react";
import { FlashcardDeck } from "@/components/flashcard-deck";
import { Badge, Card, PageHeader } from "@/components/ui";
import { MODULES, moduleQuestions } from "@/content";
import { currentUser } from "@/lib/session";
import { publicQuestion } from "@/lib/assessment-contract";

export const metadata: Metadata = {
  title: "Interactive Flashcards",
  description: "A self-paced flashcard deck built from PyLabs quiz questions.",
};

export default async function FlashcardsPage() {
  const user = await currentUser();
  const decks = await Promise.all(MODULES.map(async (courseModule) => ({
    id: courseModule.id,
    title: courseModule.title,
    // Answers are revealed per flipped card by a server action; the exam
    // question bank is never shipped with its keys.
    questions: (await moduleQuestions(courseModule.id)).map(publicQuestion),
  })));

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Syntax & Concept Recall"
        title="Interactive Flashcards"
        lead="Choose a module or mix the whole course. Flip each card when you are ready to check your answer."
      />
      <Card className="flex items-start gap-3 border-primary-border bg-primary-subtle p-4 text-sm text-muted-foreground">
        <Layers3 size={18} className="mt-0.5 shrink-0 text-primary-text" />
        <p>
          <Badge tone="primary" className="mr-2 align-middle">
            Keyboard ready
          </Badge>
          Use Space or Enter to flip a focused card, then Left and Right arrows
          to move through the deck.
        </p>
      </Card>
      <FlashcardDeck decks={decks} signedIn={Boolean(user)} />
    </div>
  );
}

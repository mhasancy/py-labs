import { GuideLink } from "@/components/guide-link";
import type { Metadata } from "next";
import { FlashcardDeck } from "@/components/flashcard-deck";
import Link from "@/components/link";
import { COURSES, MODULES, REFERENCE, lessonPosition, moduleQuestions } from "@/content";
import { glossaryCards } from "@/lib/glossary-cards";
import { flashcardQuestions } from "@/lib/flashcard-cards";

/** The Python words deck's id; `?deck=words` opens it. */
const WORDS_DECK_ID = "words";
import { flashcardsDeckHref } from "@/lib/course-url";
import { currentUser } from "@/lib/session";
import { publicQuestion } from "@/lib/assessment-contract";

export const metadata: Metadata = {
  title: "Python flashcards",
  description: `Free Python flashcards built from real quiz questions: flip a card, check the answer and learn syntax, output and common bugs at your own pace.`,
};

const KEYS: { keys: string[]; does: string }[] = [
  { keys: ["Space", "Enter"], does: "Flip the focused card" },
  { keys: ["←", "→"], does: "Previous or next card" },
  { keys: ["1"], does: "Still learning, after flipping" },
  { keys: ["2"], does: "Know it, after flipping" },
];

export default async function FlashcardsPage({ searchParams }: { searchParams?: Promise<{ deck?: string | string[] }> } = {}) {
  const [user, { deck }] = await Promise.all([currentUser(), searchParams ?? Promise.resolve({ deck: undefined })]);
  const builtDecks = await Promise.all(MODULES.map(async (courseModule) => ({
    id: courseModule.id,
    title: courseModule.title,
    // Answers are revealed per flipped card by a server action; the exam
    // question bank is never shipped with its keys.
    questions: flashcardQuestions(await moduleQuestions(courseModule.id)).map(publicQuestion),
  })));
  // A module with no card left after filtering has no deck, so nothing links to an empty one.
  const decks = builtDecks.filter((item) => item.questions.length > 0);

  const cardTotal = decks.reduce((total, item) => total + item.questions.length, 0);
  const counts = new Map(decks.map((item) => [item.id, item.questions.length]));
  // Python words (plan T14): the reference entries the lessons use, word on the front, meaning on the back.
  const words = glossaryCards(REFERENCE.flatMap((group) => group.entries), lessonPosition);
  const allDecks = words.length ? [...decks, { id: WORDS_DECK_ID, title: "Python words", questions: words }] : decks;

  return (
    <>
    <div className="bench-fit">
      <FlashcardDeck key={typeof deck === "string" ? deck : "all"} decks={allDecks} signedIn={Boolean(user)} initialDeckId={typeof deck === "string" ? deck : undefined} heading={<h1 id="flashcards-title" className="text-page">Flashcards</h1>}>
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
    {/* Server-rendered words for people who searched "Python flashcards": what the deck covers and how to use it. */}
    <section aria-labelledby="flashcards-about" className="mt-section measure space-y-3" data-testid="flashcards-about">
      <h2 id="flashcards-about" className="text-item font-semibold">
        Python flashcards from real quiz questions
      </h2>
      <p className="text-base text-muted-foreground">
        Every card is a question from a PyLabs lesson quiz: what a short program prints, which line has the bug, what a built-in
        returns or which word fills a gap. There are {cardTotal} cards in {decks.length} decks, one deck for each course
        module, so you can study the topic you are working on or mix them all.
      </p>
      <GuideLink id="flashcards" label="How flashcards work" />
      <h3 className="text-item font-semibold text-foreground">How to study with them</h3>
      <ul className="list-disc space-y-1 pl-block text-base text-muted-foreground">
        <li>Pick a deck, read the question and answer it in your head before you flip the card.</li>
        <li>After flipping, mark the card as one you know or one you are still learning. At the end of a round you can go through the ones you are still learning again.</li>
        <li>No account is needed. Sign in free and the cards you are still learning go to your review list, which spaces them out over the coming days.</li>
      </ul>
      {words.length ? (
        <p className="text-base text-muted-foreground" data-testid="flashcards-words">
          The Python words deck has {words.length} cards: a word from the lessons, such as a built-in function or a method, on the
          front and what it does on the back. It is for quick revision and does not go to your review list.
        </p>
      ) : null}
      <h3 className="text-item font-semibold text-foreground">Decks by course</h3>
      {COURSES.filter((course) => course.released).map((course) => (
        <div key={course.id} className="space-y-1">
          <p className="text-base font-medium text-foreground">{course.name}</p>
          <ul className="list-disc space-y-1 pl-block text-base text-muted-foreground" data-testid={`flashcards-decks-${course.id}`}>
            {MODULES.filter((courseModule) => courseModule.course === course.id).map((courseModule) => (
              <li key={courseModule.id}>
                <Link href={flashcardsDeckHref(courseModule.id)} className="text-link">
                  {courseModule.title}
                </Link>
                : {counts.get(courseModule.id) ?? 0} cards. {courseModule.blurb}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
    </>
  );
}

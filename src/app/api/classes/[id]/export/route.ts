import { NextResponse } from "next/server";
import { LESSONS } from "@/content";
import { classRoster } from "@/db/queries/classes";
import { withApiContext } from "@/lib/api-context";
import { csvRow } from "@/lib/csv";
import { enforceRateLimit } from "@/lib/rate-limit";
import { currentUser } from "@/lib/session";

/*
 * A class's progress as CSV, for its teacher only (competitor review plan T6).
 * Everyone else gets the same 404, so a guessed id says nothing. The roster
 * read is on primary and checks the teacher in the same query. Usernames are
 * left out: a name is enough for a teacher's own records.
 */
const NOT_FOUND = () => new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });

const handleGET = async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NOT_FOUND();
  const { id } = await params;
  const classId = Number(id);
  if (!Number.isSafeInteger(classId) || classId < 1) return NOT_FOUND();
  if (!await enforceRateLimit("classes", String(user.id))) {
    return new NextResponse("Too many requests. Please try again later.", { status: 429, headers: { "Cache-Control": "private, no-store" } });
  }
  const roster = await classRoster(user.id, classId);
  if (!roster) return NOT_FOUND();

  // One column per lesson quiz someone in the class has taken, in course order.
  const taken = new Set(roster.members.flatMap((member) => member.quizzes.filter((quiz) => quiz.scope === "lesson").map((quiz) => quiz.targetId)));
  const quizLessons = LESSONS.filter((lesson) => taken.has(lesson.id));
  const known = new Set(LESSONS.map((lesson) => lesson.id));

  let body = csvRow(["Name", "Joined (UTC)", "Lessons completed", "Lab tasks solved", "Answers shown", ...quizLessons.map((lesson) => `${lesson.title} quiz`)]);
  for (const member of roster.members) {
    const best = new Map(member.quizzes.filter((quiz) => quiz.scope === "lesson").map((quiz) => [quiz.targetId, `${quiz.best}/${quiz.total}`]));
    body += csvRow([
      member.name,
      new Date(member.joinedAt).toISOString().slice(0, 10),
      member.lessons.filter((lessonId) => known.has(lessonId)).length,
      member.lab.solved,
      member.lab.revealed,
      ...quizLessons.map((lesson) => best.get(lesson.id) ?? ""),
    ]);
  }

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="class-${roster.id}-progress.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
};

export const GET = withApiContext("/api/classes/[id]/export", handleGET);

import { redirect } from "next/navigation";
import { defaultCourse } from "@/lib/courses";

/** The final exam is per course; the old address opens the first released course's exam. */
export default function FinalExamIndex() {
  redirect(`/exam/final/${defaultCourse().id}`);
}

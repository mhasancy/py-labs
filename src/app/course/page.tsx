import { redirect } from "next/navigation";
import { defaultCourseHref } from "@/lib/courses";

/**
 * `/course` predates per-course pages. It sends learners to the course they
 * are taking; while only the legacy course is released, that is its page. A
 * temporary redirect, because the target will depend on the learner.
 */
export default function CourseRedirect() {
  redirect(defaultCourseHref());
}

import { redirect } from "next/navigation";
import { defaultCourse } from "@/lib/courses";

/** Certificates are per course; the old address opens the first released course's certificate page. */
export default function CertificateIndex() {
  redirect(`/certificate/${defaultCourse().id}`);
}

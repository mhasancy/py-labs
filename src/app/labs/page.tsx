import type { Metadata } from "next";
import { LabHub } from "@/components/lab/lab-hub";

export const metadata: Metadata = {
  title: "Python coding exercises with automatic checks",
  description:
    "Write, complete, fix, predict, trace and refactor Python for every lesson, then combine it in each module's Module Labs. Hints, answers and automatic checks.",
};

export default async function LabsPage({ searchParams }: { searchParams: Promise<{ kind?: string | string[] }> }) {
  const { kind } = await searchParams;
  return <LabHub kindParam={kind} />;
}

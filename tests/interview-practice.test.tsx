// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { InterviewPractice } from "@/components/interview-practice";

afterEach(cleanup);

function page() {
  return render(
    <>
      <InterviewPractice total={2} />
      <div id="interview-list">
        <details open data-interview-item>
          <summary>What is a list?</summary>
          <p>An ordered, changeable sequence.</p>
        </details>
        <details open data-interview-item>
          <summary>What is a tuple?</summary>
          <p>An ordered sequence that cannot change.</p>
        </details>
      </div>
    </>,
  );
}

describe("interview practice mode (WP-15)", () => {
  it("closes every answer, then opens them all again", () => {
    const { container } = page();
    const items = () => [...container.querySelectorAll("details")].map((item) => item.open);
    expect(items()).toEqual([true, true]);

    fireEvent.click(screen.getByTestId("button-interview-practice"));
    expect(items()).toEqual([false, false]);
    expect(screen.getByTestId("button-interview-practice").textContent).toBe("Show all answers");
    expect(screen.getByTestId("interview-practice").textContent).toContain("0 of 2 answers open");

    fireEvent.click(screen.getByTestId("button-interview-practice"));
    expect(items()).toEqual([true, true]);
    expect(screen.getByTestId("button-interview-practice").getAttribute("aria-pressed")).toBe("false");
  });
});

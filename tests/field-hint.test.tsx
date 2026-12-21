/** A field's hint is read with its control and kept to a readable line (UI consistency, part 3, 2026-12-21). */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { Field, Input } from "../src/components/ui";

const describedBy = (html: string) => /<input[^>]*aria-describedby="([^"]+)"/.exec(html)?.[1].split(" ") ?? [];
const idOf = (html: string, text: string) => new RegExp(`<p id="([^"]+)"[^>]*>${text}</p>`).exec(html)?.[1];

describe("Field", () => {
  it("names the hint as the control's description", () => {
    const html = renderToStaticMarkup(
      <Field label="Class code" hint="Your teacher sees your name.">
        <Input name="code" />
      </Field>,
    );
    const hint = idOf(html, "Your teacher sees your name.");
    expect(hint).toBeTruthy();
    expect(describedBy(html)).toEqual([hint]);
    expect(html).not.toContain(`aria-invalid="`);
  });

  it("keeps a control's own description and adds the hint and the error after it", () => {
    const html = renderToStaticMarkup(
      <Field label="Name" hint="Shown on certificates." error="Type a name.">
        <Input id="name" name="name" aria-describedby="name-note" />
      </Field>,
    );
    const ids = describedBy(html);
    expect(ids[0]).toBe("name-note");
    expect(ids[1]).toBe(idOf(html, "Shown on certificates."));
    expect(ids[2]).toMatch(/-error$/);
    expect(html).toContain('aria-invalid="true"');
  });

  it("leaves a control with its own id alone when there is nothing to describe", () => {
    const html = renderToStaticMarkup(
      <Field label="Name">
        <Input id="name" name="name" />
      </Field>,
    );
    expect(html).not.toContain("aria-describedby");
  });

  it("sets the hint at the small size on one measure, never the 13px floor of old", () => {
    const html = renderToStaticMarkup(
      <Field label="Code" hint="Ask your teacher.">
        <Input name="code" />
      </Field>,
    );
    expect(html).toMatch(/<p id="[^"]+" class="measure text-sm text-muted-foreground">Ask your teacher\.<\/p>/);
  });
});

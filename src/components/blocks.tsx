import type { Block } from "@/content";
import { CodeCard } from "@/components/code";
import { parseTierHeading, stripEmojiDots } from "@/lib/level-tiers";

export function Blocks({
  blocks,
  lessonId,
}: {
  blocks: Block[];
  lessonId?: string;
}) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading": {
            const parsed = parseTierHeading(block.text);
            return (
              <h2
                key={index}
                id={block.text.toLowerCase().replace(/[^a-z0-9]+/g, "-")}
                className="mt-9 mb-3 scroll-mt-20 text-xl font-semibold tracking-tight sm:text-2xl flex flex-wrap items-center gap-2.5"
              >
                {parsed.tier ? (
                  <span className={parsed.tier.className}>
                    {parsed.tier.label}
                  </span>
                ) : null}
                <span>{parsed.cleanTitle}</span>
              </h2>
            );
          }

          case "text":
            return (
              <div
                key={index}
                className="prose-lesson w-full max-w-none"
                dangerouslySetInnerHTML={{ __html: block.html }}
              />
            );

          case "note":
            return (
              <aside
                key={index}
                className={`prose-lesson w-full max-w-none my-5 rounded-md border-l-4 bg-muted px-4 py-3 text-md ${
                  block.tone === "warn" ? "border-warning" : "border-primary"
                }`}
                dangerouslySetInnerHTML={{ __html: block.html }}
              />
            );

          case "syntax": {
            const cleanCaption = block.caption ? stripEmojiDots(block.caption) : undefined;
            return (
              <div key={index} className="my-5">
                {cleanCaption && (
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {cleanCaption}
                  </p>
                )}
                <pre className="overflow-x-auto rounded-md border border-dashed border-primary-border bg-primary-subtle p-3 font-mono text-code leading-relaxed">
                  {block.code}
                </pre>
              </div>
            );
          }

          case "table":
            return (
              <figure key={index} className="my-6">
                {block.caption && (
                  <figcaption className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {block.caption}
                  </figcaption>
                )}
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full border-collapse text-sm">
                    <thead className="bg-muted">
                      <tr>
                        {block.headers.map((header) => (
                          <th
                            key={header}
                            className="border-b border-border px-3 py-2 text-left font-semibold"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.rows.map((row, rowIndex) => (
                        <tr key={rowIndex} className="odd:bg-muted">
                          {row.map((cell, cellIndex) => (
                            <td
                              key={cellIndex}
                              className="border-b border-border px-3 py-2 align-top last:border-0"
                              dangerouslySetInnerHTML={{ __html: cell }}
                            />
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </figure>
            );

          case "code": {
            const exampleId = lessonId ? `${lessonId}#${block.caption ?? index}` : undefined;
            const cleanCaption = block.caption ? stripEmojiDots(block.caption) : undefined;
            return (
              <CodeCard
                key={index}
                code={block.code}
                caption={cleanCaption}
                runnable={block.runnable !== false}
                expectedOutput={block.output}
                suggestedChange={block.suggestedChange}
                lessonId={exampleId}
                isWorkedExample={Boolean(lessonId && block.runnable !== false)}
              />
            );
          }

          default:
            return null;
        }
      })}
    </>
  );
}

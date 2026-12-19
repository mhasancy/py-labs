import { imageSize, validImage } from "../../runner/src/protocol";

/**
 * Charts a program showed with plt.show(), under its text output. The PNGs
 * were checked in the runner and again here; they are never saved or sent.
 */
export function RunCharts({ images }: { images?: string[] }) {
  const shown = (images ?? []).filter(validImage);
  if (!shown.length) return null;
  return (
    <ul className="flex flex-col gap-2 p-2" aria-label="Charts from your program" data-testid="run-charts">
      {shown.map((image, index) => {
        const size = imageSize(image);
        return (
          <li key={index}>
            {/* A data: PNG made in the browser; next/image has nothing to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`data:image/png;base64,${image}`}
              alt={`Chart ${index + 1} from your program`}
              width={size?.width}
              height={size?.height}
              className="mx-auto block h-auto max-w-full rounded-sm border border-border-subtle bg-code-ground"
            />
          </li>
        );
      })}
    </ul>
  );
}

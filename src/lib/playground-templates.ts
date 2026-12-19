/**
 * Starter programs the Playground opens with `?template=<id>` (WP-21), so Home,
 * the guide and the page itself can link straight to a working example. Like a
 * cheat sheet snippet, the code is looked up here on the server and never
 * carried in the address. Each opens as a new, unsaved file.
 */
export type PlaygroundTemplate = { id: string; label: string; about: string; name: string; code: string };

export const PLAYGROUND_TEMPLATES: readonly PlaygroundTemplate[] = [
  {
    id: "interactive-input",
    label: "Ask a question",
    about: "input() waits for your answer in the output pane.",
    name: "greeting.py",
    code: `name = input("What is your name? ")
age = int(input("How old are you? "))
print(f"Hi {name}! In ten years you will be {age + 10}.")
`,
  },
  {
    id: "turtle-star",
    label: "Draw a star",
    about: "import turtle, and the drawing appears beside the output.",
    name: "star.py",
    code: `import turtle

t = turtle.Turtle()
t.color("orange")
for point in range(5):
    t.forward(150)
    t.right(144)
print("A star has 5 points, and each turn is 144 degrees.")
`,
  },
  {
    id: "matplotlib-chart",
    label: "Plot a chart",
    about: "Matplotlib draws the chart under the output when you call plt.show().",
    name: "chart.py",
    code: `import matplotlib.pyplot as plt

days = [1, 2, 3, 4, 5]
steps = [4200, 8100, 6000, 2500, 9000]
fig, ax = plt.subplots()
ax.bar(days, steps)
ax.set_title("Steps walked each day")
ax.set_xlabel("Day")
ax.set_ylabel("Steps")
plt.show()
print("Best day:", days[steps.index(max(steps))])
`,
  },
  {
    id: "step-algorithm",
    label: "Step through a search",
    about: "Press Step through to run one line at a time and watch each name change.",
    name: "binary_search.py",
    code: `numbers = [3, 9, 14, 20, 27, 35, 41]
target = 27
low = 0
high = len(numbers) - 1
while low <= high:
    middle = (low + high) // 2
    if numbers[middle] == target:
        print("found at", middle)
        break
    if numbers[middle] < target:
        low = middle + 1
    else:
        high = middle - 1
`,
  },
  {
    id: "numpy-arrays",
    label: "Maths on a whole array",
    about: "NumPy works on every number in an array at once, with no loop.",
    name: "arrays.py",
    code: `import numpy as np

prices = np.array([2.5, 4.0, 1.25, 3.0])
with_tax = prices * 1.2
print(with_tax)
print("Total:", with_tax.sum())
print("Over 3:", with_tax[with_tax > 3])
`,
  },
];

const BY_ID = new Map(PLAYGROUND_TEMPLATES.map((template) => [template.id, template]));

/** The file name and code for a template id, or null for anything unknown. */
export function playgroundTemplate(value: unknown): { name: string; code: string } | null {
  if (typeof value !== "string") return null;
  const template = BY_ID.get(value);
  return template ? { name: template.name, code: template.code } : null;
}

export const templateHref = (id: string) => `/playground?template=${encodeURIComponent(id)}`;

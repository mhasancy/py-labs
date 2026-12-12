/**
 * Turtle drawing in the Playground. Python's turtle module opens a Tk window,
 * which the in-page runner cannot, so a run that imports turtle gets a small
 * stand-in module instead. It records every move and, when the program ends,
 * prints one marked line holding the drawing as JSON. The Playground takes that
 * line out of the output and draws it. The isolated runner is not changed: the
 * stand-in travels inside the code sent to it.
 *
 * Moves are drawn at once; speed() and animation are skipped. Programs that
 * wait for clicks or keys run to the end without them.
 */

/** The marked line starts with this. \u0001 keeps it apart from anything a program prints. */
export const TURTLE_MARK = "\u0001PYLABS_TURTLE ";
/** The most points a drawing keeps, so a long loop cannot fill the output limit. */
export const TURTLE_POINT_LIMIT = 3000;

export function usesTurtle(source: string): boolean {
  return /^[ \t]*(?:import[ \t]+turtle\b|from[ \t]+turtle[ \t]+import\b)/m.test(source);
}

// Python source of the stand-in module. String.raw keeps its backslashes for Python.
const SHIM = String.raw`
import json as _json, math as _math, sys as _sys

_LIMIT = 3000
_shapes = []
_turtles = []
_state = {"points": 0, "capped": False, "bg": "white", "mode": 1.0, "default": None}


def _color(args):
    if len(args) == 1:
        args = args[0]
        if isinstance(args, str):
            return args.strip()[:40]
    if isinstance(args, (tuple, list)) and len(args) == 3:
        scale = 255 / _state["mode"]
        r, g, b = (max(0, min(255, int(round(float(v) * scale)))) for v in args)
        return "rgb(%d,%d,%d)" % (r, g, b)
    raise TypeError("a colour is a name like 'red' or three numbers (r, g, b)")


def _take(count=1):
    if _state["points"] + count > _LIMIT:
        _state["capped"] = True
        return False
    _state["points"] += count
    return True


class Turtle:
    def __init__(self, *args, **kwargs):
        self._x = 0.0
        self._y = 0.0
        self._h = 0.0
        self._down = True
        self._pen = "black"
        self._fillc = "black"
        self._width = 1.0
        self._visible = True
        self._line = None
        self._fill = None
        _turtles.append(self)

    def _go(self, x, y):
        x, y = float(x), float(y)
        if self._down and _take():
            if self._line is None:
                self._line = ["l", self._pen, self._width, [[round(self._x, 1), round(self._y, 1)]]]
                _shapes.append(self._line)
            self._line[3].append([round(x, 1), round(y, 1)])
        if self._fill is not None and len(self._fill[2]) < _LIMIT:
            self._fill[2].append([round(x, 1), round(y, 1)])
        self._x, self._y = x, y

    def _restart(self):
        self._line = None

    def forward(self, distance):
        angle = _math.radians(self._h)
        self._go(self._x + distance * _math.cos(angle), self._y + distance * _math.sin(angle))

    fd = forward

    def backward(self, distance):
        self.forward(-distance)

    bk = back = backward

    def left(self, angle):
        self._h = (self._h + angle) % 360

    lt = left

    def right(self, angle):
        self.left(-angle)

    rt = right

    def penup(self):
        self._down = False
        self._restart()

    pu = up = penup

    def pendown(self):
        self._down = True

    pd = down = pendown

    def isdown(self):
        return self._down

    def goto(self, x, y=None):
        if y is None:
            x, y = x
        self._go(x, y)

    setpos = setposition = goto

    def setx(self, x):
        self._go(x, self._y)

    def sety(self, y):
        self._go(self._x, y)

    def setheading(self, angle):
        self._h = angle % 360

    seth = setheading

    def heading(self):
        return self._h

    def position(self):
        return (self._x, self._y)

    pos = position

    def xcor(self):
        return self._x

    def ycor(self):
        return self._y

    def distance(self, x, y=None):
        if y is None:
            x, y = x
        return _math.hypot(x - self._x, y - self._y)

    def towards(self, x, y=None):
        if y is None:
            x, y = x
        return _math.degrees(_math.atan2(y - self._y, x - self._x)) % 360

    def home(self):
        self._go(0, 0)
        self._h = 0.0

    def circle(self, radius, extent=None, steps=None):
        if extent is None:
            extent = 360
        if steps is None:
            steps = 1 + int(min(11 + abs(radius) / 6.0, 59.0) * abs(extent) / 360.0)
        w = extent / steps
        w2 = 0.5 * w
        length = 2.0 * radius * _math.sin(_math.radians(w2))
        if radius < 0:
            length, w, w2 = -length, -w, -w2
        self.left(w2)
        for _ in range(steps):
            self.forward(length)
            self.left(w)
        self.left(-w2)

    def color(self, *args):
        if not args:
            return (self._pen, self._fillc)
        if len(args) == 2 and not all(isinstance(v, (int, float)) for v in args):
            self._pen, self._fillc = _color(args[:1]), _color(args[1:])
        else:
            self._pen = self._fillc = _color(args)
        self._restart()

    def pencolor(self, *args):
        if not args:
            return self._pen
        self._pen = _color(args)
        self._restart()

    def fillcolor(self, *args):
        if not args:
            return self._fillc
        self._fillc = _color(args)

    def pensize(self, width=None):
        if width is None:
            return self._width
        self._width = max(0.1, min(50.0, float(width)))
        self._restart()

    width = pensize

    def begin_fill(self):
        # As in turtle, the fill sits under the lines drawn after begin_fill.
        if self._fill is None:
            self._fill = ["f", self._fillc, [[round(self._x, 1), round(self._y, 1)]]]
            _shapes.append(self._fill)
            self._restart()

    def end_fill(self):
        if self._fill is not None:
            self._fill[1] = self._fillc
            if len(self._fill[2]) < 3 or not _take(len(self._fill[2])):
                _shapes.remove(self._fill)
        self._fill = None

    def filling(self):
        return self._fill is not None

    def dot(self, size=None, *args):
        if size is not None and not isinstance(size, (int, float)):
            args, size = (size,) + args, None
        if size is None:
            size = max(self._width + 4, self._width * 2)
        color = _color(args) if args else self._pen
        if _take():
            _shapes.append(["d", round(self._x, 1), round(self._y, 1), max(0.5, min(200.0, float(size))), color])

    def write(self, arg, move=False, align="left", font=None):
        if _take():
            size = 8
            if isinstance(font, (tuple, list)) and len(font) > 1 and isinstance(font[1], (int, float)):
                size = max(4, min(72, font[1]))
            _shapes.append(["t", round(self._x, 1), round(self._y, 1), str(arg)[:200], self._pen, str(align), size])

    def hideturtle(self):
        self._visible = False

    ht = hideturtle

    def showturtle(self):
        self._visible = True

    st = showturtle

    def isvisible(self):
        return self._visible

    def speed(self, speed=None):
        return 0

    def shape(self, name=None):
        return "classic"

    def stamp(self):
        return 0

    def shapesize(self, *args, **kwargs):
        return None

    turtlesize = shapesize

    def clear(self):
        return None

    def reset(self):
        self.penup()
        self.home()
        self.pendown()

    def getscreen(self):
        return _screen


Pen = RawTurtle = RawPen = Turtle


class _Screen:
    def bgcolor(self, *args):
        if not args:
            return _state["bg"]
        _state["bg"] = _color(args)

    def colormode(self, mode=None):
        if mode is None:
            return _state["mode"]
        if mode not in (1, 1.0, 255):
            raise ValueError("colormode must be 1.0 or 255")
        _state["mode"] = float(mode)

    def _nothing(self, *args, **kwargs):
        return None

    title = setup = screensize = tracer = update = delay = listen = _nothing
    onkey = onkeypress = onkeyrelease = onclick = onscreenclick = ontimer = _nothing
    done = mainloop = exitonclick = bye = clearscreen = resetscreen = _nothing

    def window_width(self):
        return 400

    def window_height(self):
        return 400

    def turtles(self):
        return list(_turtles)


_screen = _Screen()


def Screen():
    return _screen


def _first():
    if _state["default"] is None:
        _state["default"] = Turtle()
    return _state["default"]


def _module_function(name):
    def call(*args, **kwargs):
        return getattr(_first(), name)(*args, **kwargs)
    call.__name__ = name
    return call


for _name in [n for n in dir(Turtle) if not n.startswith("_")]:
    globals()[_name] = _module_function(_name)

for _name in [n for n in dir(_Screen) if not n.startswith("_")]:
    globals()[_name] = getattr(_screen, _name)


def _pylabs_emit():
    drawing = {
        "v": 1,
        "bg": _state["bg"],
        # A fill that never reached end_fill is not drawn, as in turtle.
        "shapes": [s for s in _shapes if not any(s is t._fill for t in _turtles)],
        "turtles": [[round(t._x, 1), round(t._y, 1), round(t._h, 1)] for t in _turtles if t._visible],
        "capped": _state["capped"],
    }
    _sys.stdout.write("\n\x01PYLABS_TURTLE " + _json.dumps(drawing, separators=(",", ":")) + "\n")
    _sys.stdout.flush()
`;

/** The line of the wrapped program that runs the learner's code; its frame is not theirs. */
export const TURTLE_WRAPPER_LINE = 6;

/**
 * The learner's program with the stand-in turtle in front. Their code keeps its
 * own line numbers: it is compiled as "<exec>" on its own, as the runner does.
 */
export function wrapTurtleSource(source: string): string {
  return [
    "import sys as _pylabs_sys, types as _pylabs_types",
    '_pylabs_turtle = _pylabs_types.ModuleType("turtle")',
    `exec(compile(${JSON.stringify(SHIM)}, "<turtle>", "exec"), _pylabs_turtle.__dict__)`,
    '_pylabs_sys.modules["turtle"] = _pylabs_turtle',
    "try:",
    `    exec(compile(${JSON.stringify(source)}, "<exec>", "exec"), {"__name__": "__main__"})`,
    "finally:",
    "    _pylabs_turtle._pylabs_emit()",
    "",
  ].join("\n");
}

/**
 * A traceback without the wrapper's frame and the stand-in module's frames, so
 * it points only at the learner's lines. Expects runPython's cleaned text, where
 * "<exec>" already reads "your code".
 */
export function cleanTurtleTraceback(error: string): string {
  const lines = error.split("\n");
  const kept: string[] = [];
  let dropping = false;
  let wrapperSeen = false;
  for (const line of lines) {
    if (/^ {2}File "/.test(line)) {
      const wrapper = !wrapperSeen && line.startsWith(`  File "your code", line ${TURTLE_WRAPPER_LINE}, in <module>`);
      if (wrapper) wrapperSeen = true;
      dropping = wrapper || line.startsWith('  File "<turtle>"');
      if (dropping) continue;
    } else if (dropping && /^ {4}/.test(line)) continue;
    else dropping = false;
    kept.push(line);
  }
  return kept.join("\n");
}

export type TurtleShape =
  | { kind: "line"; color: string; width: number; points: [number, number][] }
  | { kind: "fill"; color: string; points: [number, number][] }
  | { kind: "dot"; x: number; y: number; size: number; color: string }
  | { kind: "text"; x: number; y: number; text: string; color: string; align: "start" | "middle" | "end"; size: number };
export type TurtleDrawing = { background: string; shapes: TurtleShape[]; turtles: [number, number, number][]; capped: boolean };

/**
 * A colour the drawing may use: a name, a hex value or rgb(). Anything else,
 * such as url(...), becomes the fallback colour, so a program cannot make
 * the page load something.
 */
export function safeTurtleColor(value: unknown, fallback = "currentColor"): string {
  if (typeof value !== "string") return fallback;
  const color = value.trim().toLowerCase();
  if (/^[a-z]{1,30}$/.test(color) || /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(color)) return color;
  if (/^rgb\(\d{1,3},\d{1,3},\d{1,3}\)$/.test(color)) return color;
  return fallback;
}

const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const point = (value: unknown): [number, number] | null => {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [x, y] = [num(value[0]), num(value[1])];
  return x === null || y === null ? null : [x, y];
};
const points = (value: unknown): [number, number][] =>
  Array.isArray(value) ? value.slice(0, TURTLE_POINT_LIMIT + 1).map(point).filter((p): p is [number, number] => p !== null) : [];

function shape(value: unknown): TurtleShape | null {
  if (!Array.isArray(value)) return null;
  const [kind, ...rest] = value;
  if (kind === "l") {
    const line = points(rest[2]);
    return line.length > 1 ? { kind: "line", color: safeTurtleColor(rest[0], "black"), width: Math.min(Math.max(num(rest[1]) ?? 1, 0.1), 50), points: line } : null;
  }
  if (kind === "f") {
    const area = points(rest[1]);
    return area.length > 2 ? { kind: "fill", color: safeTurtleColor(rest[0], "black"), points: area } : null;
  }
  if (kind === "d") {
    const [x, y, size] = [num(rest[0]), num(rest[1]), num(rest[2])];
    return x === null || y === null || size === null ? null : { kind: "dot", x, y, size: Math.min(Math.max(size, 0.5), 200), color: safeTurtleColor(rest[3], "black") };
  }
  if (kind === "t") {
    const [x, y] = [num(rest[0]), num(rest[1])];
    if (x === null || y === null || typeof rest[2] !== "string") return null;
    const align = rest[4] === "center" ? "middle" : rest[4] === "right" ? "end" : "start";
    return { kind: "text", x, y, text: rest[2].slice(0, 200), color: safeTurtleColor(rest[3], "black"), align, size: Math.min(Math.max(num(rest[5]) ?? 8, 4), 72) };
  }
  return null;
}

/**
 * The program's own output, and its drawing when it used turtle. The marked line
 * and the line break the stand-in put in front of it are taken out, also from a
 * partly streamed output.
 */
export function splitTurtleOutput(output: string): { text: string; drawing: TurtleDrawing | null } {
  const at = output.indexOf(TURTLE_MARK);
  if (at === -1) return { text: output, drawing: null };
  const start = at > 0 && output[at - 1] === "\n" ? at - 1 : at;
  const lineEnd = output.indexOf("\n", at);
  const text = output.slice(0, start) + (lineEnd === -1 ? "" : output.slice(lineEnd + 1));
  if (lineEnd === -1) return { text, drawing: null };
  try {
    const data: unknown = JSON.parse(output.slice(at + TURTLE_MARK.length, lineEnd));
    if (!data || typeof data !== "object") return { text, drawing: null };
    const record = data as Record<string, unknown>;
    const shapes = Array.isArray(record.shapes) ? record.shapes.map(shape).filter((s): s is TurtleShape => s !== null) : [];
    const turtles = Array.isArray(record.turtles)
      ? record.turtles.slice(0, 20).flatMap((t): [number, number, number][] => {
          if (!Array.isArray(t)) return [];
          const [x, y, h] = [num(t[0]), num(t[1]), num(t[2])];
          return x === null || y === null || h === null ? [] : [[x, y, h]];
        })
      : [];
    return { text, drawing: { background: safeTurtleColor(record.bg, "white"), shapes, turtles, capped: record.capped === true } };
  } catch {
    return { text, drawing: null };
  }
}

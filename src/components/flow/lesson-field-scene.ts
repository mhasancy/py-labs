/**
 * The Home hero's scene: the curriculum as a field of code. Each row is a real
 * module heading or lesson title, each block one of its words. A wavefront runs
 * down the three courses like an interpreter: a row stands up as it runs and
 * settles behind the pointer. Blocks under the mouse stand up too.
 *
 * Plain WebGL 2 and two draw calls, the blocks (instanced) and the pointer. It
 * was three.js until 2026-11-30: 600 KB of script for one box. Colours come from
 * the field's own tokens (read by the caller), mixed in the shader, so the scene
 * follows the theme. Loaded on demand by lesson-field.tsx; nothing here runs on
 * the server.
 */
/** `done`: a lesson the learner has finished, which stands lit in the field. */
export type FieldRow = { course: number; head: boolean; title: string; href: string; done?: boolean };

type Vec3 = readonly [number, number, number];

const ROW_GAP = 1.2;
const STRIP_GAP = 10.6;
const INDENT = 0.95;
/** Rows between the end of one sweep and the start of the next. */
const REST_ROWS = 10;
const ROWS_PER_SECOND = 3.4;
/** Where a still field stands: partway through, with a tail behind the pointer. */
const STILL_RUN = 15;
const INTRO_SECONDS = 1.5;
/** The walk alone needs 30 frames a second; the mouse, the scroll and the entrance get every frame. */
const CALM_FRAME_MS = 30;
/** The most pixels one frame may shade. */
const MAX_PIXELS = 1_500_000;
const NEAR = 0.1;
const FAR = 120;

const VERTEX = /* glsl */ `#version 300 es
  layout(location = 0) in vec3 aCorner;
  layout(location = 1) in vec3 aNormal;
  layout(location = 2) in vec4 aBox;   // x, z, width, depth
  layout(location = 3) in vec3 aMeta;  // phase, kind (0 lesson, 1 head, 2 finished lesson), depth from the front 0..1
  uniform mat4 uView, uProjection;
  uniform float uTime, uIntro, uRun, uPeriod, uScroll, uMouseOn;
  uniform vec2 uMouse;
  out vec3 vFace;
  out float vHot;
  out float vFog;
  out float vHead;
  void main() {
    float since = mod(uRun - aMeta.x, uPeriod);
    float ahead = uPeriod - since;
    float crest = max(exp(-since * 0.22), exp(-ahead * ahead * 1.1));
    vec2 away = aBox.xy - uMouse;
    float touch = exp(-dot(away, away) * 0.075) * uMouseOn;
    float head = step(0.5, aMeta.y) * step(aMeta.y, 1.5);
    float done = step(1.5, aMeta.y);
    float hot = clamp(crest + touch + done * 0.6, 0.0, 1.0);
    float breath = 0.5 + 0.5 * sin(uTime * 0.8 + aBox.y * 0.34 + aBox.x * 0.16);
    float rise = smoothstep(0.0, 1.0, uIntro * 2.1 - aMeta.z * 1.1);
    float tall = 0.2 + breath * 0.2 + hot * (1.9 + head * 0.5);
    tall += uScroll * (0.5 + 1.5 * (0.5 + 0.5 * sin(aBox.y * 0.9 + aBox.x * 0.7)));
    vec3 p = aCorner * vec3(aBox.z, tall * rise, aBox.w);
    p.x += aBox.x;
    p.z += aBox.y;
    vec4 view = uView * vec4(p, 1.0);
    vFace = aNormal;
    vHot = hot;
    vHead = head;
    vFog = smoothstep(17.0, 44.0, -view.z);
    gl_Position = uProjection * view;
  }
`;

const FRAGMENT = /* glsl */ `#version 300 es
  precision highp float;
  uniform vec3 uField, uInk;
  uniform float uWidth, uWide;
  in vec3 vFace;
  in float vHot;
  in float vFog;
  in float vHead;
  out vec4 outColor;
  void main() {
    float top = step(0.5, vFace.y);
    float front = step(0.5, vFace.z);
    float rest = mix(mix(0.5, 0.38, front), mix(0.2, 0.34, vHead), top);
    float lit = mix(mix(0.72, 0.84, front), 1.0, top);
    float ink = mix(rest, lit, smoothstep(0.08, 0.75, vHot)) * (1.0 - vFog);
    // Blocks behind the headline stay pale, so ink never stands on ink.
    ink *= mix(1.0, mix(0.3, 1.0, smoothstep(0.46, 0.62, gl_FragCoord.x / uWidth)), uWide);
    outColor = vec4(mix(uField, uInk, ink), 1.0);
  }
`;

/** The pointer is drawn in view space, so it always faces the reader. */
const POINTER_VERTEX = /* glsl */ `#version 300 es
  layout(location = 0) in vec3 aCorner;
  uniform mat4 uProjection;
  uniform vec4 uPlace; // view-space centre and scale
  void main() {
    gl_Position = uProjection * vec4(uPlace.xyz + aCorner * uPlace.w, 1.0);
  }
`;

const POINTER_FRAGMENT = /* glsl */ `#version 300 es
  precision mediump float;
  uniform vec3 uInk;
  out vec4 outColor;
  void main() {
    outColor = vec4(uInk, 1.0);
  }
`;

export type LessonFieldHandle = {
  /** No GPU draws this: every frame would be the processor's, so the field must stay still. */
  software: boolean;
  /** Runs the loop; false draws one still frame and stops. */
  play: (on: boolean) => void;
  /** Scroll progress through the hero, 0 to 1. */
  scroll: (progress: number) => void;
  recolor: () => void;
  /** Pointer position in the canvas, or null when it leaves. Returns the row under it. */
  point: (position: { x: number; y: number } | null) => FieldRow | null;
  dispose: () => void;
};

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
/** Turns a point about the upright axis, from the field to the world. */
const turnY = (p: Vec3, sin: number, cos: number): Vec3 => [p[0] * cos + p[2] * sin, p[1], -p[0] * sin + p[2] * cos];

/** The five faces of a unit box standing on the ground that the camera can ever see. */
function boxCorners(): Float32Array {
  const faces: { normal: Vec3; corners: Vec3[] }[] = [
    { normal: [0, 1, 0], corners: [[-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5]] },
    { normal: [0, 0, 1], corners: [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5]] },
    { normal: [1, 0, 0], corners: [[0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5]] },
    { normal: [-1, 0, 0], corners: [[-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5]] },
    { normal: [0, 0, -1], corners: [[0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5]] },
  ];
  return new Float32Array(faces.flatMap(({ normal, corners }) => [0, 1, 2, 0, 2, 3].flatMap((at) => [...corners[at], ...normal])));
}

/** The site's wedge, given a little depth. */
function wedgeCorners(): Float32Array {
  const depth = 0.17;
  const a: Vec3 = [0, -0.95, 0];
  const b: Vec3 = [1.5, 0, 0];
  const c: Vec3 = [0, 0.95, 0];
  const at = (p: Vec3, z: number) => [p[0], p[1], z];
  const side = (p: Vec3, q: Vec3) => [at(p, depth), at(p, -depth), at(q, -depth), at(p, depth), at(q, -depth), at(q, depth)].flat();
  return new Float32Array([...[a, b, c].flatMap((p) => at(p, depth)), ...[a, c, b].flatMap((p) => at(p, -depth)), ...side(a, b), ...side(b, c), ...side(c, a)]);
}

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram | null {
  const made = gl.createProgram();
  if (!made) return null;
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(made);
  // One check at the end: asking earlier would make the driver compile on this thread.
  if (gl.getProgramParameter(made, gl.LINK_STATUS)) return made;
  gl.deleteProgram(made);
  return null;
}

/** A CSS colour as three numbers from 0 to 1, unconverted, so the field meets the page without a seam. */
function readColor(value: string): Float32Array {
  const pen = document.createElement("canvas").getContext("2d");
  let hex = value;
  if (pen) {
    pen.fillStyle = value;
    hex = pen.fillStyle;
  }
  const digits = /^#([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "000000";
  return new Float32Array([0, 2, 4].map((from) => parseInt(digits.slice(from, from + 2), 16) / 255));
}

/** Renderers that draw on the processor. `failIfMajorPerformanceCaveat` does not report SwiftShader. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

function rendererName(gl: WebGL2RenderingContext): string {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

/** Null when the browser has no WebGL 2 or refuses a shader: the caller shows the still picture. */
export function createLessonField(
  canvas: HTMLCanvasElement,
  rows: readonly FieldRow[],
  colors: () => { field: string; ink: string },
): LessonFieldHandle | null {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const blocks = program(gl, VERTEX, FRAGMENT);
  const wedge = program(gl, POINTER_VERTEX, POINTER_FRAGMENT);
  if (!blocks || !wedge) return null;

  const strips: FieldRow[][] = [];
  for (const row of rows) (strips[row.course] ??= []).push(row);
  const depth = Math.max(...strips.map((strip) => strip.length));
  const period = depth + REST_ROWS + 5;
  const zOf = (line: number) => (line - depth) * ROW_GAP + 12;
  const xOf = (strip: number) => (strip - (strips.length - 1) / 2) * STRIP_GAP - 3;
  const pointerStrip = Math.min(1, strips.length - 1);

  const instances: number[] = [];
  strips.forEach((strip, s) =>
    strip.forEach((row, line) => {
      let x = xOf(s) + (row.head ? 0 : INDENT);
      for (const word of row.title.split(/\s+/)) {
        const width = 0.28 + word.length * 0.2;
        instances.push(x + width / 2, zOf(line), width, row.head ? 0.7 : 0.58);
        instances.push(line + (s === 1 ? 0 : s === 0 ? 5 : 3), row.head ? 1 : row.done ? 2 : 0, 1 - line / depth);
        x += width + 0.26;
      }
    }),
  );
  const count = instances.length / 7;

  const buffers: WebGLBuffer[] = [];
  const fill = (data: Float32Array) => {
    const buffer = gl.createBuffer();
    if (buffer) buffers.push(buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  };
  const attribute = (at: number, size: number, stride: number, offset: number, perInstance = false) => {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
    if (perInstance) gl.vertexAttribDivisor(at, 1);
  };
  const blockShape = gl.createVertexArray();
  gl.bindVertexArray(blockShape);
  const corners = boxCorners();
  fill(corners);
  attribute(0, 3, 6, 0);
  attribute(1, 3, 6, 3);
  fill(new Float32Array(instances));
  attribute(2, 4, 7, 0, true);
  attribute(3, 3, 7, 4, true);
  const wedgeShape = gl.createVertexArray();
  gl.bindVertexArray(wedgeShape);
  const tip = wedgeCorners();
  fill(tip);
  attribute(0, 3, 3, 0);
  gl.bindVertexArray(null);

  const uniform = (name: string) => gl.getUniformLocation(blocks, name);
  const at = {
    view: uniform("uView"), projection: uniform("uProjection"), time: uniform("uTime"), intro: uniform("uIntro"),
    run: uniform("uRun"), period: uniform("uPeriod"), scroll: uniform("uScroll"), mouse: uniform("uMouse"),
    mouseOn: uniform("uMouseOn"), width: uniform("uWidth"), wide: uniform("uWide"), field: uniform("uField"), ink: uniform("uInk"),
  };
  const wedgeAt = {
    projection: gl.getUniformLocation(wedge, "uProjection"),
    place: gl.getUniformLocation(wedge, "uPlace"),
    ink: gl.getUniformLocation(wedge, "uInk"),
  };

  let field = new Float32Array(3);
  let ink = new Float32Array(3);
  let time = 0;
  let intro = 0;
  let run = 0;
  let scroll = 0;
  let scrollTarget = 0;
  let mouse: [number, number] = [0, 0];
  let mouseGoal: [number, number] = [0, 0];
  let mouseOn = 0;
  let mouseTarget = 0;
  let sway = 0;
  let swayTarget = 0;
  let wide = true;
  let aspect = 1;
  let lens = 1;

  /** Where the reader stands: from a reading height down into the lines as the hero scrolls away. */
  function stance() {
    const turn = (wide ? -0.46 : -0.34) + sway * 0.06 + scroll * 0.22;
    const eye: Vec3 = wide ? [-9, 11.5 - scroll * 6, 22 - scroll * 8] : [-3, 10 - scroll * 4, 20 - scroll * 6];
    const look: Vec3 = wide ? [-9.6 + scroll * 2, -0.2 + scroll * 1.2, 2.5 - scroll * 9] : [-2, 0.4 + scroll, 3.5 - scroll * 7];
    const back = unit(sub(eye, look));
    const right = unit(cross([0, 1, 0], back));
    const up = cross(back, right);
    return { eye, right, up, back, sin: Math.sin(turn), cos: Math.cos(turn) };
  }

  /** The wedge stands left of the middle course's current row and steps to the next one. */
  function pointerPlace(): Vec3 {
    const now = run % period;
    const line = Math.min(depth - 1, Math.floor(now));
    const step = now > depth - 1 ? 0 : Math.min(1, Math.max(0, (now - line - 0.55) / 0.45));
    const eased = step * step * (3 - 2 * step);
    return [xOf(pointerStrip) - 1.9, 1.6 + Math.sin(eased * Math.PI) * 0.7, zOf(line) + eased * ROW_GAP];
  }

  function draw() {
    if (!gl || gl.isContextLost()) return;
    const { eye, right, up, back, sin, cos } = stance();
    // The turn of the field and the camera in one matrix, column by column.
    const column = (p: Vec3) => [dot(right, p), dot(up, p), dot(back, p), 0];
    const view = new Float32Array([
      ...column(turnY([1, 0, 0], sin, cos)),
      ...column(turnY([0, 1, 0], sin, cos)),
      ...column(turnY([0, 0, 1], sin, cos)),
      -dot(right, eye), -dot(up, eye), -dot(back, eye), 1,
    ]);
    const projection = new Float32Array([
      lens / aspect, 0, 0, 0,
      0, lens, 0, 0,
      0, 0, (FAR + NEAR) / (NEAR - FAR), -1,
      0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0,
    ]);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    gl.useProgram(blocks);
    gl.bindVertexArray(blockShape);
    gl.uniformMatrix4fv(at.view, false, view);
    gl.uniformMatrix4fv(at.projection, false, projection);
    gl.uniform1f(at.time, time);
    gl.uniform1f(at.intro, intro);
    gl.uniform1f(at.run, run);
    gl.uniform1f(at.period, period);
    gl.uniform1f(at.scroll, scroll);
    gl.uniform2f(at.mouse, mouse[0], mouse[1]);
    gl.uniform1f(at.mouseOn, mouseOn);
    gl.uniform1f(at.width, canvas.width);
    gl.uniform1f(at.wide, wide ? 1 : 0);
    gl.uniform3fv(at.field, field);
    gl.uniform3fv(at.ink, ink);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, corners.length / 6, count);

    const size = run % period > depth + 1 ? 0 : Math.min(1, intro * 1.4);
    if (size > 0) {
      const from = sub(turnY(pointerPlace(), sin, cos), eye);
      gl.useProgram(wedge);
      gl.bindVertexArray(wedgeShape);
      gl.uniformMatrix4fv(wedgeAt.projection, false, projection);
      gl.uniform4f(wedgeAt.place, dot(right, from), dot(up, from), dot(back, from), size);
      gl.uniform3fv(wedgeAt.ink, ink);
      gl.drawArrays(gl.TRIANGLES, 0, tip.length / 3);
    }
    gl.bindVertexArray(null);
  }

  let playing = false;
  let frame = 0;
  let last = 0;

  let timer = 0;
  /** A calm field asks for a frame only when it will draw one. */
  function next(lively: boolean) {
    if (lively) frame = requestAnimationFrame(loop);
    else
      timer = window.setTimeout(() => {
        frame = requestAnimationFrame(loop);
      }, CALM_FRAME_MS - 10);
  }

  function loop(now: number) {
    const lively = intro < 1 || mouseTarget > 0 || mouseOn > 0.01 || Math.abs(scrollTarget - scroll) > 0.001;
    next(lively);
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    const ease = (rate: number) => 1 - Math.exp(-delta * rate);
    time += delta;
    intro = Math.min(1, intro + delta / INTRO_SECONDS);
    run = (run + delta * ROWS_PER_SECOND) % period;
    scroll += (scrollTarget - scroll) * ease(9);
    const follow = ease(10);
    mouse = [mouse[0] + (mouseGoal[0] - mouse[0]) * follow, mouse[1] + (mouseGoal[1] - mouse[1]) * follow];
    mouseOn += (mouseTarget - mouseOn) * ease(5);
    sway += (swayTarget - sway) * ease(3);
    draw();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    wide = width >= 1024;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    aspect = width / height;
    lens = 1 / Math.tan(((wide ? 34 : 40) * Math.PI) / 360);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const recolor = () => {
    const read = colors();
    field = readColor(read.field) as Float32Array<ArrayBuffer>;
    ink = readColor(read.ink) as Float32Array<ArrayBuffer>;
    if (!playing) draw();
  };
  recolor();
  resize();

  return {
    software: SOFTWARE_RENDERER.test(rendererName(gl)),
    play(on) {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      frame = 0;
      playing = on;
      if (on) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      } else {
        // A still field: the end of the entrance, partway through the program.
        intro = 1;
        if (run < 4) run = STILL_RUN;
        mouseOn = 0;
        draw();
      }
    },
    scroll(progress) {
      scrollTarget = progress;
    },
    recolor,
    point(position) {
      if (!position) {
        mouseTarget = 0;
        swayTarget = 0;
        return null;
      }
      const x = position.x * 2 - 1;
      const y = 1 - position.y * 2;
      swayTarget = x;
      const { eye, right, up, back, sin, cos } = stance();
      const ray = [0, 1, 2].map((i) => right[i] * ((x * aspect) / lens) + up[i] * (y / lens) - back[i]);
      // Where the line of sight meets the tops of the resting blocks.
      const far = (0.2 - eye[1]) / ray[1];
      if (!Number.isFinite(far) || far <= 0) return null;
      const hit = turnY([eye[0] + ray[0] * far, 0.2, eye[2] + ray[2] * far], -sin, cos);
      mouseGoal = [hit[0], hit[2]];
      mouseTarget = 1;
      const strip = strips.findIndex((_, s) => hit[0] >= xOf(s) - 0.4 && hit[0] <= xOf(s) + STRIP_GAP - 2);
      const line = Math.round((hit[2] - zOf(0)) / ROW_GAP);
      return strips[strip]?.[line] ?? null;
    },
    dispose() {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      observer.disconnect();
      for (const buffer of buffers) gl.deleteBuffer(buffer);
      gl.deleteVertexArray(blockShape);
      gl.deleteVertexArray(wedgeShape);
      gl.deleteProgram(blocks);
      gl.deleteProgram(wedge);
    },
  };
}

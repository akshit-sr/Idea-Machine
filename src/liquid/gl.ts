import { FILM, GLASS, RIDGE, SONG, VERTEX } from "./shader";

const SOURCES = { glass: GLASS, song: SONG, film: FILM, ridge: RIDGE };
export type ProgramName = keyof typeof SOURCES;
export type Values = Record<string, number | readonly number[] | Float32Array>;

export interface Painter {
  gl: WebGL2RenderingContext;
  /** False until the program has been prepared in the background. */
  ready(name: ProgramName): boolean;
  /** True once nothing is being prepared any more. Drawing before that would have to wait in line. */
  settled(): boolean;
  /** Draws with one program. Values it doesn't use are ignored. */
  draw(name: ProgramName, values: Values): void;
}

interface Program {
  program: WebGLProgram;
  shaders: WebGLShader[];
  marker: WebGLSync | null;
  state: "linking" | "warming" | "ready" | "broken";
  at: Map<string, WebGLUniformLocation | null>;
}

const painters = new WeakMap<WebGL2RenderingContext, Painter>();

/** Prepares a canvas, one program after another. Returns null where WebGL 2 is missing; the page then keeps its still backdrop. */
export function createPainter(canvas: HTMLCanvasElement, order: ProgramName[] = ["glass", "song", "ridge", "film"]): Painter | null {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const known = painters.get(gl);
  if (known) return known;

  // Asking whether a program is ready makes the page wait until it is, seconds in Firefox.
  // So we ask in ways that never wait: Chrome has a question for it, and elsewhere
  // we leave a marker behind the work and only look once the marker has been passed.
  const parallel = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
  const leaveMarker = () => {
    const marker = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return marker;
  };
  const programs = new Map<ProgramName, Program>();
  const prepare = (name: ProgramName) => {
    const program = gl.createProgram()!;
    const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, SOURCES[name]]] as const).map(([type, source]) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    });
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    const marker = parallel ? null : leaveMarker();
    programs.set(name, { program, shaders, marker, state: "linking", at: new Map() });
  };
  const queue = [...order];
  const next = () => {
    const name = queue.shift();
    if (name) prepare(name);
  };
  next();
  // Where the browser can work on several at once, let it.
  if (parallel) while (queue.length) next();

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const corner = gl.createFramebuffer();
  const pixel = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, pixel);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, corner);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pixel, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const painter: Painter = {
    gl,
    ready(name) {
      const p = programs.get(name);
      if (!p) return false;
      if (p.state === "ready" || p.state === "broken") return p.state === "ready";
      const done = p.marker ? gl.getSyncParameter(p.marker, gl.SYNC_STATUS) === gl.SIGNALED : gl.getProgramParameter(p.program, parallel!.COMPLETION_STATUS_KHR);
      if (!done) return false;
      if (p.state === "linking") {
        if (gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
          // The first drawing takes long too, so it happens here, on a single pixel nobody sees.
          gl.bindFramebuffer(gl.FRAMEBUFFER, corner);
          gl.viewport(0, 0, 1, 1);
          gl.useProgram(p.program);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          p.marker = leaveMarker();
          p.state = "warming";
          return false;
        }
        console.error(`The ${name} program failed`, ...p.shaders.map((x) => gl.getShaderInfoLog(x)), gl.getProgramInfoLog(p.program));
        p.state = "broken";
      } else p.state = "ready";
      next();
      return p.state === "ready";
    },
    settled() {
      order.forEach((name) => painter.ready(name));
      return order.every((name) => ["ready", "broken"].includes(programs.get(name)?.state ?? ""));
    },
    draw(name, values) {
      const { program, at } = programs.get(name)!;
      gl.useProgram(program);
      for (const [key, value] of Object.entries(values)) {
        if (!at.has(key)) at.set(key, gl.getUniformLocation(program, key));
        const place = at.get(key);
        if (!place) continue;
        if (key === "uCount") gl.uniform1i(place, value as number);
        else if (typeof value === "number") gl.uniform1f(place, value);
        else if (value.length === 2) gl.uniform2fv(place, value);
        else if (value.length === 3) gl.uniform3fv(place, value);
        else gl.uniform4fv(place, value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  painters.set(gl, painter);
  return painter;
}

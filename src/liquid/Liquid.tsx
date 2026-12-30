import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Kind } from "../../shared/types";
import { placeDrops } from "./drops";
import { createPainter, type Painter, type Values } from "./gl";
import { createPace, sharpness } from "./pace";
import { createStage } from "./stage";
import { createSwap, type Ball } from "./swap";

export interface LiquidHandle {
  /** A picture of the glass, composed for a thumbnail. Empty where WebGL is missing. */
  picture(): Promise<string>;
}

interface Props {
  handle: Ref<LiquidHandle>;
  kind: Kind;
  topic: string;
  working: boolean;
  progress: number;
  /** Where the glass sits: centre stage, or beside the results. */
  place: "centre" | "side";
}

const PICTURE = { w: 960, h: 540 };
const NOWHERE = [1e6, 1e6, 1e6, 1e6];
/** The ball's glow reaches this far past its edge. The same number is in shader.ts. */
const HALO = 1.36;
/** From the screen's units to the space the drops live in: camera distance over focal length. */
const DEPTH = 4.2 / 2.3;

export function Liquid(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(props);
  live.current = props;
  const stir = useRef(0);
  const wanted = useRef<((picture: string) => void)[]>([]);
  const running = useRef(false);

  useImperativeHandle(props.handle, () => ({
    picture: () => (running.current && !document.hidden ? new Promise((resolve) => wanted.current.push(resolve)) : Promise.resolve("")),
  }));

  // Each keystroke sends a ripple through the glass.
  useEffect(() => {
    stir.current = Math.min(stir.current + 0.4, 1);
  }, [props.topic]);

  useEffect(() => {
    const el = canvas.current!;
    const painter = createPainter(el, live.current.kind === "song" ? ["glass", "song", "ridge", "film"] : ["glass", "film", "ridge", "song"]);
    if (!painter) {
      document.documentElement.dataset.glass = "off";
      return;
    }
    const { gl } = painter;
    running.current = true;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pace = createPace();
    const drops = new Float32Array(28);
    const aim = [0, 0];
    const mouse = [0, 0];
    // Start somewhere new every visit.
    let time = 20 + Math.random() * 400;
    let step = 1 / 60;
    let last = performance.now();
    let id = 0;
    let work = 0;
    const stage = createStage();
    const swap = createSwap(live.current.kind);
    /** The scene and the ball fade in once their programs are ready. */
    const arrived = { song: 0, film: 0 };
    let roll = 0;
    let settled = false;
    let orbShown = 0;
    let orbAt: Ball | null = null;
    let wasRunning = false;
    let at: { x: number; y: number; zoom: number } | null = null;
    /** The text area: left, top, right and bottom in page pixels, before scrolling. */
    let panel: number[] | null = null;

    const move = (e: PointerEvent) => {
      aim[0] = (e.clientX / innerWidth) * 2 - 1;
      aim[1] = 1 - (e.clientY / innerHeight) * 2;
    };
    const poke = () => (stir.current = 1);
    addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerdown", poke);

    const tick = (now: number) => {
      id = requestAnimationFrame(tick);
      const gap = now - last;
      last = now;
      if (document.hidden) return;
      if (!settled) {
        if (!painter.settled()) return;
        settled = true;
        if (!painter.ready("glass")) return cancelAnimationFrame(id);
        el.dataset.ready = "true";
      }
      // The change between Song and Film is short. Judging the computer by it would soften the picture for nothing.
      if (!wasRunning) pace.frame(gap);
      // Even out the clock, so one late frame doesn't show up as a jump.
      step += (Math.min(gap / 1000, 0.05) - step) * 0.2;
      const dt = step;
      const ease = (rate: number) => 1 - Math.exp(-dt * rate);
      const { kind, working, progress, place } = live.current;

      const px = pace.quality * sharpness(innerWidth, innerHeight, window.devicePixelRatio || 1);
      const w = Math.round(innerWidth * px);
      const h = Math.round(innerHeight * px);
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
        gl.viewport(0, 0, w, h);
      }

      const aspect = innerWidth / innerHeight;
      const narrow = innerWidth <= 820;
      const goal =
        place === "centre"
          ? { x: (narrow ? aspect * 0.52 : 0.1) * (kind === "film" ? -1 : 1), y: narrow ? 0.24 : 0.26, zoom: narrow ? aspect * 0.74 : Math.min(0.98, aspect * 0.62) }
          : { x: narrow ? 0 : aspect * 0.8, y: narrow ? 0.62 : 0.34, zoom: narrow ? aspect * 0.8 : 0.84 };
      at ??= goal;
      const glide = calm.matches ? 1 : ease(2.6);
      at.x += (goal.x - at.x) * glide;
      at.y += (goal.y - at.y) * glide;
      at.zoom += (goal.zoom - at.zoom) * glide;

      const box = document.querySelector(".composer")?.getBoundingClientRect();
      if (box) {
        const results = document.querySelector(".results")?.getBoundingClientRect();
        const next = [box.left, box.top + scrollY, box.right, (results ?? box).bottom + scrollY];
        const follow = panel && !calm.matches ? ease(7) : 1;
        panel = panel ? panel.map((v, i) => v + (next[i]! - v) * follow) : next;
      }

      work += ((working ? 1 : 0) - work) * ease(working ? 3 : 1.6);
      stir.current *= Math.exp(-dt * 1.7);
      if (!calm.matches) {
        time += dt * (1 + stir.current * 0.8);
        mouse[0]! += (aim[0]! - mouse[0]!) * ease(3);
        mouse[1]! += (aim[1]! - mouse[1]!) * ease(3);
      }

      if (!calm.matches) roll += dt * 0.2;
      for (const k of ["song", "film"] as const) if (painter.ready(k)) arrived[k] += (1 - arrived[k]) * ease(4);

      const turn = swap.step(dt, kind, calm.matches);
      if (turn.running && !wasRunning) stir.current = Math.max(stir.current, 0.3);
      wasRunning = turn.running;
      const toScreen = (r: DOMRect) => ({ x: ((r.left + r.width / 2) * 2 - innerWidth) / innerHeight, y: 1 - ((r.top + r.height / 2) * 2) / innerHeight, r: r.width / innerHeight });

      // The wave starts at the switch and has to reach the farthest corner.
      const pill = document.querySelector(".switch")?.getBoundingClientRect();
      const origin = pill ? toScreen(pill) : { x: 0, y: 1, r: 0 };
      const reach = Math.hypot(aspect + Math.abs(origin.x), 1 + Math.abs(origin.y)) + 0.4;
      const wipe = [origin.x, origin.y, turn.wave * reach - 0.2, turn.running ? 1 : 0];

      const name = document.querySelector(".top h1")?.getBoundingClientRect();
      const shared: Values = {
        uRes: [w, h],
        uOrigin: [0, 0],
        uTime: time,
        uPx: px,
        uPanel: panel ? [panel[0]! * px, h - (panel[3]! - scrollY) * px, panel[2]! * px, h - (panel[1]! - scrollY) * px] : NOWHERE,
        uName: name ? [name.left * px, h - name.bottom * px, name.right * px, h - name.top * px] : NOWHERE,
        uWipe: wipe,
        uInside: turn.inside === "film" ? 1 : 0,
      };

      if (wanted.current.length) {
        const picture = takePicture(painter, shared, time);
        gl.viewport(0, 0, w, h);
        wanted.current.splice(0).forEach((give) => give(picture));
      }

      const set = stage.step(dt, { aspect, narrow, side: place === "side", working, progress, still: calm.matches });
      const scene = set.scene * arrived[turn.running ? turn.outside : turn.inside];
      placeDrops({ time, mouse, work, melt: scene }, drops);

      // Where the ball is, and where it lands on the other side.
      const spot = document.querySelector<HTMLElement>(".show");
      const slot = spot?.firstElementChild?.firstElementChild?.getBoundingClientRect();
      if (spot && slot?.width) {
        orbAt = toScreen(slot);
        if (spot.dataset.kind !== turn.ball.kind) orbAt.x = -orbAt.x;
        if (!calm.matches) orbAt.y += 0.011 * Math.sin(time * 0.95);
      }
      const orbGoal = spot && slot?.width && spot.dataset.leaving !== "true" ? 1 : 0;
      orbShown += (orbGoal - orbShown) * ease(orbGoal ? 5 : 9);

      let count = 6;
      if (orbAt && orbGoal) {
        const there = { ...orbAt, x: -orbAt.x };
        const early = turn.ball.kind === turn.outside;
        const flying = swap.drop(early ? orbAt : there, early ? there : orbAt, at);
        if (flying) {
          const x = (flying.x - at.x) / at.zoom;
          const y = (flying.y - at.y) / at.zoom;
          // Off to the side a ball looks stretched, so it starts out a little smaller than its picture.
          const stretch = Math.sqrt(1 + (x * x + y * y) / (2.3 * 2.3));
          drops.set([x * DEPTH, y * DEPTH, 0, (flying.r / at.zoom) * DEPTH * (0.94 / stretch) - 0.3 * (1 - Math.min(flying.r / (orbAt.r * 0.5), 1))], 24);
          count = 7;
        }
      }

      gl.disable(gl.SCISSOR_TEST);
      const glass: Values = {
        ...shared,
        uCentre: [at.x, at.y],
        uZoom: at.zoom,
        uDrops: drops,
        uCount: count,
        uJoin: 0.62 - 0.2 * work,
        uRipple: 0.016 + (calm.matches ? 0 : 0.045 * stir.current),
        uFade: 1 - scene,
        uFar: count === 7 ? 15 : 6.4,
      };
      if (scene > 0.001) {
        const parts: Values = {
          ...shared,
          uOrb: 0,
          uScene: scene,
          uBuild: set.build,
          uSide: set.side,
          uAspect: aspect,
          uMouse: mouse,
          uReelA: set.reelA,
          uReelB: set.reelB,
          uSpin: set.spin,
          uStrip: set.strip,
          uStaff: set.staff,
        };
        const under = turn.running ? turn.outside : turn.inside;
        if (painter.ready(under)) painter.draw(under, { ...parts, uCut: 0 });
        if (turn.running && painter.ready(turn.inside)) painter.draw(turn.inside, { ...parts, uCut: 1 });
        if (scene < 0.99) painter.draw("glass", { ...glass, uOver: 1 });
      } else painter.draw("glass", { ...glass, uOver: 0 });

      const alpha = orbShown * turn.ball.alpha * arrived[turn.ball.kind];
      if (orbAt && alpha > 0.004 && painter.ready(turn.ball.kind)) {
        // Only the square around the ball is drawn again.
        const size = Math.ceil(orbAt.r * h * HALO);
        const left = Math.round(((orbAt.x + aspect) / (2 * aspect)) * w - size / 2);
        const bottom = Math.round(((orbAt.y + 1) / 2) * h - size / 2);
        gl.viewport(left, bottom, size, size);
        painter.draw(turn.ball.kind, {
          ...shared,
          uRes: [size, size],
          uOrigin: [left, bottom],
          uOrb: 1,
          uOrbAlpha: alpha,
          uScene: 1,
          // Three of the seven notes: enough that one is always there, few enough to be large.
          uBuild: -0.486,
          uSide: 0,
          uAspect: 1,
          uMouse: [0, 0],
          uReelA: [-0.62, 0.24, 0.6, 0.78],
          uReelB: [0.66, -0.2, 0.5, 0.55],
          uSpin: [-roll * 2.1, -roll * 2.8],
          uStrip: [0.15, 0.12, roll],
          uStaff: [0, 0.12, 0.1, 0.42],
        });
        gl.viewport(0, 0, w, h);
      }
      if (turn.running && painter.ready("ridge")) painter.draw("ridge", shared);
    };
    id = requestAnimationFrame(tick);

    return () => {
      running.current = false;
      cancelAnimationFrame(id);
      removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", poke);
      wanted.current.splice(0).forEach((give) => give(""));
    };
  }, []);

  return <canvas ref={canvas} className="liquid" aria-hidden="true" />;
}

/** Draws the glass once more, off screen, centred and whole, whatever the page is showing. */
function takePicture(painter: Painter, shared: Values, time: number): string {
  const { gl } = painter;
  const { w, h } = PICTURE;
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

  const drops = new Float32Array(24);
  placeDrops({ time, mouse: [0, 0], work: 0, melt: 0 }, drops);
  gl.viewport(0, 0, w, h);
  painter.draw("glass", {
    ...shared,
    uRes: [w, h],
    uPx: 1,
    uPanel: NOWHERE,
    uWipe: [0, 0, 0, 0],
    uDrops: drops,
    uCount: 6,
    uJoin: 0.62,
    uRipple: 0.016,
    uCentre: [0, 0],
    uZoom: 1.18,
    uOver: 0,
    uFade: 1,
    uFar: 6.4,
  });
  const pixels = new Uint8ClampedArray(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels as unknown as Uint8Array);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(target);
  gl.deleteTexture(texture);

  const full = document.createElement("canvas");
  full.width = w;
  full.height = h;
  full.getContext("2d")!.putImageData(new ImageData(pixels, w, h), 0, 0);
  const out = document.createElement("canvas");
  out.width = w / 1.5;
  out.height = h / 1.5;
  const g = out.getContext("2d")!;
  // WebGL counts rows from the bottom.
  g.translate(0, out.height);
  g.scale(1, -1);
  g.drawImage(full, 0, 0, out.width, out.height);
  return out.toDataURL("image/jpeg", 0.85);
}

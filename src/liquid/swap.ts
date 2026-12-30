import type { Kind } from "../../shared/types";

export const SWAP_SECONDS = 1.35;

const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(Math.max((t - a) / (b - a), 0), 1);
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** A place on the page: middle and radius, in half screen heights, like the shader's. */
export interface Ball {
  x: number;
  y: number;
  r: number;
}

/**
 * The change between Song and Film: a wave of liquid glass runs out from the switch,
 * and the ball on the landing melts, flies through the big glass and forms again.
 * Changing your mind halfway simply runs it backwards.
 */
export function createSwap(first: Kind) {
  let inside = first;
  let t = 1;
  let forward = true;

  return {
    step(dt: number, kind: Kind, still: boolean) {
      if (still) {
        inside = kind;
        t = 1;
      } else if (t >= 1 && kind !== inside) {
        inside = kind;
        t = 0;
      }
      forward = kind === inside;
      if (t < 1 || !forward) t = Math.min(Math.max(t + ((forward ? 1 : -1) * dt) / SWAP_SECONDS, 0), 1);
      if (t <= 0 && !forward) {
        // All the way back: what was outside the wave is everything again.
        inside = kind;
        t = 1;
      }
      const other: Kind = inside === "song" ? "film" : "song";
      const early = t < 0.5;
      return {
        running: t < 1,
        inside,
        outside: other,
        /** How far the wave has run, 0 to 1. Slow to swell, then quick, then easing out. */
        wave: mix(smooth(0, 0.92, t), t / 0.92, 0.35),
        ball: { kind: early && t < 1 ? other : inside, alpha: t >= 1 ? 1 : early ? 1 - smooth(0.02, 0.17, t) : smooth(0.72, 0.88, t) },
      };
    },
    /** The flying drop, or null when nothing flies. `big` is the glass it passes through. */
    drop(from: Ball, to: Ball, big: { x: number; y: number }): Ball | null {
      if (t >= 1) return null;
      const s = smooth(0.08, 0.8, t);
      const over = Math.sin(Math.PI * s);
      const there = smooth(0, 0.05, t) * (1 - smooth(0.88, 1, t));
      return {
        x: mix(from.x, to.x, s),
        y: mix(mix(from.y, to.y, s), big.y, over * 0.8),
        r: mix(from.r, to.r, s) * (1 - 0.34 * over) * there,
      };
    },
  };
}

import { describe, expect, it } from "vitest";
import { placeDrops } from "../src/liquid/drops";
import { createPace, sharpness } from "../src/liquid/pace";
import { createStage } from "../src/liquid/stage";
import { createSwap, SWAP_SECONDS } from "../src/liquid/swap";
import { middleCrop } from "../src/parts/thumbnail";

const run = (gaps: (i: number) => number, frames = 600) => {
  const pace = createPace();
  for (let i = 0; i < frames; i++) pace.frame(gaps(i));
  return pace.quality;
};

describe("pace", () => {
  it("stays sharp whenever frames arrive evenly, at any speed", () => {
    for (const gap of [8.3, 16.7, 33.3]) expect(run(() => gap)).toBe(1);
  });
  it("draws fewer pixels when frames are uneven, but never too few", () => {
    expect(run((i) => (i % 2 ? 8.3 : 25))).toBe(0.6);
  });
  it("gets its sharpness back once the computer is calm again", () => {
    expect(run((i) => (i < 400 && i % 2 ? 25 : 8.3), 500)).toBeLessThan(1);
    expect(run((i) => (i < 400 && i % 2 ? 25 : 8.3), 3000)).toBe(1);
  });
  it("stops asking for more than the graphics chip can give", () => {
    // Frames are only even at the softer setting.
    const pace = createPace();
    let changes = 0;
    let was = pace.quality;
    for (let i = 0; i < 60_000; i++) {
      pace.frame(pace.quality === 1 && i % 2 ? 25 : 8.3);
      if (pace.quality !== was) changes++;
      was = pace.quality;
    }
    expect(changes).toBeLessThan(16);
  });
  it("forgives an odd hiccup and coming back from another tab", () => {
    expect(run((i) => (i % 40 === 0 ? 30 : 8.3))).toBe(1);
    expect(run((i) => (i % 100 === 0 ? 5000 : 8.3))).toBe(1);
  });
});

describe("drops", () => {
  const drops = new Float32Array(24);
  it("stay inside the area that gets drawn", () => {
    for (let time = 0; time < 500; time += 0.37) {
      for (const work of [0, 0.5, 1]) {
        placeDrops({ time, mouse: [1, -1], work, melt: 0 }, drops);
        for (let i = 0; i < 24; i += 4) {
          expect(Math.abs(drops[i]!) + drops[i + 3]!).toBeLessThan(2.1);
          expect(Math.abs(drops[i + 1]!) + drops[i + 3]!).toBeLessThan(1.45);
        }
      }
    }
  });
  it("vanish completely once melted, even where they merge", () => {
    placeDrops({ time: 3, mouse: [0, 0], work: 1, melt: 1 }, drops);
    for (let i = 3; i < 24; i += 4) expect(drops[i]!).toBeCloseTo(-0.35);
  });
});

describe("stage", () => {
  const input = { aspect: 1.78, narrow: false, side: false, working: false, progress: 0, still: false };
  const run = (stage: ReturnType<typeof createStage>, over: Partial<typeof input>, seconds = 6) => {
    let last = stage.step(1 / 60, { ...input, ...over });
    for (let t = 0; t < seconds; t += 1 / 60) last = stage.step(1 / 60, { ...input, ...over });
    return last;
  };

  it("leaves the landing alone until the writing starts, and gives it back afterwards", () => {
    const stage = createStage();
    expect(run(stage, {}).scene).toBeLessThan(0.001);
    expect(run(stage, { working: true }).scene).toBeGreaterThan(0.99);
    expect(run(stage, {}).scene).toBeLessThan(0.001);
  });

  it("winds film from one reel to the other as the writing arrives", () => {
    const stage = createStage();
    const start = run(stage, { working: true, progress: 0.05 });
    const end = run(stage, { working: true, progress: 0.95 });
    expect(start.reelA[3]).toBeGreaterThan(start.reelB[3]);
    expect(end.reelB[3]).toBeGreaterThan(end.reelA[3]);
  });

  it("doesn't rewind the reel when only one part is rewritten", () => {
    const stage = createStage();
    const before = run(stage, { side: true });
    const during = run(stage, { side: true, working: true, progress: 0.1 });
    expect(during.reelB[3]).toBeCloseTo(before.reelB[3], 2);
  });

  it("keeps still for people who asked for less motion", () => {
    const stage = createStage();
    const a = run(stage, { side: true, still: true });
    const b = run(stage, { side: true, still: true });
    expect(b.strip[2]).toBe(a.strip[2]);
    expect(b.spin).toEqual(a.spin);
  });
});

describe("changing between Song and Film", () => {
  const left = { x: -1.4, y: -0.3, r: 0.3 };
  const right = { ...left, x: 1.4 };
  const big = { x: 0, y: 0.26 };
  const play = (swap: ReturnType<typeof createSwap>, kind: "song" | "film", seconds: number) => {
    let last = swap.step(0, kind, false);
    for (let t = 0; t < seconds; t += 1 / 120) last = swap.step(1 / 120, kind, false);
    return last;
  };

  it("carries the ball from one side to the other, through the big glass", () => {
    const swap = createSwap("song");
    expect(swap.step(0, "song", false).running).toBe(false);
    play(swap, "film", 0.02);
    expect(swap.drop(left, right, big)!.x).toBeCloseTo(-1.4, 1);
    play(swap, "film", SWAP_SECONDS * 0.43);
    expect(Math.abs(swap.drop(left, right, big)!.x)).toBeLessThan(0.4);
    expect(swap.drop(left, right, big)!.y).toBeGreaterThan(0);
    const end = play(swap, "film", SWAP_SECONDS);
    expect(end).toMatchObject({ running: false, inside: "film", ball: { kind: "film", alpha: 1 } });
    expect(swap.drop(left, right, big)).toBeNull();
  });
  it("runs backwards when someone changes their mind", () => {
    const swap = createSwap("song");
    const out = play(swap, "film", 0.5).wave;
    const back = play(swap, "song", 0.2);
    expect(back.running).toBe(true);
    expect(back.wave).toBeLessThan(out);
    expect(play(swap, "song", 1)).toMatchObject({ running: false, inside: "song", ball: { kind: "song", alpha: 1 } });
  });
  it("changes at once for people who asked for less motion", () => {
    const swap = createSwap("song");
    expect(swap.step(1 / 60, "film", true)).toMatchObject({ running: false, inside: "film" });
  });
});

it("crops any picture to the middle 16:9, as YouTube does", () => {
  expect(middleCrop(1280, 720)).toEqual({ x: 0, y: 0, w: 1280, h: 720 });
  expect(middleCrop(1000, 1000)).toEqual({ x: 0, y: 218.75, w: 1000, h: 562.5 });
  expect(middleCrop(4000, 900)).toEqual({ x: 1200, y: 0, w: 1600, h: 900 });
});

it("draws sharper on small screens and never too much on large ones", () => {
  expect(sharpness(375, 812, 3)).toBe(1.5);
  expect(sharpness(1440, 900, 1)).toBeLessThanOrEqual(1);
  for (const [w, h] of [[1646, 926], [1920, 1080]] as const) expect(w * h * sharpness(w, h, 2) ** 2).toBeCloseTo(1_100_000, -3);
});

type Four = [number, number, number, number];

export interface StageInput {
  aspect: number;
  narrow: boolean;
  /** True once there are results to frame. */
  side: boolean;
  working: boolean;
  progress: number;
  /** For people who asked their device for less motion. */
  still: boolean;
}

export interface Stage {
  scene: number;
  build: number;
  side: number;
  reelA: Four;
  reelB: Four;
  spin: [number, number];
  strip: [number, number, number];
  staff: Four;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Matches the shader: how far the wound film reaches, as a share of the reel. */
const reach = (full: number) => mix(0.36, 0.93, full);

/** Moves the reels, the film and the staff from one frame to the next. */
export function createStage() {
  let scene = 0;
  let side = 0;
  let build = 1;
  let hurry = 0;
  let travel = 0;
  const spin: [number, number] = [0.4, 1.1];

  return {
    step(dt: number, i: StageInput): Stage {
      const ease = (rate: number) => 1 - Math.exp(-dt * rate);
      const on = i.side || i.working;
      if (on && scene < 0.01) {
        // Start the show from the top, in the place where it is about to happen.
        build = i.working && !i.side ? 0 : 1;
        side = i.side ? 1 : 0;
      }
      scene += ((on ? 1 : 0) - scene) * ease(on ? 2.4 : 3.2);
      side += ((i.side ? 1 : 0) - side) * ease(1.7);
      // Rewriting one part shouldn't rewind the reel, so only a full run builds up.
      build += ((i.working && !i.side ? i.progress : 1) - build) * ease(1.6);
      hurry += ((i.working ? 1 : 0) - hurry) * ease(1.4);

      const a = i.aspect;
      const [xc, rc] = [Math.min(0.86, a * 0.53), Math.min(0.39, a * 0.36)];
      const [xs, rs] = i.narrow ? [a * 0.9, a * 0.56] : [a * 0.88, 0.54];
      // The reels roll in from the wings.
      const enter = 1 + (1 - scene) * 0.7;
      const x = mix(xc, xs, side) * enter;
      const radius = mix(rc, rs, side);
      const fullA = mix(0.95, 0.46, build);
      const fullB = mix(0.06, 0.72, build);
      const yA = mix(0.36, i.narrow ? 0.56 : -0.34, side);
      const yB = mix(0.36, i.narrow ? 0.4 : 0.02, side);
      const reelA: Four = [-x, yA, radius, fullA];
      const reelB: Four = [x, yB, radius, fullB];

      const speed = i.still ? 0 : 0.13 + 0.26 * hurry;
      travel += speed * dt;
      // Film moves at one speed, so an emptier reel has to turn faster.
      spin[0] -= (speed * dt) / (radius * reach(fullA));
      spin[1] -= (speed * dt) / (radius * reach(fullB));

      const middle = (yA + yB) / 2 + (radius * (reach(fullA) + reach(fullB))) / 2;
      const half = mix(Math.min(0.092, a * 0.1), i.narrow ? 0.05 : 0.084, side);
      return {
        scene,
        build,
        side,
        reelA,
        reelB,
        spin,
        // Beside the results, the film climbs over the page and runs behind the header.
        strip: [half, mix(0.1, 0.87 - middle, side), travel],
        staff: [mix(0.36, i.narrow ? 0.79 : 0.3, side), mix(Math.min(0.2, a * 0.2), i.narrow ? 0.05 : 0.5, side), mix(Math.min(0.074, a * 0.075), i.narrow ? 0.03 : 0.062, side), mix(Math.min(0.225, a * 0.24), i.narrow ? 0.1 : 0.2, side)],
      };
    },
  };
}

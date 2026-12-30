export interface Pose {
  time: number;
  mouse: readonly number[];
  /** 0 = drifting, 1 = split into circling drops. */
  work: number;
  /** 0 = whole, 1 = melted away to make room for the scene. */
  melt: number;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Places the six drops: x, y, z and size for each. */
export function placeDrops({ time, mouse, work, melt }: Pose, out: Float32Array): void {
  // Past zero, so that merging drops disappear completely.
  const shrink = (size: number) => size - (size + 0.35) * melt;
  out[0] = mouse[0]! * 0.62 * (1 - work);
  out[1] = mouse[1]! * 0.42 * (1 - work);
  out[2] = 0;
  out[3] = shrink(mix(0.78, 0.3, work));
  const t = time * 0.45;
  for (let f = 0; f < 5; f++) {
    const a = time * 1.5 + f * 1.2566;
    const pull = 1 + 0.25 * melt;
    const i = (f + 1) * 4;
    out[i] = mix(Math.sin(t * (0.7 + f * 0.13) + f * 2.1) * 1.55, Math.cos(a) * 1.35 * pull, work);
    out[i + 1] = mix(Math.cos(t * (0.6 + f * 0.17) + f * 1.3) * 0.72, Math.sin(a) * 0.98 * pull, work);
    out[i + 2] = mix(Math.sin(t * 0.5 + f * 3) * 0.5, 0.45 * Math.sin(a * 2 + f) * pull, work);
    out[i + 3] = shrink(0.34 + 0.07 * Math.sin(f * 5));
  }
}

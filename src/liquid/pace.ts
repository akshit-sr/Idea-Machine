/** Sharpest to softest. The glass has no fine detail, so even the lowest looks clean. */
const STEPS = [1, 0.82, 0.7, 0.6];
/** About as many pixels as built-in laptop graphics can draw 120 times a second, with room to spare. */
const PIXELS = 1_100_000;
const SAMPLE = 50;
/** Calm samples in a row before trying a sharper picture: about four seconds at 120 Hz. */
const CALM = 10;

/** Canvas pixels per CSS pixel. Small, sharp phone screens get more, large ones fewer. */
export const sharpness = (width: number, height: number, density: number) =>
  Math.max(0.5, Math.min(Math.sqrt(PIXELS / (width * height)), density, 1.5));

/**
 * Watches for uneven frames and draws fewer pixels when it finds them.
 *
 * A steady slow rate is left alone: that is the browser saving power or a 60 Hz
 * screen, and drawing less would only make the picture worse. Uneven frames
 * mean the graphics chip is missing its deadline, and drawing less does help.
 *
 * Often something else was busy for a moment, so after a calm stretch it tries
 * the sharper picture again. Each time that fails, it waits twice as long.
 */
export function createPace() {
  let step = 0;
  let calm = 0;
  let patience = CALM;
  let trying = false;
  let gaps: number[] = [];
  let skip = 30; // the first frames are always bumpy
  return {
    get quality() {
      return STEPS[step]!;
    },
    frame(gap: number) {
      if (gap > 250) skip = 10; // back from another tab
      if (skip > 0) {
        skip--;
        gaps = [];
        return;
      }
      gaps.push(gap);
      if (gaps.length < SAMPLE) return;
      const sorted = gaps.sort((a, b) => a - b);
      const usual = sorted[Math.floor(SAMPLE * 0.1)]!;
      const late = sorted.filter((g) => g > usual * 1.5).length;
      gaps = [];
      if (late > SAMPLE * 0.16 && step < STEPS.length - 1) {
        step++;
        skip = 20;
        calm = 0;
        if (trying) patience *= 2;
        trying = false;
      } else if (late <= SAMPLE * 0.04) {
        calm++;
        if (calm >= CALM) trying = false; // the sharper picture has held
        if (calm >= patience && step > 0) {
          step--;
          skip = 20;
          calm = 0;
          trying = true;
        }
      } else calm = 0;
    },
  };
}

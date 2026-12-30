type Colour = readonly [number, number, number];

/** Every colour that belongs to Song. Film's are written into the shaders next to them. */
export interface SongPalette {
  /** The backdrop, bottom to top. */
  low: Colour;
  mid: Colour;
  top: Colour;
  /** The light that glass picks up, bottom to top, and the strip light reflected in it. */
  roomLow: Colour;
  roomWarm: Colour;
  roomMid: Colour;
  roomTop: Colour;
  strip: Colour;
  /** Glass seen out of focus behind the panels. */
  hazeLow: Colour;
  hazeTop: Colour;
  /** The strings drift between these two, and so does the light between them. */
  lineA: Colour;
  lineB: Colour;
  noteLow: Colour;
  noteTop: Colour;
  glow: Colour;
}

/** Velvet and gold: a jazz club after dark. The matching CSS colours are at the top of styles.css. */
export const SONG: SongPalette = {
  low: [0.74, 0.2, 0.2],
  mid: [0.44, 0.04, 0.15],
  top: [0.09, 0.015, 0.06],
  roomLow: [1, 0.8, 0.42],
  roomWarm: [0.96, 0.56, 0.18],
  roomMid: [0.36, 0.03, 0.12],
  roomTop: [1, 0.86, 0.58],
  strip: [1, 0.93, 0.74],
  hazeLow: [0.94, 0.62, 0.3],
  hazeTop: [0.62, 0.22, 0.24],
  lineA: [1, 0.76, 0.36],
  lineB: [1, 0.42, 0.42],
  noteLow: [1, 0.74, 0.4],
  noteTop: [1, 0.94, 0.74],
  glow: [1, 0.55, 0.28],
};

/** Writes the palette into the shader as constants: song_low, song_mid and so on. */
export const songConstants = Object.entries(SONG)
  .map(([key, c]) => `const vec3 song_${key} = vec3(${c.map((v: number) => v.toFixed(3)).join(", ")});`)
  .join("\n");

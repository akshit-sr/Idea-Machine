/**
 * What the glass turns into once the writing starts: film running between two
 * reels, or a music staff with notes riding on it. Everything is flat shapes
 * lit as if they were glass, so it costs less than the landing's real 3D.
 *
 * Relies on uTime, film, room() and join() from shader.ts.
 */
export const SCENE_COMMON = `
uniform float uScene;    // 0 = landing glass, 1 = the scene has taken over
uniform float uBuild;    // while writing: how much has arrived, 0 to 1
uniform float uSide;     // 0 = centre stage, 1 = framing the results
uniform float uAspect;
uniform vec2 uMouse;
uniform vec4 uReelA;     // x, y, radius, how full (0 to 1)
uniform vec4 uReelB;
uniform vec2 uSpin;
uniform vec3 uStrip;     // half width, arc height, distance travelled
uniform vec4 uStaff;     // height on screen, wave size, line gap, note size


float dotAt(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 9173.13); }
float plate(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float rod(vec2 p, vec2 a, vec2 b) { vec2 v = b - a; return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0)); }

// Light on a flat shape with rounded glass edges. g points outwards, d is negative inside.
vec4 glassy(vec2 g, float d, float width, vec2 at) {
  float h = clamp(-d / width, 0.0, 1.0);
  float s = 1.0 - h;
  vec3 n = normalize(vec3(g * s * s * 1.7, 0.42 + h));
  vec3 v = normalize(vec3(at * 0.4, -1.0));
  float rim = pow(max(1.0 - n.z, 0.0), 1.4); // max() because rounding can take it below zero
  vec3 r = reflect(v, n);
  vec3 sheen = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + rim * 1.2 + at.y * 0.5 + at.x * 0.2));
  vec3 c = mix(room(refract(v, n, 0.7)), room(r) * 1.25, 0.25 + 0.65 * rim) + sheen * (0.10 + 0.5 * rim);
  c += pow(max(dot(r, normalize(vec3(-0.45, 0.75, 0.55))), 0.0), 22.0) * 0.9;
  return vec4(c, clamp(0.34 + 1.1 * rim, 0.0, 1.0));
}

`;

export const FILM_SCENE = `
// ---- Film -----------------------------------------------------------------

float reelShape(vec2 p, float R, float turn) {
  float r = length(p);
  float k = PI * 2.0 / 5.0;
  float a = mod(atan(p.y, p.x) - turn + k * 0.5, k) - k * 0.5;
  vec2 f = r * vec2(cos(a), sin(a));
  float d = r - R;
  d = max(d, 0.215 * R - length(f - vec2(0.575 * R, 0.0)));
  float b = abs(a) - k * 0.5;
  d = max(d, 0.045 * R - length(r * vec2(cos(b), sin(b)) - vec2(0.80 * R, 0.0)));
  return max(d, 0.075 * R - r);
}

void reel(inout vec3 col, vec2 q, vec4 at, float turn, float soft, float show) {
  vec2 p = q - at.xy;
  float R = at.z, r = length(p);
  if (r > R * 1.35) return;
  col *= 1.0 - 0.34 * show * smoothstep(R * 1.3, R * 0.85, r);

  // The wound film: dark, glossy, with fine rings.
  float pack = R * mix(0.36, 0.93, at.w);
  float a = atan(p.y, p.x);
  float gloss = pow(0.5 + 0.5 * cos(2.0 * (a - 0.85 - uMouse.x * 0.3)), 9.0) + 0.5 * pow(0.5 + 0.5 * cos(2.0 * (a + 0.75)), 16.0);
  float rings = 0.82 + 0.18 * sin(r / R * 190.0) * smoothstep(0.02, 0.004, soft);
  vec3 wound = mix(vec3(0.07, 0.05, 0.05), vec3(0.98, 0.58, 0.26), gloss * 0.62) * rings + vec3(0.20, 0.07, 0.02) * (r / R);
  col = mix(col, wound, 0.94 * show * smoothstep(soft, -soft, r - pack));

  float d = reelShape(p, R, turn);
  float cover = smoothstep(soft, -soft, d);
  if (cover > 0.0) {
    float e = 0.004 + soft * 0.5;
    vec2 g = vec2(reelShape(p + vec2(e, 0.0), R, turn) - d, reelShape(p + vec2(0.0, e), R, turn) - d) / e;
    vec4 c = glassy(g, d, 0.085 * R, p / R);
    col = mix(col, c.rgb, cover * c.a * show);
  }
}

float stripY(float x) {
  float k = clamp((x - uReelA.x) / (uReelB.x - uReelA.x), 0.0, 1.0);
  float a = uReelA.y + uReelA.z * mix(0.36, 0.93, uReelA.w);
  float b = uReelB.y + uReelB.z * mix(0.36, 0.93, uReelB.w);
  float up = smoothstep(0.0, 0.34, k) * smoothstep(1.0, 0.66, k);
  return mix(a, b, k) + up * (uStrip.y + (0.018 + 0.018 * uSide) * sin(x * 3.1 - uTime * 0.7) + 0.03 * uMouse.y);
}

// A little moving picture for each frame: a sky, a sun and some hills.
vec3 frameArt(vec2 f, float id) {
  float h = dotAt(vec2(id, 3.0));
  vec3 lowSky = mix(vec3(1.0, 0.72, 0.36), vec3(1.0, 0.46, 0.34), h);
  vec3 highSky = mix(vec3(0.10, 0.50, 0.56), vec3(0.30, 0.22, 0.52), dotAt(vec2(id, 8.0)));
  vec3 c = mix(lowSky, highSky, smoothstep(-0.5, 0.9, f.y));
  vec2 sun = vec2(mix(-0.5, 0.5, dotAt(vec2(id, 5.0))), mix(-0.1, 0.45, h));
  float r = length((f - sun) * vec2(1.0, 0.72));
  c += vec3(0.42, 0.22, 0.08) * exp(-r * 2.6);
  c = mix(c, vec3(1.0, 0.90, 0.66), smoothstep(0.23, 0.19, r));
  float hill = -0.42 + 0.2 * sin(f.x * 3.0 + id * 2.0) + 0.08 * sin(f.x * 7.0 + id);
  return mix(c, mix(vec3(0.04, 0.17, 0.22), vec3(0.22, 0.09, 0.12), h), smoothstep(0.03, -0.03, f.y - hill));
}

void strip(inout vec3 col, vec2 q, float y, float half_, float lean, float travel, float soft, float show) {
  float turn = max(cos(lean), 0.25);
  float v = (q.y - y) / (half_ * turn);
  float s = soft / half_;
  if (abs(v) > 1.0 + s) return;
  float u = (q.x - travel) / half_;
  float body = smoothstep(s, -s, abs(v) - 1.0);
  float hole = plate(vec2((fract(u / 0.44) - 0.5) * 0.44, abs(v) - 0.825), vec2(0.115, 0.082), 0.05);
  body *= 1.0 - smoothstep(s, -s, hole) * smoothstep(0.5, 0.1, s);
  float id = floor(u / 2.2);
  vec2 f = vec2((fract(u / 2.2) - 0.5) * 2.2, v);
  float window = smoothstep(s, -s, plate(f, vec2(1.0, 0.62), 0.1));
  vec3 c = mix(vec3(0.045, 0.05, 0.065), frameArt(vec2(f.x, f.y / 0.62), id) * 1.04, window);
  c *= 0.62 + 0.38 * turn;
  c += vec3(1.0, 0.92, 0.8) * (0.30 * pow(0.5 + 0.5 * sin(q.x * 2.3 + lean * 3.0 + uTime * 0.25), 14.0) + 0.22 * smoothstep(0.10, 0.0, 1.0 - abs(v)));
  col = mix(col, c, body * show * mix(0.86, 0.96, window));
}

void filmScene(inout vec3 col, vec2 q, float soft, float show) {
  // A second strip far behind, out of focus, for depth.
  float back = -0.35 + 0.30 * sin(q.x * 0.9 + uTime * 0.13) + q.x * 0.22;
  strip(col, q, back, uStrip.x * 2.5, 0.5 + 0.4 * sin(q.x + uTime * 0.2), -uStrip.z * 0.55, 0.05, show * 0.20);

  if (q.x > uReelA.x && q.x < uReelB.x) {
    float y = stripY(q.x);
    float slope = (stripY(q.x + 0.01) - y) * 100.0;
    float lean = 0.85 * sin(q.x * 1.7 - uTime * 0.42) + 0.3 * uMouse.x;
    // Slopes are measured straight up, so widen the strip there to keep it even.
    // It slips in behind each reel instead of stopping at the middle.
    float tuck = smoothstep(0.12, 0.62, (q.x - uReelA.x) / uReelA.z) * smoothstep(0.12, 0.62, (uReelB.x - q.x) / uReelB.z);
    strip(col, q, y, uStrip.x * sqrt(1.0 + slope * slope), lean, uStrip.z, soft, show * tuck);
  }
  reel(col, q, uReelA, uSpin.x, soft, show);
  reel(col, q, uReelB, uSpin.y, soft, show);
}

`;

export const SONG_SCENE = `
// ---- Song -----------------------------------------------------------------

float staffY(float x) {
  float t = uTime;
  float bend = (uMouse.y - uStaff.x) * 0.16 * exp(-pow(x - uMouse.x * uAspect, 2.0) * 3.0) * (1.0 - uSide);
  return uStaff.x + uStaff.y * (0.62 * sin(x * 1.35 - t * 0.42) + 0.38 * sin(x * 2.4 + t * 0.31 + 1.0)) + bend;
}
// The staff twists like a ribbon, so its lines draw together and apart.
float staffGap(float x) { return uStaff.z * (0.70 + 0.30 * sin(x * 1.15 + uTime * 0.36)); }

float noteShape(vec2 p, float pair) {
  mat2 tilt = mat2(0.93, -0.36, 0.36, 0.93);
  float d = (length(tilt * p * vec2(1.0, 1.38)) - 0.235) * 0.82;
  d = join(d, rod(p, vec2(0.185, 0.03), vec2(0.185, 1.0)) - 0.052, 0.05);
  if (pair > 0.5) {
    vec2 b = p - vec2(0.80, 0.12);
    d = min(d, join((length(tilt * b * vec2(1.0, 1.38)) - 0.235) * 0.82, rod(b, vec2(0.185, 0.03), vec2(0.185, 1.0)) - 0.052, 0.05));
    return join(d, rod(p, vec2(0.20, 0.96), vec2(0.97, 1.08)) - 0.10, 0.04);
  }
  float k = clamp((1.0 - p.y) / 0.62, 0.0, 1.0);
  return join(d, max(abs(p.x - 0.185 - 0.40 * sin(k * 2.1) * k) - 0.10 * (1.0 - 0.7 * k), abs(p.y - 0.70) - 0.31), 0.06);
}

void songScene(inout vec3 col, vec2 q, float soft, float show) {
  // The staff sweeps in as the glass melts away. Notes then join as the writing arrives.
  float edge = mix(-uAspect - 0.3, uAspect + 0.6, min(uScene * 1.04, 1.0));
  float open = 1.0 - smoothstep(0.004, 0.03, soft);
  float drawn = smoothstep(edge + 0.02, edge - 0.35, q.x);
  float y = staffY(q.x), gap = staffGap(q.x);
  float slope = (staffY(q.x + 0.01) - y) * 100.0;
  float flat_ = 1.0 / sqrt(1.0 + slope * slope);
  float beat = exp(-fract(uTime * 0.72) * 3.2);
  float off = q.y - y;

  if (drawn > 0.0) {
    // A veil of light between the lines.
    float veil = smoothstep(2.35, 1.6, abs(off) / gap);
    float shine = pow(0.5 + 0.5 * sin(q.x * 1.6 - uTime * 0.5 + off * 3.0), 3.0);
    col = mix(col, mix(song_lineA, song_lineB, 0.5 + 0.5 * sin(q.x * 1.2 + uTime * 0.2)), veil * drawn * show * (0.12 + 0.24 * shine) * mix(0.35, 1.0, open));

    // Plucks: small fast ripples that run along the strings.
    float run = mod(uTime * 0.55, 2.0 * uAspect + 1.6) - uAspect - 0.8;
    float near = exp(-pow(q.x - run, 2.0) * 9.0);
    for (int i = 0; i < 5; i++) {
      float n = float(i) - 2.0;
      float hum = 0.011 * near * sin(q.x * 46.0 - uTime * 15.0 + n * 1.9);
      float d = abs(off - n * gap - hum) * flat_;
      vec3 c = mix(song_lineA, song_lineB, 0.5 + 0.5 * sin(q.x * 0.9 + n * 0.55 - uTime * 0.3));
      float line = smoothstep(0.0052 + soft, 0.0052 - min(soft, 0.004), d);
      col = mix(col, c * 0.45 + 0.62, line * drawn * show * 0.95);
      col += c * drawn * show * (0.0045 + 0.004 * near) / (d + 0.022) * mix(1.0, 0.5, uSide);
    }
  }
  col += mix(song_lineA, vec3(1.0), 0.4) * show * exp(-pow((q.x - edge + 0.1) * 5.0, 2.0)) * exp(-abs(off) * 5.0) * 0.7;

  // A quieter echo further back, moving the other way.
  float low = -0.56 + 0.17 * sin(q.x * 1.1 + uTime * 0.27) + 0.07 * sin(q.x * 2.7 - uTime * 0.35);
  float lowSlope = 0.187 * cos(q.x * 1.1 + uTime * 0.27) + 0.189 * cos(q.x * 2.7 - uTime * 0.35);
  float lowGap = 0.085 * (0.65 + 0.35 * sin(q.x * 0.9 - uTime * 0.3));
  float lowOff = q.y - low;
  col = mix(col, song_lineB, smoothstep(2.4, 0.4, abs(lowOff) / lowGap) * 0.13 * drawn * show);
  for (int i = 0; i < 3; i++) {
    float d = abs(lowOff - (float(i) - 1.0) * lowGap) / sqrt(1.0 + lowSlope * lowSlope);
    col += mix(song_lineB, vec3(1.0), 0.35) * drawn * show * (smoothstep(0.014 + soft, 0.0, d) * 0.26 + 0.0022 / (d + 0.03));
  }

  // Notes ride the staff from right to left and come round again.
  float span = 2.0 * uAspect + 1.4;
  float size = uStaff.w;
  for (int i = 0; i < 7; i++) {
    float n = float(i);
    float x = mod(n * span / 7.0 - uStrip.z * 0.62, span) - span * 0.5;
    if (abs(q.x - x - size * 0.3) > size * 1.5) continue;
    float seen = smoothstep(edge, edge - 0.3, x) * show * smoothstep(-1.0, 0.0, 3.7 + uBuild * 3.5 - mod(n * 3.0, 7.0));
    if (seen <= 0.0) continue;
    float line = mod(n * 3.0, 5.0) - 2.0;
    vec2 c = vec2(x, staffY(x) + line * staffGap(x) * 0.9);
    vec2 p = q - c;
    if (abs(p.y - size * 0.4) > size * 1.6) continue;
    float a = 0.16 * sin(uTime * 0.8 + n * 1.7) + 0.35 * atan((staffY(x + 0.02) - staffY(x)) * 50.0);
    p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p / (size * (1.0 + 0.07 * beat));
    float pair = step(0.5, fract(n * 0.5));
    float d = noteShape(p, pair);
    float s = soft / size;
    col *= 1.0 - 0.22 * seen * exp(-max(d, 0.0) * 9.0);
    col += song_glow * seen * 0.13 * exp(-max(d, 0.0) * 4.0);
    float cover = smoothstep(s, -s, d);
    if (cover > 0.0) {
      float e = 0.02 + s * 0.5;
      vec2 g = vec2(noteShape(p + vec2(e, 0.0), pair) - d, noteShape(p + vec2(0.0, e), pair) - d) / e;
      vec4 lit = glassy(g, d, 0.13, p * 0.9);
      vec3 bright = mix(song_noteLow, song_noteTop, clamp(p.y, 0.0, 1.0));
      col = mix(col, lit.rgb * 0.72 + bright * 0.42, cover * seen * 0.97);
    }
  }
}
`;

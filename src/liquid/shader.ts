import { songConstants } from "./palette";
import { FILM_SCENE, SCENE_COMMON, SONG_SCENE } from "./scenes";

/*
 * Four small programs instead of one large one. A single program that could draw
 * everything took Firefox five seconds to prepare, and the page froze meanwhile.
 * Split up, each takes a fraction of that, and they are prepared in the background.
 *
 * All of them give premultiplied colour, so they can be laid over one another.
 */
export const VERTEX = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const head = (film: string) => `#version 300 es
precision highp float;
out vec4 frag;

uniform vec2 uRes;       // size of the area being drawn, in pixels
uniform vec2 uOrigin;    // and its lower left corner
uniform float uTime;
uniform float uPx;       // canvas pixels per CSS pixel
uniform vec4 uPanel;     // left, bottom, right, top of the text area, in pixels
uniform vec4 uName;      // the app's name in the corner, in the same units
uniform vec4 uWipe;      // the wave between Song and Film: centre, radius, 1 while it runs
uniform float uInside;   // what lies inside the wave: 0 = song, 1 = film

const float PI = 3.14159265;
const float WAVE = 0.20; // how wide the ridge of glass at the front of the wave is
${film}
${songConstants}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec3 room(vec3 d) {
  float y = d.y * 0.5 + 0.5;
  vec3 c = mix(mix(song_roomLow, vec3(1.00, 0.62, 0.20), film), mix(song_roomWarm, vec3(0.94, 0.36, 0.22), film), smoothstep(0.0, 0.35, y));
  c = mix(c, mix(song_roomMid, vec3(0.02, 0.42, 0.50), film), smoothstep(0.28, 0.72, y));
  c = mix(c, mix(song_roomTop, vec3(0.30, 0.88, 0.80), film), smoothstep(0.70, 1.0, y));
  // Two lamps and a long strip light.
  c += vec3(1.0, 0.95, 0.86) * pow(max(dot(d, normalize(vec3(0.5, 0.7, 0.5))), 0.0), 26.0) * 1.6;
  c += mix(song_strip, vec3(1.0, 0.86, 0.60), film) * smoothstep(0.70, 0.82, sin(d.x * 3.0 + d.y * 5.0 + 1.0)) * 0.34;
  return c;
}

float join(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// The backdrop: a jazz club for songs, the classic teal and orange grade for films.
vec3 backdrop(vec2 uv) {
  float w1 = uv.y + 0.10 * sin(uv.x * 3.0 + uTime * 0.2);
  float w2 = uv.y + 0.14 * sin(uv.x * 2.4 - uTime * 0.15);
  vec3 low = mix(song_low, vec3(0.76, 0.33, 0.11), film);
  vec3 mid = mix(song_mid, vec3(0.05, 0.36, 0.42), film);
  vec3 top = mix(song_top, vec3(0.01, 0.11, 0.20), film);
  return mix(mix(low, mid, smoothstep(0.0, 0.40, w1)), top, smoothstep(0.24, 0.86, w2));
}

// How far a point is from the front of the wave. Negative means the wave has passed it.
float front(vec2 q) {
  vec2 v = q - uWipe.xy;
  float loose = min(uWipe.z * 1.6, 1.0);
  return length(v) - uWipe.z
    + loose * (0.10 * sin(v.x * 3.7 + uTime * 2.1) * sin(v.y * 3.1 - uTime * 1.7) + 0.035 * sin(v.x * 8.3 - uTime * 3.1) * sin(v.y * 7.1 + uTime * 2.6));
}
// Whatever is seen through the ridge is shifted, as through a thick lens.
vec2 bend(vec2 q, float d) {
  return normalize(q - uWipe.xy + 1e-4) * sin(clamp(d / WAVE, -1.0, 1.0) * PI) * 0.075;
}
// The two sides run into each other underneath the ridge, like ink.
float melted(float d) { return smoothstep(0.075, -0.075, d); }
// 1 behind the panels, 0 in the open.
float behind() {
  vec2 gap = max(uPanel.xy - gl_FragCoord.xy, gl_FragCoord.xy - uPanel.zw) / uPx;
  return 1.0 - smoothstep(-2.0, 14.0, max(gap.x, gap.y));
}
float grain() { return (hash(gl_FragCoord.xy) - 0.5) / 140.0; }
`;

/**
 * Drops of glass that merge where they touch, drawn by walking a ray through
 * a distance field. What you see in the glass is the room's coloured light,
 * bent on the way through and reflected off the surface.
 *
 * Three things keep it light: the drops are placed once per frame on the CPU,
 * rays that can't meet a drop are never walked, and behind the panels the glass
 * is painted out of focus, which saves the browser from blurring the page.
 */
export const GLASS = `${head("float film;")}
uniform vec2 uCentre;    // where the glass sits, in half screen heights
uniform float uZoom;
uniform vec4 uDrops[7];  // position and size; the seventh only flies between Song and Film
uniform int uCount;
uniform float uJoin;     // how eagerly drops merge
uniform float uRipple;
uniform float uOver;     // 1 = laid over a scene, so without a backdrop
uniform float uFade;
uniform float uFar;      // how far a ray is worth walking

float glass(vec3 p) {
  float d = length(p - uDrops[0].xyz) - uDrops[0].w;
  for (int i = 1; i < 7; i++) if (i < uCount) d = join(d, length(p - uDrops[i].xyz) - uDrops[i].w, uJoin);
  return d + uRipple * sin(p.x * 6.0 + uTime) * sin(p.y * 7.0 - uTime * 0.8) * sin(p.z * 6.0);
}

void main() {
  vec2 q = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float px = 2.0 / uRes.y;
  film = uInside;
  if (uWipe.w > 0.5) {
    float w = front(q);
    film = mix(1.0 - uInside, uInside, melted(w));
    q += bend(q, w);
  }
  float a = 1.0 - uOver;
  vec3 col = uOver > 0.5 ? vec3(0.0) : backdrop(0.5 + 0.5 * q * uRes.y / uRes);
  float hidden = behind();

  vec2 p = (q - uCentre) / uZoom;
  vec3 o = vec3(0.0, 0.0, 4.2);
  vec3 d = normalize(vec3(p, -2.3));

  // How close this ray comes to each drop, worked out directly.
  float miss = 9.0, start = 99.0; // 99: this ray meets nothing
  for (int i = 0; i < 7; i++) {
    if (i < uCount) {
      vec3 c = uDrops[i].xyz - o;
      float along = dot(c, d);
      float side = length(c - d * along) - uDrops[i].w;
      miss = i == 0 ? side : join(miss, side, uJoin);
      if (side < 0.34) start = min(start, along - uDrops[i].w - 0.34);
    }
  }
  col += mix(song_glow, vec3(1.0, 0.75, 0.40), film) * 0.09 * exp(-max(miss, 0.0) * 3.0) * uFade;

  if (hidden > 0.0) {
    vec3 haze = mix(mix(song_hazeLow, song_hazeTop, smoothstep(-0.7, 0.7, p.y)), mix(vec3(0.86, 0.62, 0.42), vec3(0.58, 0.64, 0.56), smoothstep(-0.7, 0.7, p.y)), film);
    float k = 0.62 * hidden * smoothstep(0.30, -0.42, miss);
    col = mix(col, haze, k);
    a = mix(a, 1.0, k);
  }

  if (hidden < 1.0 && start < uFar) {
    float t = max(start, 0.0), near = 9.0, nearT = 0.0;
    bool hit = false;
    for (int i = 0; i < 40; i++) {
      float s = glass(o + d * t);
      if (s < near) { near = s; nearT = t; }
      if (s < 0.002) { hit = true; break; }
      t += s * 0.92;
      if (t > uFar) break;
    }
    // Rays that only just miss make a soft edge instead of a jagged one.
    float cover = (hit ? 1.0 : 1.0 - smoothstep(0.0, px * 2.8 / uZoom, near)) * (1.0 - hidden);

    if (cover > 0.0) {
      vec3 q = o + d * (hit ? t : nearT);
      vec2 e = vec2(1.0, -1.0) * 0.004;
      vec3 n = normalize(e.xyy * glass(q + e.xyy) + e.yyx * glass(q + e.yyx) + e.yxy * glass(q + e.yxy) + e.xxx * glass(q + e.xxx));
      float rim = pow(1.0 - max(dot(n, -d), 0.0), 3.0);
      // Each colour bends by a slightly different amount, as in real glass.
      vec3 through = vec3(room(refract(d, n, 0.72)).r, room(refract(d, n, 0.69)).g, room(refract(d, n, 0.66)).b);
      vec3 r = reflect(d, n);
      vec3 sheen = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + rim * 1.4 + n.y * 0.35));
      vec3 g = mix(through * 1.05, room(r) * 1.25, 0.28 + 0.72 * rim) + sheen * rim * 0.45;
      g += pow(max(dot(r, normalize(vec3(0.4, 0.8, 0.6))), 0.0), 90.0) * 1.4;
      col = mix(col, g, cover);
      a = mix(a, 1.0, cover);
    }
  }
  frag = vec4(col + grain() * a, a);
}
`;

/** Lays a scene over its own backdrop, either across the page or inside a ball of glass. */
const scene = (film: number, body: string, call: string) => `${head(`const float film = ${film}.0;`)}
uniform float uCut;      // 1 = only inside the wave
uniform float uOrb;      // 0 = across the page, 1 = inside the ball
uniform float uOrbAlpha;
${SCENE_COMMON}${body}
const float HALO = 1.36; // the ball's glow reaches this far

void main() {
  vec2 f = gl_FragCoord.xy - uOrigin;
  vec2 q = (f * 2.0 - uRes) / uRes.y;
  float px = 2.0 / uRes.y;

  // The scene is called in one place only: every extra call is compiled again in full.
  bool orb = uOrb > 0.5;
  vec2 ball = q * HALO;
  float r = length(ball);
  float a = 1.0, soft, show;
  vec2 seen;
  if (orb) {
    px *= HALO;
    a = 1.0 - smoothstep(1.0 - px * 1.5, 1.0, r);
    // A ball magnifies what is in the middle and squeezes the rest in around its edge.
    seen = ball * (0.80 + 0.62 * pow(min(r, 1.0), 5.0));
    soft = px * 0.9;
    show = 1.0;
  } else {
    seen = q;
    if (uWipe.w > 0.5) {
      float w = front(q);
      a = mix(1.0, melted(w), uCut);
      if (a <= 0.0) discard;
      seen += bend(q, w);
    }
    float hidden = behind();
    // A string passing behind the name looks like a line through it.
    vec2 away = max(max(uName.xy - gl_FragCoord.xy, gl_FragCoord.xy - uName.zw) / uPx, 0.0);
    soft = mix(px * 0.9, 0.035, hidden);
    show = uScene * mix(1.0, ${film ? "0.34" : "0.23"}, hidden) * mix(0.10, 1.0, smoothstep(2.0, 46.0, length(away)));
  }
  vec3 col = vec3(0.0);
  if (a > 0.0) {
    col = backdrop(0.5 + 0.5 * seen * uRes.y / uRes);
    ${call}(col, seen, soft, show);
  }
  if (!orb) {
    frag = vec4(col + grain(), 1.0) * a;
    return;
  }

  float glow = 0.32 * pow(clamp(1.0 - (r - 1.0) / (HALO - 1.0), 0.0, 1.0), 2.0);
  vec3 light = mix(song_glow, vec3(0.52, 0.86, 0.80), film);
  if (a > 0.0) {
    r = min(r, 0.999);
    vec3 n = vec3(ball * (r / max(length(ball), 0.001)), sqrt(1.0 - r * r));
    float rim = pow(1.0 - n.z, 2.6);
    vec3 look = reflect(vec3(ball * 0.18, -1.0), n);
    vec3 sheen = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + rim * 1.3 + n.y * 0.4));
    col *= 1.0 - 0.30 * smoothstep(0.55, 0.95, r);
    col = mix(col, room(look) * 1.15 + sheen * 0.35, clamp(rim * 1.25, 0.0, 0.92));
    // Two lamps, and the light that gathers at the bottom of the ball.
    col += pow(max(dot(look, normalize(vec3(-0.55, 0.75, 0.45))), 0.0), 70.0) * 1.3;
    col += pow(max(dot(look, normalize(vec3(0.75, 0.35, 0.40))), 0.0), 190.0) * 0.9;
    col += mix(song_noteLow, vec3(1.0, 0.80, 0.55), film) * 0.34 * smoothstep(0.45, 0.98, r) * smoothstep(-0.25, -0.95, n.y);
    col = min(col, vec3(1.0));
  }
  frag = vec4(col * a + light * glow * (1.0 - a), a + glow * 0.5 * (1.0 - a)) * uOrbAlpha;
}
`;
export const SONG = scene(0, SONG_SCENE, "songScene");
export const FILM = scene(1, FILM_SCENE, "filmScene");

/** The ridge of liquid glass at the front of the wave between Song and Film. */
export const RIDGE = `${head("float film;")}
void main() {
  vec2 q = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  float d = front(q);
  if (abs(d) > WAVE) discard;
  float x = d / WAVE;
  film = mix(1.0 - uInside, uInside, smoothstep(0.35, -0.35, x));
  vec2 g = normalize(q - uWipe.xy + 1e-4);
  vec3 n = normalize(vec3(g * sin(x * PI * 0.5) * 1.5, 0.35 + 1.1 * (1.0 - x * x)));
  vec3 r = reflect(normalize(vec3(q * 0.22, -1.0)), n);
  float edge = smoothstep(1.0, 0.90, abs(x));
  float rim = pow(max(1.0 - n.z, 0.0), 1.25);
  vec3 sheen = 0.5 + 0.5 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + rim * 1.5 + q.x * 0.25 + q.y * 0.3));
  float a = clamp(0.10 + rim * 1.05, 0.0, 0.80) * edge * mix(1.0, 0.3, behind());
  vec3 col = (room(r) * 1.15 + sheen * 0.30) * a;
  col += pow(max(dot(r, normalize(vec3(-0.35, 0.8, 0.5))), 0.0), 26.0) * 0.75 * edge * mix(1.0, 0.25, behind());
  frag = vec4(col, a);
}
`;

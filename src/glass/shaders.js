// The bottle is not a mesh. It is two smooth distances on a grid (to the outside of the shoe, and to the space for the
// liquid), and every pixel follows its light through air, glass and liquid, with the bending and the mirror of each border.

const COMMON = /* glsl */ `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2D;
#define PI 3.14159265
uniform sampler3D uVol;            // x: mm to the outside of the shoe, y: mm to the space for the liquid, below 0 is inside
uniform vec3 uLo, uN; uniform float uStep;
uniform vec4 uTurn;                // cos and sin of the turn, middle of the shoe
uniform float uTop, uFloor;        // where the liquid ends, where it starts
uniform vec4 uTilt, uSway;         // slope of the surface and of the borders deep inside (x, z), small waves (size, phase)
uniform float uLip;                // how far the edge of the surface climbs the glass (above 0) or bulges (below 0)
uniform sampler2D uSum;            // row 0: how much each color is dimmed up to a height, row 1: how much is scattered
uniform vec2 uSumY;                // lowest height in uSum, height it covers
uniform vec4 uRun[5];              // the liquid that runs over: x at the top, how far down (y), half its width, bend
uniform float uWet, uRim;          // 0: nothing runs over; height of the lowest point of the collar
uniform vec4 uPool[6]; uniform float uPoolHigh; uniform vec3 uPoolInk;
uniform sampler2D uSky; uniform vec4 uSkyBox;
const float GLASS = 1.5, LIQUID = 1.36;

vec3 toShoe(vec3 p) { vec2 q = vec2(uTurn.x * p.x - uTurn.y * p.z, uTurn.y * p.x + uTurn.x * p.z); return vec3(uTurn.z - q.x, p.y, q.y); }
vec3 dirShoe(vec3 d) { vec2 q = vec2(uTurn.x * d.x - uTurn.y * d.z, uTurn.y * d.x + uTurn.x * d.z); return vec3(-q.x, d.y, q.y); }
vec3 toWorld(vec3 p) { vec2 q = vec2(uTurn.z - p.x, p.z); return vec3(uTurn.x * q.x + uTurn.y * q.y, p.y, -uTurn.y * q.x + uTurn.x * q.y); }
vec3 dirWorld(vec3 d) { vec2 q = vec2(-d.x, d.z); return vec3(uTurn.x * q.x + uTurn.y * q.y, d.y, -uTurn.y * q.x + uTurn.x * q.y); }

float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }

// liquid that has run over the rim: a thin trail that clings to the glass, and a thick drop at its end
float runs(vec3 p, float a) {
  float d = 1e3;
  if (uWet <= 0.0 || abs(p.x - 68.0) > 46.0 || p.z < 8.0 || a > 9.0) return d;
  float off = max(a, -1.5), back = max(26.0 - p.z, 0.0);
  for (int i = 0; i < 5; i++) {
    vec4 r = uRun[i];
    if (r.z <= 0.0) continue;
    float fall = uRim - p.y, x = p.x - r.x - r.w * sin(fall * 0.06 + r.x * 1.7) * smoothstep(0.0, 30.0, fall);
    float below = max(r.y - p.y, 0.0), above = max(p.y - uRim + 1.0, 0.0), head = exp(-max(p.y - r.y, 0.0) * 0.13);
    float foot = smoothstep(9.0, 0.0, p.y); // on the table it spreads into the puddle
    float wide = r.z * (0.62 + 0.46 * head * (1.0 - foot) + 0.55 * smoothstep(14.0, 0.0, fall) + 1.3 * foot * foot), thick = off * mix(2.5, 2.1, head);
    d = smin(d, sqrt(x * x + thick * thick + below * below * 0.6 + above * above + back * back) - wide, 3.4);
  }
  vec3 q = (p - vec3(71.0, uRim - 0.8, 29.0)) / vec3(6.0 + 9.0 * uWet, 2.6, 6.0); // the lip over the lowest point of the collar
  return smin(d, (length(q) - 1.0) * 2.4, 6.0);
}
vec2 box(vec3 p) { return texture(uVol, ((p - uLo) / uStep + 0.5) / uN).xy; }
vec2 field(vec3 p) { vec2 f = box(p); float r = runs(p, f.x); if (r < 20.0) f.x = smin(f.x, r * 0.85, 1.6); return f; }

// the same, but round: eight looks at the grid give a curve without corners, so that the mirror images stay smooth
vec2 roundBox(vec3 p) {
  vec3 q = (p - uLo) / uStep + 0.5, i = floor(q - 0.5) + 0.5, f = q - i;
  vec3 f2 = f * f, f3 = f2 * f;
  vec3 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec3 g0 = w0 + w1, g1 = w2 + w3, a = (i - 1.0 + w1 / g0) / uN, b = (i + 1.0 + w3 / g1) / uN;
  vec2 c00 = mix(texture(uVol, vec3(b.x, a.y, a.z)).xy, texture(uVol, vec3(a.x, a.y, a.z)).xy, g0.x);
  vec2 c10 = mix(texture(uVol, vec3(b.x, b.y, a.z)).xy, texture(uVol, vec3(a.x, b.y, a.z)).xy, g0.x);
  vec2 c01 = mix(texture(uVol, vec3(b.x, a.y, b.z)).xy, texture(uVol, vec3(a.x, a.y, b.z)).xy, g0.x);
  vec2 c11 = mix(texture(uVol, vec3(b.x, b.y, b.z)).xy, texture(uVol, vec3(a.x, b.y, b.z)).xy, g0.x);
  return mix(mix(c11, c01, g0.y), mix(c10, c00, g0.y), g0.z);
}
vec2 roundField(vec3 p) { vec2 f = roundBox(p); float r = runs(p, f.x); if (r < 20.0) f.x = smin(f.x, r * 0.85, 1.6); return f; }
void normals(vec3 p, out vec3 na, out vec3 nc) {
  const vec2 e = vec2(0.6, -0.6);
  vec2 a = roundField(p + e.xyy), b = roundField(p + e.yyx), c = roundField(p + e.yxy), d = roundField(p + e.xxx);
  na = normalize(e.xyy * a.x + e.yyx * b.x + e.yxy * c.x + e.xxx * d.x);
  nc = normalize(e.xyy * a.y + e.yyx * b.y + e.yxy * c.y + e.xxx * d.y);
}

// how far the liquid stands above or below its rest at this place. Deep down it moves less and later than on top
float lift(vec3 p) {
  float h = clamp((p.y - uFloor) / max(uTop - uFloor, 1.0), 0.0, 1.0), mid = 4.0 * h * (1.0 - h);
  vec2 q = p.xz - vec2(mix(145.0, 84.0, h), 0.0);              // it swings around the middle of its own surface
  float w = uTilt.z * sin(q.x * 0.052 + uTilt.w) * cos(q.y * 0.045 + uTilt.w * 0.6) * h + uSway.z * sin(q.x * 0.034 - uSway.w) * mid;
  return dot(uTilt.xy, q) * h * h + dot(uSway.xy, q) * mid + w;
}
float top(vec3 p, float c) { return uTop + lift(vec3(p.x, uTop, p.z)) + uLip * exp(min(c, 0.0) / 1.7); }

// what dims the light between two points of the liquid: exact for flat layers, however thin they are
vec4 sum(float y, int row) {
  float x = clamp((y - uSumY.x) / uSumY.y, 0.0, 1.0) * 1023.0; int i = int(min(floor(x), 1022.0));
  return mix(texelFetch(uSum, ivec2(i, row), 0), texelFetch(uSum, ivec2(i + 1, row), 0), x - float(i));
}

float fresnel(float c, float n1, float n2, out float ct) {
  float s2 = n1 * n1 / (n2 * n2) * (1.0 - c * c);
  if (s2 >= 1.0) { ct = 0.0; return 1.0; }
  ct = sqrt(1.0 - s2);
  float a = (n1 * c - n2 * ct) / (n1 * c + n2 * ct), b = (n1 * ct - n2 * c) / (n1 * ct + n2 * c);
  return 0.5 * (a * a + b * b);
}
float index(int m) { return m == 0 ? 1.0 : m == 1 ? GLASS : LIQUID; }
vec3 size() { return (uN - 1.0) * uStep; }
bool enter(vec3 o, vec3 d, out float near) {
  vec3 lo = uLo + 1.5, hi = uLo + size() - 1.5; lo.y = 0.0; vec3 a = (lo - o) / d, b = (hi - o) / d, m = min(a, b), M = max(a, b);
  near = max(max(m.x, max(m.y, m.z)), 0.0);
  return min(M.x, min(M.y, M.z)) > near;
}
int medium(vec3 p, vec2 f) { return max(f.x, -f.y) < 0.0 ? 1 : (f.y < 0.0 && p.y < top(p, f.y) && f.x < 3.0 ? 2 : 0); }
float edge(vec3 p, vec2 f, int m) { // mm to the end of what the light is in
  float g = max(f.x, -f.y), l = max(f.y, (p.y - top(p, f.y)) * 0.9);
  return m == 1 ? -g : m == 2 ? -l : min(g, max(l, f.x - 3.0));
}
vec3 surface(vec3 p, vec2 f, int a, int b) {
  if (a != 1 && b != 1) {
    const float e = 0.4;
    float x = top(p + vec3(e, 0, 0), box(p + vec3(e, 0, 0)).y) - top(p - vec3(e, 0, 0), box(p - vec3(e, 0, 0)).y);
    float z = top(p + vec3(0, 0, e), box(p + vec3(0, 0, e)).y) - top(p - vec3(0, 0, e), box(p - vec3(0, 0, e)).y);
    return normalize(vec3(-x, 2.0 * e, -z));
  }
  vec3 na, nc; normals(p, na, nc);
  return abs(f.x) < abs(f.y) ? na : nc;
}
`;

// ---------- the light that falls through the shoe onto the table ----------
export const RAYS = COMMON + /* glsl */ `
uniform vec3 uLamp;                // towards the lamp
uniform vec4 uBeam;                // half width, half height, middle height of the beam
uniform float uThin;               // the light on the table is a little paler than the liquid itself, or it would be mud
uniform vec3 uGlassInk; uniform int uSteps;
layout(location = 0) out vec4 oAt; layout(location = 1) out vec4 oInk; layout(location = 2) out vec4 oFlat;
uniform vec4 uCast;                // straight light, most that a dye takes from it, how thick it sees the dye, how little the layers mix in it
in vec2 vUv;
void main() {
  vec3 l = normalize(uLamp), u = normalize(cross(vec3(0, 1, 0), l)), v = cross(l, u);
  vec3 start = vec3(0, uBeam.z, 0) + u * vUv.x * uBeam.x + v * vUv.y * uBeam.y + l * 400.0;
  vec3 straight = start - l * (start.y / l.y);
  oAt = vec4(straight.xz, 0.0, 1.0); oInk = vec4(1.0); oFlat = vec4(1.0);
  vec3 p = toShoe(start), d = dirShoe(-l); float t;
  if (!enter(p, d, t)) return;
  { // the plain shadow: a line straight through, like light through a colored window
    float in_ = -1.0, end = 0.0, glass = 0.0;
    for (int i = 0; i < 56; i++) {
      float s = t + float(i) * 6.5; vec3 q = p + d * s; if (q.y < 0.0) break;
      vec2 f = field(q); if (max(f.x, -f.y) < 0.0) glass += 6.5;
      if (f.y < 0.0 && q.y < top(q, f.y) && f.x < 1.0) { if (in_ < 0.0) in_ = s; end = s + 6.5; }
    }
    if (glass > 0.0 || in_ >= 0.0) {
      vec3 dim = uGlassInk * glass;
      if (in_ >= 0.0) {
        float len = end - in_, mid = (p + d * (in_ + end) * 0.5).y;
        for (int i = 0; i < 6; i++) { vec3 q = p + d * mix(in_, end, (float(i) + 0.5) / 6.0); float y = mix(q.y, mid, uCast.w) - lift(q); dim += uCast.z * (sum(y + 0.4, 0).rgb - sum(y - 0.4, 0).rgb) / 0.8 * len / 6.0; }
      }
      dim /= 1.0 + max(dim.r, max(dim.g, dim.b)) / uCast.y; // a dark dye still throws its color, not a grey shade
      oFlat = vec4(exp(-dim) * mix(0.8, 1.0, exp(-glass / 40.0)), 1.0);
    }
  }
  p += d * t;
  vec3 ink = vec3(1.0), from = p; int m = 0; bool hit = false; int turns = 0;
  for (int i = 0; i < uSteps; i++) {
    vec2 f = field(p); float s = edge(p, f, m);
    if (s < 0.09) {
      vec3 q = p + d * 0.3; vec2 g = field(q); int k = medium(q, g);
      if (k == m) { p = q; continue; }
      hit = true;
      if (m == 2) { float a = from.y - lift(from), b = p.y - lift(p), w = max(abs(a - b) * 0.5, 0.15), c = (a + b) * 0.5; ink *= exp(-uThin * (sum(c + w, 0).rgb - sum(c - w, 0).rgb) / (2.0 * w) * distance(from, p)); }
      if (m == 1) ink *= exp(-uGlassInk * distance(from, p));
      vec3 n = surface(p, f, m, k); if (dot(n, d) > 0.0) n = -n;
      float ct, c = -dot(d, n), n1 = index(m), n2 = index(k), F = fresnel(c, n1, n2, ct);
      if (F >= 1.0) { d = reflect(d, n); p += n * 0.15; }
      else { ink *= 1.0 - F; d = normalize(n1 / n2 * d + (n1 / n2 * c - ct) * n); p -= n * 0.15; m = k; }
      p += d * 0.1; from = p;
      if (++turns > 12) break;
      continue;
    }
    p += d * max(s * 0.93, 0.07);
    if (p.y < 0.0 && m == 0) break;
    vec3 a = p - uLo, b = uLo + size() - p;
    if (m == 0 && (min(a.x, min(a.y, a.z)) < 1.0 || min(b.x, min(b.y, b.z)) < 1.0)) break;
  }
  if (!hit) return;
  vec3 P = toWorld(p), D = dirWorld(d);
  if (m != 0 || D.y > -0.05) { oAt = vec4(straight.xz, 1.0, 0.0); oInk = vec4(0.0); return; } // this light goes elsewhere
  P += D * (P.y / -D.y);
  oAt = vec4(P.xz, 1.0, 1.0); oInk = vec4(ink, 1.0);
}`;

// the beam as a net of small triangles: where the net is pulled together on the table, the light is brighter
export const NET_V = /* glsl */ `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uAt, uInk, uFlat; uniform vec4 uCast; uniform ivec2 uNet; uniform vec4 uTable; uniform vec3 uLamp; uniform vec4 uBeam;
out vec3 vInk; flat out float vPower;
vec2 straight(ivec2 c) {
  vec2 uv = (vec2(c) + 0.5) / vec2(uNet) * 2.0 - 1.0;
  vec3 l = normalize(uLamp), u = normalize(cross(vec3(0, 1, 0), l)), v = cross(l, u), s = vec3(0, uBeam.z, 0) + u * uv.x * uBeam.x + v * uv.y * uBeam.y;
  s -= l * (s.y / l.y); return s.xz;
}
float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
void main() {
  int cell = gl_VertexID / 6, k = gl_VertexID % 6; ivec2 c = ivec2(cell % (uNet.x - 1), cell / (uNet.x - 1));
  ivec2 a = c, b = c + ivec2(1, 0), e = c + ivec2(0, 1);
  if (k > 2) { a = c + ivec2(1, 1); b = c + ivec2(0, 1); e = c + ivec2(1, 0); }
  vec4 A = texelFetch(uAt, a, 0), B = texelFetch(uAt, b, 0), E = texelFetch(uAt, e, 0);
  ivec2 me = k % 3 == 0 ? a : k % 3 == 1 ? b : e;
  bool any_ = A.z + B.z + E.z > 0.5;
  float was = abs(cross2(straight(b) - straight(a), straight(e) - straight(a)));
  vec2 at;
  if (gl_InstanceID == 0) { at = straight(me); vInk = texelFetch(uFlat, me, 0).rgb * uCast.x - 1.0; vPower = 1.0; }
  else { at = texelFetch(uAt, me, 0).xy; vInk = texelFetch(uInk, me, 0).rgb * mix(1.0, 0.6, texelFetch(uAt, me, 0).z); vPower = min(was / max(abs(cross2(B.xy - A.xy, E.xy - A.xy)), 1e-3), 14.0); }
  gl_Position = any_ ? vec4((at - uTable.xy) / uTable.zw * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const NET_F = `#version 300 es
precision highp float; in vec3 vInk; flat in float vPower; out vec4 o; void main() { o = vec4(vInk * vPower, 0.0); }`;

// ---------- the photograph ----------
export const PHOTO = COMMON + /* glsl */ `
uniform vec3 uEye, uRight, uUp, uAhead; uniform vec4 uLens; // half size of the picture at distance 1, and its middle
uniform vec2 uJitter, uPixels;
uniform sampler2D uLight; uniform vec4 uTable; uniform vec3 uLamp;
uniform vec3 uGlassInk; uniform vec4 uMilk; uniform vec2 uDeep; uniform float uTurned; uniform vec4 uMix; // key, sky, gloss of the table, seed
uniform int uSteps;
uniform sampler2D uType; uniform float uSheet; // the headline as it stands on the page, and how far behind the shoe it hangs
in vec2 vUv; out vec4 oColor;
bool touched = false;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// a lamp: a flat rectangle with a soft edge
float lamp(vec3 d, vec3 at, vec3 u, vec3 v, vec2 half_, float soft) {
  vec3 n = normalize(cross(u, v)); float k = dot(at, n) / dot(d, n); if (k <= 0.0) return 0.0;
  vec3 q = d * k - at; vec2 e = half_ - abs(vec2(dot(q, u), dot(q, v)));
  return smoothstep(-soft, soft, e.x) * smoothstep(-soft, soft, e.y);
}
vec3 studio(vec3 d) {
  float up = max(d.y, 0.0), back = -d.z / max(length(d.xz), 1e-3), side = d.x / max(length(d.xz), 1e-3);
  // a white wall behind the shoe, a dark room behind the camera, and black cards left and right that draw the edges
  vec3 wall = mix(vec3(0.97, 0.985, 1.0), vec3(0.50, 0.54, 0.58), smoothstep(0.05, 0.85, up));
  vec3 room = mix(vec3(0.23, 0.25, 0.27), vec3(0.42, 0.44, 0.46), smoothstep(0.0, 0.9, up));
  room = mix(room, vec3(0.86, 0.885, 0.90), uTurned);          // seen from its ends, the shoe needs a white screen behind the camera and the cards out of the way
  vec3 c = mix(room, wall, smoothstep(-0.25, 0.55, back));
  float card = smoothstep(0.52 + 0.3 * uTurned, 0.66 + 0.27 * uTurned, abs(side)) * (1.0 - smoothstep(0.93, 0.985, abs(side))) * smoothstep(0.75, 0.45, up);
  c = mix(c, vec3(0.03, 0.035, 0.045), card);
  c += vec3(1.0, 0.99, 0.97) * 3.2 * lamp(d, vec3(-80, 900, -120), vec3(1, 0, 0), vec3(0, 0, 1), vec2(430, 290), 14.0);
  c += vec3(0.97, 0.985, 1.0) * 4.6 * lamp(d, vec3(-900, 420, 330), vec3(0, 0, 1), vec3(0, 1, 0), vec2(120, 330), 10.0);
  c += vec3(0.97, 0.985, 1.0) * 2.4 * lamp(d, vec3(900, 380, 420), vec3(0, 0, 1), vec3(0, 1, 0), vec2(60, 300), 8.0);
  vec3 l = normalize(uLamp); c += vec3(1.0, 0.98, 0.94) * 26.0 * smoothstep(0.9965, 0.9985, dot(d, l));
  return c;
}
float pool(vec2 q) { // the puddle, seen from above, in the shoe's own mm
  float d = 1e3;
  for (int i = 0; i < 6; i++) if (uPool[i].z > 0.0) d = smin(d, length((q - uPool[i].xy) * vec2(1.0, uPool[i].w)) - uPool[i].z, 16.0);
  return d;
}
float poolHigh(float d) { float e = clamp(-d / 5.0, 0.0, 1.0); return uPoolHigh * sqrt(1.0 - (1.0 - e) * (1.0 - e)); }
vec3 lightOn(vec2 q, vec2 s) { // light on the table: the lamp, through the shoe or past it, and the soft light of the room
  vec2 uv = (q - uTable.xy) / uTable.zw;
  vec3 key = vec3(1.0);
  if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) key = max(vec3(1.0) + texture(uLight, uv).rgb, 0.0);
  vec2 k = (s - uSkyBox.xy) / uSkyBox.zw; float sky = 1.0;
  if (k.x > 0.0 && k.x < 1.0 && k.y > 0.0 && k.y < 1.0) sky = texture(uSky, k).r;
  sky = mix(0.28, 1.0, pow(sky, 0.8));
  return uMix.x * vec3(1.0, 0.985, 0.955) * key + uMix.y * vec3(0.95, 0.98, 1.02) * sky;
}
bool water(vec3 q, vec3 d, out vec3 n, out float F) { // is there a puddle, which way does its skin look, how much does it mirror
  vec2 s = toShoe(q).xz; const float e = 0.6; float ct; if (pool(s) >= 0.0) return false;
  vec2 g = vec2(poolHigh(pool(s + vec2(e, 0))) - poolHigh(pool(s - vec2(e, 0))), poolHigh(pool(s + vec2(0, e))) - poolHigh(pool(s - vec2(0, e)))) / (2.0 * e);
  n = dirWorld(normalize(vec3(-g.x, 1.0, -g.y))); if (dot(n, d) > 0.0) n = vec3(0, 1, 0);
  F = fresnel(clamp(-dot(d, n), 0.0, 1.0), 1.0, 1.34, ct); return true;
}
vec3 table(vec3 q, vec3 d) {
  vec2 s = toShoe(q).xz; float far = length(q.xz - vec2(0.0, 120.0));
  vec3 paper = vec3(0.895, 0.908, 0.918);
  float fall = mix(1.0, 0.93, smoothstep(300.0, 1800.0, far));
  float w = pool(s);
  if (w < 0.0 && uPoolHigh > 0.0) {
    const float e = 0.6; float h = poolHigh(w);
    vec2 g = vec2(poolHigh(pool(s + vec2(e, 0))) - poolHigh(pool(s - vec2(e, 0))), poolHigh(pool(s + vec2(0, e))) - poolHigh(pool(s - vec2(0, e)))) / (2.0 * e);
    vec3 n = dirWorld(normalize(vec3(-g.x, 1.0, -g.y))); if (dot(n, d) > 0.0) n = vec3(0, 1, 0);
    vec3 r = refract(d, n, 1.0 / 1.34); vec2 o = r.xz / max(-r.y, 0.2) * h;
    float ct, F = fresnel(clamp(-dot(d, n), 0.0, 1.0), 1.0, 1.34, ct);
    // the rim bends the lamp's light inwards: a bright line on the far side of the lamp, a dark one towards it
    vec2 l = -normalize(dirShoe(normalize(uLamp)).xz); float focus = clamp(1.0 + 0.55 * dot(g, l) * -1.0, 0.45, 2.2);
    vec3 c = paper * fall * lightOn(q.xz + o, toShoe(vec3(q.x + o.x, 0.0, q.z + o.y)).xz) * focus * exp(-uPoolInk * h * (1.0 / max(-r.y, 0.2) + 1.4)) * 0.97;
    vec3 R = reflect(d, n); R.y = abs(R.y);
    return c * (1.0 - F) + F * studio(R);
  }
  float rim = 1.0 - 0.34 * exp(-max(w, 0.0) / 1.6) * step(0.001, uPoolHigh); // a thin shade around the water
  return paper * fall * lightOn(q.xz, s) * rim;
}
float letters(vec3 P, vec3 D) {
  if (!touched || D.z > -0.02 || P.z < uSheet) return 0.0;     // what the camera sees without glass is printed later, sharp
  vec3 q = P + D * ((uSheet - P.z) / D.z); if (q.y < 0.0) return 0.0;
  vec3 v = q - uEye; vec2 s = (vec2(dot(v, uRight), dot(v, uUp)) / dot(v, uAhead) - uLens.zw) / uLens.xy * 0.5 + 0.5;
  return min(s.x, s.y) < 0.0 || max(s.x, s.y) > 1.0 ? 0.0 : textureLod(uType, s, 1.0).r;
}
vec3 world(vec3 p, vec3 d) {
  vec3 P = toWorld(p), D = dirWorld(d), c;
  if (D.y < -0.004) {
    float t = P.y / -D.y; vec3 q = P + D * t; // light that passes the shoe has come all the way from the eye, also if it crossed the box around it
    c = mix(table(vec3(q.x, 0.0, q.z), D), vec3(0.80, 0.82, 0.84), smoothstep(1500.0, 7000.0, touched ? t : distance(q, uEye)));
    if (touched && D.z > 0.0) c = mix(c, studio(normalize(vec3(D.x, 0.004, D.z))), smoothstep(60.0, 900.0, t) * smoothstep(0.0, 0.5, D.z));
  }
  else c = touched ? studio(D) : vec3(0.80, 0.82, 0.84);       // no horizon: the paper runs up behind the shoe
  return mix(c, vec3(0.012, 0.014, 0.017), letters(P, D));
}
// the way through one stretch of liquid: dimmed by the dye, and a little lit up by what floats in it
// The longer the way, the less each mm counts: the layer that the light comes through first keeps its color, and the ones behind it don't turn it to mud
float drunk = 0.0;
void drink(vec3 a, vec3 b, inout vec3 through, inout vec3 seen) {
  const int K = 7; float len = distance(a, b) / float(K); vec3 step_ = (b - a) / float(K), p = a;
  float y0 = a.y - lift(a);
  for (int i = 0; i < K; i++) {
    vec3 q = p + step_; float y1 = q.y - lift(q), w = max(abs(y1 - y0) * 0.5, 0.1), c = (y0 + y1) * 0.5;
    vec3 dim = (sum(c + w, 0).rgb - sum(c - w, 0).rgb) / (2.0 * w) * len;
    vec4 glow = (sum(c + w, 1) - sum(c - w, 1)) / (2.0 * w) * len;
    float less = 1.0 + drunk / uDeep.y; less = uDeep.x / (less * less); drunk += len; dim *= less; glow *= less;
    float deep = max(-box((p + q) * 0.5).y, 0.0);
    vec3 lit = glow.rgb * (uMilk.x + uMilk.y * exp(-deep / uMilk.z));
    vec3 all_ = dim + glow.a, t = exp(-all_);
    seen += through * lit * (1.0 - t) / max(all_, vec3(1e-4));
    through *= t; p = q; y0 = y1;
  }
}
vec3 follow(vec3 p, vec3 d, vec3 through) {
  vec3 seen = vec3(0.0), from = p; int m = 0, turns = 0; bool out_ = false;
  for (int i = 0; i < uSteps; i++) {
    vec2 f = field(p); float s = edge(p, f, m);
    if (s < 0.07) {
      vec3 q = p + d * 0.28; int k = medium(q, field(q));
      if (k == m) { p = q; continue; }
      touched = true;
      if (m == 2) drink(from, p, through, seen);
      if (m == 1) through *= exp(-uGlassInk * distance(from, p));
      vec3 n = surface(p, f, m, k); if (dot(n, d) > 0.0) n = -n;
      float ct, c = -dot(d, n), n1 = index(m), n2 = index(k), F = fresnel(c, n1, n2, ct);
      vec3 r = reflect(d, n);
      if (F >= 1.0) { d = r; p += n * 0.14; }
      else {
        if (F > 0.004) seen += through * F * world(p, r) * (turns == 0 ? 1.0 : 0.75);
        through *= 1.0 - F; d = normalize(n1 / n2 * d + (n1 / n2 * c - ct) * n); p -= n * 0.14; m = k;
      }
      p += d * 0.1; from = p;
      if (++turns > 16 || max(through.r, max(through.g, through.b)) < 0.012) break;
      continue;
    }
    p += d * max(s * 0.94, 0.06);
    if (m == 0) {
      vec3 a = p - uLo, b = uLo + size() - p;
      if (p.y < 0.0 || min(a.x, min(a.y, a.z)) < 1.0 || min(b.x, min(b.y, b.z)) < 1.0) { out_ = true; break; }
    }
  }
  if (m == 2) drink(from, p, through, seen);
  return seen + through * (out_ ? world(p, d) : world(p, d) * 0.8);
}
void main() {
  vec2 uv = (gl_FragCoord.xy + uJitter) / uPixels * 2.0 - 1.0;
  vec3 d = normalize(uAhead + uRight * (uv.x * uLens.x + uLens.z) + uUp * (uv.y * uLens.y + uLens.w));
  vec3 p = toShoe(uEye), e = dirShoe(d); float t;
  vec3 c = enter(p, e, t) ? follow(p + e * t, e, vec3(1.0)) : world(p, e); bool open_ = !touched;
  if (open_ && uPoolHigh > 0.0 && d.y < -0.004) {
    vec3 q = uEye + d * (uEye.y / -d.y), n; float F; q.y = 0.0;
    if (water(q, d, n, F)) {
      vec3 R = reflect(d, n); R.y = abs(R.y); vec3 a = toShoe(q + vec3(0, uPoolHigh, 0)), r = dirShoe(R);
      if (enter(a, r, t)) { vec3 m = follow(a + r * t, r, vec3(1.0)); if (touched) c += F * (m - studio(R)); }
    }
  }
  oColor = vec4(min(c, vec3(9.0)), open_ ? 1.0 : 0.0); // the last number: nothing stands in front of the wall here
}`;

export const FULL_V = `#version 300 es
out vec2 vUv; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); vUv = p; gl_Position = vec4(p, 0.0, 1.0); }`;
export const COPY = `#version 300 es
precision highp float; uniform sampler2D uShot; in vec2 vUv; out vec4 o; void main() { o = texture(uShot, vUv * 0.5 + 0.5); }`;
export const PRINT = /* glsl */ `#version 300 es
precision highp float; uniform sampler2D uShot, uType; uniform float uGain; in vec2 vUv; out vec4 o;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec4 shot = texture(uShot, vUv * 0.5 + 0.5); vec3 c = shot.rgb * uGain;
  // bright parts roll off softly and keep their color for a while
  float p = max(c.r, max(c.g, c.b)); const float a = 0.80;
  if (p > a) { float n = 1.0 - (1.0 - a) * (1.0 - a) / (p + 1.0 - 2.0 * a); c *= n / p; c = mix(c, vec3(n), 1.0 - 1.0 / (0.22 * (p - n) + 1.0)); }
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c = mix(c, vec3(0.063, 0.078, 0.090), texelFetch(uType, ivec2(gl_FragCoord.xy), 0).r * shot.a); // the headline, as sharp as the screen allows
  o = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

'use client';
import { useEffect, useRef, useState } from 'react';
import { still } from '@/components/effects';
import { hexRGB, makeProgram, runLoop, uniformsOf, whenLinked } from './gl';
import SplashSVG from './SplashSVG';
import { useScene } from './useScene';

// Splash wallpaper. Each splat draws its color and coverage offscreen; blurred
// copies of the coverage build a rounded wet surface, which the last pass lights.

const ARRIVE = .22;        // seconds a thrown blob is in the air
const MAX_SPOKES = 40, MAX_SATS = 24, MAX_SPAT = 16, MAX_DRIPS = 3;
const SLOTS = 14, CLICK_SLOTS = 6;
const PALETTE = ['#0A84FF', '#FF375F', '#FFD60A', '#30D158', '#BF5AF2', '#64D2FF', '#FF9F0A'].map(hexRGB);
enum Kind { HeadOn, Angled, Flick }

const QUAD_VS = `#version 300 es
in vec2 aPos;
uniform vec4 uBounds;
uniform vec2 uRes;
void main() {
  vec2 px = mix(uBounds.xy, uBounds.zw, aPos);
  gl_Position = vec4(px.x / uRes.x * 2. - 1., 1. - px.y / uRes.y * 2., 0., 1.);
}`;

// Local splat space: units of the splat's size, +x the way the paint was
// travelling. Drips work in screen space, since they run down the page.
const SPLAT_FS = `#version 300 es
precision highp float;
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oGeo;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uScale, uRot, uAge, uFade;
uniform int uKind;
uniform vec3 uColor;
uniform float uSpokes[${MAX_SPOKES}];
uniform int uN;
uniform vec4 uSats[${MAX_SATS}];
uniform int uNS;
uniform vec4 uSpat[${MAX_SPAT}];
uniform int uNP;
uniform vec4 uDrips[${MAX_DRIPS}];
uniform vec2 uDripT[${MAX_DRIPS}];
uniform int uND;

float smin(float a, float b, float k) {
  float h = clamp(.5 + .5 * (b - a) / k, 0., 1.);
  return mix(b, a, h) - k * h * (1. - h);
}
float capsule(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
  return length(pa - ba * h) - mix(ra, rb, h);
}
float spoke(int i) { return uSpokes[i % uN]; }
// Catmull-Rom through the spoke radii: long spokes between short
// neighbors come out as rounded fingers
float radiusAt(float ang, float grow) {
  float f = (ang / 6.2831853 + 1.) * float(uN);
  int i = int(floor(f));
  float t = fract(f);
  float p0 = spoke(i + uN - 1), p1 = spoke(i), p2 = spoke(i + 1), p3 = spoke(i + 2);
  p0 = mix(min(p0, 1.05), p0, grow); p1 = mix(min(p1, 1.05), p1, grow);
  p2 = mix(min(p2, 1.05), p2, grow); p3 = mix(min(p3, 1.05), p3, grow);
  return .5 * (2. * p1 + (p2 - p0) * t + (2. * p0 - 5. * p1 + 4. * p2 - p3) * t * t + (3. * p1 - p0 - 3. * p2 + p3) * t * t * t);
}

void main() {
  vec2 fp = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 sp = (fp - uCenter) / uScale;                     // screen-aligned units, y down
  float cr = cos(uRot), sr = sin(uRot);
  vec2 q = mat2(cr, -sr, sr, cr) * sp;                   // local: +x = direction of travel
  float d = 1e5;
  float soft = 1.;

  if (uAge < 0.) {
    // In the air: straight at the page it recedes (and comes into focus);
    // at an angle it flies in from behind, stretched by its speed
    float a = 1. + uAge / ${ARRIVE};
    if (uKind == 0) {
      d = length(q) - .5 * mix(2.4, 1., a * a);
      soft = mix(5., 1., a);
    } else if (uKind == 1) {
      vec2 c = vec2(-4.2 * (1. - a), 0.);
      d = (length((q - c) / vec2(1.7, 1.)) - .48) * .9;
    }
  } else {
    float tau = uAge;
    if (uN > 0) {
      float spread = .35 + .65 * (1. - exp(-tau * 11.) * cos(tau * 13.));
      float grow = smoothstep(.02, .26, tau);
      d = (length(q) - radiusAt(atan(q.y, q.x), grow) * spread) * .82;
      // fingers: a thread of paint with a bead at its tip, webbed into the
      // body; loose droplets merge where they touch
      float sa = smoothstep(.04, .12, tau);
      for (int k = 0; k < ${MAX_SATS}; k++) {
        if (k >= uNS) break;
        vec4 s = uSats[k];
        vec2 c = s.xy * mix(.66, 1., smoothstep(.03, .3, tau)) * spread;
        float e = length(q - c) - s.z * sa;
        if (s.w > 0.) e = smin(e, capsule(q, normalize(s.xy) * .72, c, s.w * 2.1, s.w * .8) , .07);
        d = smin(d, e, s.w > 0. ? .16 : .1);
      }
    }
    // spatter: flies out, the furthest landing last, and lands as a
    // teardrop whose tail points the way it was going
    for (int k = 0; k < ${MAX_SPAT}; k++) {
      if (k >= uNP) break;
      vec4 s = uSpat[k];
      float dist = length(s.xy);
      float land = uKind == 2 ? .012 + dist * .028 : .02 + dist * .032;
      float u = clamp((tau - land + .07) / .07, 0., 1.);
      if (u <= 0.) continue;
      vec2 dir = s.xy / max(dist, .001);
      vec2 c = uKind == 2 ? s.xy : s.xy * mix(.45, 1., u);
      float r = s.z * mix(.55, 1., u);
      float tail = u >= 1. ? s.z * (s.w - 1.) * 1.6 : s.z * (s.w - 1.) * 2.4 * u;
      d = min(d, capsule(q, c, c + dir * tail, r, r * .38));
    }
    // paint running down the page from the lower rim
    for (int k = 0; k < ${MAX_DRIPS}; k++) {
      if (k >= uND) break;
      vec4 dr = uDrips[k];
      float start = uDripT[k].x;
      if (tau < start) continue;
      float L = dr.z * (1. - exp(-(tau - start) / uDripT[k].y));
      vec2 a = dr.xy;
      vec2 b = a + vec2(sin(float(k) * 2.3 + dr.x * 4.) * .06 * L, L);
      float dd = capsule(sp, a, b, dr.w, dr.w * .7);
      dd = min(dd, length(sp - b - vec2(0., dr.w * .3)) - dr.w * 1.35);
      d = smin(d, dd, .14);
    }
  }
  float cov = clamp(.5 - d * uScale / soft, 0., 1.);
  if (cov <= 0.) discard;
  float wet = 1. - .4 * smoothstep(1., 9., uAge);
  // a blob still in the air is fading into view
  float air = uAge < 0. ? smoothstep(-${ARRIVE}, -${ARRIVE} * .6, uAge) : 1.;
  float shown = uFade * air;
  oColor = vec4(uColor * cov, cov) * shown;
  oGeo = vec4(wet, shown, 0., 1.) * cov;
}`;

const UV_VS = `#version 300 es
in vec2 aPos;
out vec2 uv;
void main() { uv = aPos; gl_Position = vec4(aPos * 2. - 1., 0., 1.); }`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uStep;
void main() {
  o = texture(uSrc, uv) * .1964;
  o += (texture(uSrc, uv + uStep * 1.411) + texture(uSrc, uv - uStep * 1.411)) * .2969;
  o += (texture(uSrc, uv + uStep * 3.294) + texture(uSrc, uv - uStep * 3.294)) * .0945;
  o += (texture(uSrc, uv + uStep * 5.176) + texture(uSrc, uv - uStep * 5.176)) * .0104;
}`;

// Thickness in CSS pixels, from three widths of blurred coverage. Bicubic, so
// the small blur textures leave no facets in the reflections.
const HEIGHT_FS = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 o;
uniform sampler2D uSmall, uMid, uLarge, uGeo;
float cubic(sampler2D t, vec2 u) {
  vec2 z = vec2(textureSize(t, 0));
  u = u * z - .5;
  vec2 f = fract(u);
  u -= f;
  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6.;
  vec2 w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3;
  vec2 h0 = (u - .5 + w1 / g0) / z, h1 = (u + 1.5 + w3 / g1) / z;
  return (texture(t, h0).a * g0.x + texture(t, vec2(h1.x, h0.y)).a * g1.x) * g0.y
       + (texture(t, vec2(h0.x, h1.y)).a * g0.x + texture(t, h1).a * g1.x) * g1.y;
}
float dome(float b) { b = clamp((b - .4) * 1.68, 0., 1.); return sqrt(b * (2. - b)); }
void main() {
  vec4 geo = texture(uGeo, uv);
  geo.rg = geo.a > .01 ? geo.rg / geo.a : vec2(.6, 1.);
  // A splat fading out keeps its shape: undo the fade, then apply it to the lot
  float shown = max(geo.g, .02);
  float s = cubic(uSmall, uv) / shown, m = cubic(uMid, uv) / shown, l = cubic(uLarge, uv) / shown;
  float cov = clamp((s - .42) / max(fwidth(s), .02) + .5, 0., 1.);
  o = vec4(dome(s) * 1.7 + dome(m) * 3.3 + dome(l) * 5., cov * min(geo.g, 1.), geo.r, 1.);
}`;

const LIGHT_FS = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 outColor;
uniform sampler2D uPaint, uSmall, uMid, uLarge, uHeight;
uniform vec2 uRes;
uniform vec3 uPaper;
uniform float uDark, uPx;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
float box(vec2 p, vec2 c, vec2 r, float s) {
  vec2 d = abs(p - c) - r;
  return (1. - smoothstep(-s, s, d.x)) * (1. - smoothstep(-s, s, d.y));
}
void main() {
  vec2 tx = uPx / uRes;                                  // one CSS pixel
  vec4 H = texture(uHeight, uv);
  float hx = texture(uHeight, uv - vec2(tx.x, 0.)).r - texture(uHeight, uv + vec2(tx.x, 0.)).r;
  float hy = texture(uHeight, uv - vec2(0., tx.y)).r - texture(uHeight, uv + vec2(0., tx.y)).r;
  vec3 n = normalize(vec3(hx, hy, 2.));

  // Paper with a little tooth
  vec2 p = gl_FragCoord.xy / uPx;
  float grain = n2(p * .45) * .45 + n2(p * 1.3) * .35 + n2(p * .06) * .2;
  vec3 paper = uPaper * (.968 + .05 * grain);
  // The paint sits on the page: a tight contact shadow, a soft longer one, and
  // a little of its own color bounced back
  float s1 = texture(uSmall, uv + vec2(-.8, 1.2) * tx).a;
  float s2 = texture(uMid, uv + vec2(-2.4, 3.6) * tx).a;
  float s3 = texture(uLarge, uv + vec2(-5., 7.5) * tx).a;
  paper *= 1. - (.24 * s1 + .17 * s2 + .13 * s3) * mix(1., 1.5, uDark);
  vec4 near = texture(uSmall, uv), c = texture(uPaint, uv), wide = texture(uMid, uv);
  paper = mix(paper, paper * (.55 + .75 * wide.rgb / max(wide.a, .05)), .2 * s2 * (1. - uDark * .5));

  vec3 paint = near.rgb / max(near.a, .002);
  if (c.a > .35) paint = c.rgb / c.a;
  float wet = H.b;
  vec3 L = normalize(vec3(-.5, .62, .62));
  float diff = clamp(dot(n, L) * .62 + .42, 0., 1.4);
  vec3 lit = mix(paint * paint * (.55 + .3 * paint), paint * 1.08, smoothstep(.12, .8, diff));
  lit += paint * .16 * clamp(-n.x * .4 - n.y * .8, 0., 1.);
  // What the wet surface mirrors: a window up and to the left, a strip light on
  // the right, the pale room overhead
  vec3 r = reflect(vec3(0., 0., -1.), n);
  vec2 m = r.xy / (1.2 + r.z);
  float fresnel = .1 + .9 * pow(1. - n.z, 3.);
  float win = box(m, vec2(-.36, .44), vec2(.17, .13), .03);
  float strip = box(m, vec2(.62, -.08), vec2(.035, .3), .06);
  lit += vec3(1., .99, .97) * win * (.3 + .6 * wet);
  lit += vec3(.85, .92, 1.) * strip * .34 * wet;
  lit += smoothstep(-.1, .9, m.y) * .2 * fresnel * wet;
  lit += pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 160.) * .5 * wet;

  vec3 col = mix(paper, lit, H.g);
  col += (h21(gl_FragCoord.xy) - .5) / 255.;
  outColor = vec4(col, 1.);
}`;

type Splat = {
  x: number; y: number; scale: number; rot: number; color: number[]; kind: Kind;
  spokes: Float32Array; n: number;
  sats: Float32Array; ns: number;
  spat: Float32Array; np: number;
  drips: Float32Array; dripT: Float32Array; nd: number;
  born: number; life: number; ext: number;
};

function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Same Catmull-Rom as the shader, fully grown, to find the rim
function rimAt(spokes: Float32Array, n: number, ang: number) {
  const f = (ang / (Math.PI * 2) + 2) * n;
  const i = Math.floor(f), t = f - i;
  const s = (k: number) => spokes[((k % n) + n) % n];
  const p0 = s(i - 1), p1 = s(i), p2 = s(i + 1), p3 = s(i + 2);
  return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
}

function makeSplat(rnd: () => number, x: number, y: number, born: number, force?: Kind): Splat {
  const roll = rnd();
  const kind = force ?? (roll < .42 ? Kind.HeadOn : roll < .82 ? Kind.Angled : Kind.Flick);
  const rot = rnd() * Math.PI * 2;
  const spokes = new Float32Array(MAX_SPOKES);
  const sats: number[] = [], spat: number[] = [];
  let n = 0, ext = 1.4;

  if (kind === Kind.Flick) {
    // a flick of the brush: separate droplets strung along a slight curve,
    // big to small, with a little space between each
    const count = 7 + Math.floor(rnd() * 6), bend = (rnd() - .5) * .5;
    let dist = .3;
    for (let i = 0; i < count && spat.length < MAX_SPAT * 4; i++) {
      const t = i / (count - 1);
      const r = (.4 - .3 * t) * (.75 + rnd() * .5), w = 1.2 + t * 1.6 + rnd() * .4;
      const a = bend * t * t + (rnd() - .5) * .12;
      spat.push(Math.cos(a) * dist, Math.sin(a) * dist, r, w);
      ext = Math.max(ext, dist + r * w * 2 + .5);
      dist += r * (1 + w * 1.6) + .25 + rnd() * .6;
      // the odd fleck knocked off to the side
      if (rnd() < .3 && spat.length < MAX_SPAT * 4) {
        const side = (rnd() < .5 ? -1 : 1) * (.35 + rnd() * .4);
        spat.push(Math.cos(a) * dist - Math.sin(a) * side, Math.sin(a) * dist + Math.cos(a) * side, .04 + rnd() * .05, 1.3);
      }
    }
  } else {
    // a splat: round body with a crinkled rim; thrown at an angle it bulges
    // and fingers out the way it was going
    const strength = kind === Kind.Angled ? .55 + rnd() * .45 : rnd() * .2;
    const oval = rnd() * .14, tilt = rnd() * Math.PI;
    n = 30 + Math.floor(rnd() * 9);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2, front = Math.max(0, Math.cos(ang)), back = Math.max(0, -Math.cos(ang));
      let r = (.88 + rnd() * .18) * (1 + oval * Math.cos(2 * (ang - tilt))) * (1 + .5 * strength * front * front - .15 * strength * back);
      if (rnd() < .3) r += .06 + rnd() * .14;
      if (rnd() < .1 + .42 * strength * front * front) {
        const reach = (1.3 + rnd() * .75) * (1 + .55 * strength * front);
        if (sats.length < MAX_SATS * 4) {
          const bead = .09 + rnd() * .05;
          sats.push(Math.cos(ang) * (reach - .04), Math.sin(ang) * (reach - .04), bead * 1.25, bead * .75);
        }
        r = Math.max(r, 1.02);
        const drops = Math.floor(rnd() * 3);
        for (let k = 0; k < drops && sats.length < MAX_SATS * 4; k++) {
          const dist = reach * (1.16 + rnd() * .4 + k * .26), j = (rnd() - .5) * .16;
          sats.push(Math.cos(ang + j) * dist, Math.sin(ang + j) * dist, Math.max(.05, .13 - k * .04 - rnd() * .04), 0);
          ext = Math.max(ext, dist + .2);
        }
        ext = Math.max(ext, reach + .3);
      }
      spokes[i] = r;
      ext = Math.max(ext, r + .2);
    }
    // a fine spray around the rim
    const spray = 4 + Math.floor(rnd() * 6);
    for (let k = 0; k < spray && sats.length < MAX_SATS * 4; k++) {
      const a = kind === Kind.Angled ? (rnd() - .5) * 2.4 : rnd() * Math.PI * 2, dist = 1.25 + rnd() * .8;
      sats.push(Math.cos(a) * dist, Math.sin(a) * dist, .04 + rnd() * .045, 0);
      ext = Math.max(ext, dist + .15);
    }
    // spatter thrown further: all around when it hit head-on, fanned out
    // ahead (and longer) when it came in at an angle
    const count = kind === Kind.Angled ? 7 + Math.floor(rnd() * 8) : 3 + Math.floor(rnd() * 5);
    for (let k = 0; k < count; k++) {
      const a = kind === Kind.Angled ? (rnd() - .5) * 1.5 : rnd() * Math.PI * 2;
      const dist = 1.7 + rnd() * (kind === Kind.Angled ? 4.4 : 2.6);
      const r = Math.max(.035, .2 - dist * .028) * (.55 + rnd() * .8);
      spat.push(Math.cos(a) * dist, Math.sin(a) * dist, r, kind === Kind.Angled ? 1.4 + dist * .5 : 1 + rnd() * .5);
      ext = Math.max(ext, dist + r * 6);
    }
  }

  // Runs start on the lower rim wherever the paint is, each on its own
  // schedule: some never run, some run twice, a few reach a long way.
  // A flick's droplets are too small to run.
  const drips = new Float32Array(MAX_DRIPS * 4), dripT = new Float32Array(MAX_DRIPS * 2);
  const want = kind === Kind.Flick ? 0 : [0, 1, 1, 1, 2, 2, 3][Math.floor(rnd() * 7)];
  let nd = 0;
  for (let k = 0; k < want; k++) {
    const down = Math.PI / 2 + (rnd() - .5) * 1.5;                       // screen angle, around straight down
    const R = rimAt(spokes, n, down - rot);
    const sx = Math.cos(down) * R * .8, sy = Math.sin(down) * R * .8;
    const w = .07 + rnd() * .07;
    const len = rnd() < .25 ? .6 + rnd() * .8 : 1.6 + rnd() * 3.6;
    drips.set([sx, sy, len, w], nd * 4);
    dripT.set([.3 + rnd() * 2.6, .9 + rnd() * 2.6], nd * 2);
    ext = Math.max(ext, Math.hypot(sx, sy + len) + w * 3);
    nd++;
  }

  // mostly middling, now and then a big one; colors vary a touch
  const base = PALETTE[Math.floor(rnd() * PALETTE.length)];
  const lift = (rnd() - .4) * .16;
  const color = base.map(c => Math.min(1, Math.max(0, c + lift * (lift > 0 ? 1 - c : c))));
  const size = 11 + Math.pow(rnd(), 1.6) * 24;
  const scale = kind === Kind.Flick ? size * .8 : size;
  // Specks under about a pixel would leave a shadow and no paint
  const least = 1.25 / scale;
  for (let i = 2; i < sats.length; i += 4) sats[i] = Math.max(sats[i], least);
  for (let i = 2; i < spat.length; i += 4) spat[i] = Math.max(spat[i], least);
  return {
    x, y, scale, rot, color, kind,
    spokes, n,
    sats: new Float32Array([...sats, ...new Array(MAX_SATS * 4 - sats.length).fill(0)]), ns: sats.length / 4,
    spat: new Float32Array([...spat, ...new Array(MAX_SPAT * 4 - spat.length).fill(0)]), np: spat.length / 4,
    drips, dripT, nd,
    born, life: 15 + rnd() * 9, ext: Math.max(ext, kind === Kind.Angled ? 4.8 : 1.4),
  };
}

export default function SplashPaint({ dark }: { dark: boolean }) {
  const [failed, setFailed] = useState(false);
  const night = useRef(dark);
  night.current = dark;

  const { layer, scene } = useScene(async (g, canvas) => {
    // The thickness needs more than 8 bits, or its reflections band
    if (!g.getExtension('EXT_color_buffer_float') && !g.getExtension('EXT_color_buffer_half_float')) return null;
    const splatProg = makeProgram(g, QUAD_VS, SPLAT_FS);
    const blurProg = makeProgram(g, UV_VS, BLUR_FS);
    const heightProg = makeProgram(g, UV_VS, HEIGHT_FS);
    const lightProg = makeProgram(g, UV_VS, LIGHT_FS);
    const progs = [splatProg, blurProg, heightProg, lightProg];
    const linked = await Promise.all(progs.map(p => whenLinked(g, p)));
    if (!linked.every(Boolean)) return null;

    return () => {
      const held = still();
      const vao = g.createVertexArray();
      g.bindVertexArray(vao);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), g.STATIC_DRAW);
      for (const prog of progs) {
        const at = g.getAttribLocation(prog, 'aPos');
        g.enableVertexAttribArray(at);
        g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
      }
      const us = uniformsOf(g, splatProg), ub = uniformsOf(g, blurProg);
      const uh = uniformsOf(g, heightProg), ul = uniformsOf(g, lightProg);

      // Offscreen targets, rebuilt on resize
      type Target = { fb: WebGLFramebuffer; tex: WebGLTexture[]; w: number; h: number };
      const target = (w: number, h: number, count = 1): Target => {
        const fb = g.createFramebuffer()!;
        g.bindFramebuffer(g.FRAMEBUFFER, fb);
        const tex = Array.from({ length: count }, (_, i) => {
          const t = g.createTexture()!;
          g.bindTexture(g.TEXTURE_2D, t);
          g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, w, h, 0, g.RGBA, g.HALF_FLOAT, null);
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
          g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t, 0);
          return t;
        });
        g.drawBuffers(tex.map((_, i) => g.COLOR_ATTACHMENT0 + i));
        return { fb, tex, w, h };
      };
      let W = 0, H = 0, dpr = 1;
      let to: Record<'paint' | 'small' | 'mid' | 'large' | 'temp1' | 'temp2' | 'temp3' | 'height', Target> | null = null;
      const size = () => {
        const cw = canvas.clientWidth, ch = canvas.clientHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (cw * ch * dpr * dpr > 3.6e6) dpr = Math.sqrt(3.6e6 / (cw * ch));
        const w = Math.max(1, Math.round(cw * dpr)), h = Math.max(1, Math.round(ch * dpr));
        if (w === W && h === H) return;
        W = canvas.width = w; H = canvas.height = h;
        if (to) for (const t of Object.values(to)) { t.tex.forEach(x => g.deleteTexture(x)); g.deleteFramebuffer(t.fb); }
        // The wider the blur, the coarser its texture, in CSS pixels per texel
        const at = (css: number) => {
          const k = Math.max(1, css * dpr);
          return [Math.max(1, Math.ceil(W / k)), Math.max(1, Math.ceil(H / k))] as const;
        };
        to = {
          paint: target(W, H, 2), height: target(W, H),
          temp1: target(...at(.5)), small: target(...at(.5)),
          temp2: target(...at(1.2)), mid: target(...at(1.2)),
          temp3: target(...at(3)), large: target(...at(3)),
        };
        g.bindFramebuffer(g.FRAMEBUFFER, null);
      };
      const bind = (u: (n: string) => WebGLUniformLocation, tex: Record<string, WebGLTexture>) => {
        Object.entries(tex).forEach(([name, t], i) => {
          g.activeTexture(g.TEXTURE0 + i);
          g.bindTexture(g.TEXTURE_2D, t);
          g.uniform1i(u(name), i);
        });
      };
      // sigma in CSS pixels (the kernel's own is 1.95 steps)
      const blur = (src: Target, temp: Target, out: Target, sigma: number) => {
        const step = sigma * dpr / 1.95;
        g.useProgram(blurProg);
        for (const [from, dst, x, y] of [[src, temp, step / W, 0], [temp, out, 0, step / H]] as const) {
          g.bindFramebuffer(g.FRAMEBUFFER, dst.fb);
          g.viewport(0, 0, dst.w, dst.h);
          bind(ub, { uSrc: from.tex[0] });
          g.uniform2f(ub('uStep'), x, y);
          g.drawArrays(g.TRIANGLES, 0, 6);
        }
      };

      // Splats: a painting already under way, then one throw at a time
      const rnd = rng((Date.now() / 1000) | 0);
      const now = () => performance.now() / 1000;
      const place = (live: Splat[]) => {
        const vw = canvas.clientWidth, vh = canvas.clientHeight;
        // now and then right beside another, so colors overlap
        if (live.length && rnd() < .22) {
          const o = live[Math.floor(rnd() * live.length)], a = rnd() * Math.PI * 2, r = 50 + rnd() * 70;
          return { x: Math.min(vw - 30, Math.max(30, o.x + Math.cos(a) * r)), y: Math.min(vh - 100, Math.max(50, o.y + Math.sin(a) * r)) };
        }
        // otherwise the best of a few random spots: furthest from the rest
        let best = { x: vw / 2, y: vh / 2 }, bestD = -1;
        for (let i = 0; i < 8; i++) {
          const c = { x: 40 + rnd() * (vw - 80), y: 60 + rnd() * (vh - 150) };
          const d = Math.min(1e9, ...live.map(s => Math.hypot(s.x - c.x, s.y - c.y)));
          if (d > bestD) { bestD = d; best = c; }
        }
        return best;
      };
      const splats: Splat[] = [];
      const t0 = now();
      for (let i = 0; i < SLOTS; i++) {
        const at = place(splats);
        splats.push(makeSplat(rnd, at.x, at.y, t0 - (held ? 8 : .5 + rnd() * 13)));
      }
      const clicks: Splat[] = [];
      // Throws are spaced out on their own clock, so even after the tab has
      // been in the background they come back one at a time
      let nextThrow = t0 + .8;

      const drawSplat = (s: Splat, t: number) => {
        const age = t - s.born;
        if (age < -ARRIVE || age > s.life) return;
        const fade = 1 - Math.min(1, Math.max(0, (age - (s.life - 2)) / 2));
        const cx = s.x * dpr, cy = s.y * dpr, sc = s.scale * dpr, e = s.ext * sc + 6;
        g.uniform4f(us('uBounds'), cx - e, cy - e, cx + e, cy + e);
        g.uniform2f(us('uCenter'), cx, cy);
        g.uniform1f(us('uScale'), sc);
        g.uniform1f(us('uRot'), s.rot);
        g.uniform1f(us('uAge'), age);
        g.uniform1f(us('uFade'), fade);
        g.uniform1i(us('uKind'), s.kind);
        g.uniform3fv(us('uColor'), s.color);
        g.uniform1fv(us('uSpokes'), s.spokes);
        g.uniform1i(us('uN'), s.n);
        g.uniform4fv(us('uSats'), s.sats);
        g.uniform1i(us('uNS'), s.ns);
        g.uniform4fv(us('uSpat'), s.spat);
        g.uniform1i(us('uNP'), s.np);
        g.uniform4fv(us('uDrips'), s.drips);
        g.uniform2fv(us('uDripT'), s.dripT);
        g.uniform1i(us('uND'), s.nd);
        g.drawArrays(g.TRIANGLES, 0, 6);
      };

      const draw = () => {
        if (g.isContextLost()) return;
        const t = held ? t0 : now();
        // retire finished splats; each replacement waits for its turn
        if (!held) {
          splats.forEach((s, i) => {
            if (t - s.born > s.life) {
              const at = place(splats.filter((_, j) => j !== i));
              const born = Math.max(nextThrow, t + .2) + ARRIVE;
              nextThrow = born + .5 + rnd() * 1.9;
              splats[i] = makeSplat(rnd, at.x, at.y, born);
            }
          });
        }
        const { paint, small, mid, large, temp1, temp2, temp3, height } = to!;
        g.bindFramebuffer(g.FRAMEBUFFER, paint.fb);
        g.viewport(0, 0, W, H);
        g.clearColor(0, 0, 0, 0);
        g.clear(g.COLOR_BUFFER_BIT);
        g.enable(g.BLEND);
        g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
        g.useProgram(splatProg);
        g.bindVertexArray(vao);
        g.uniform2f(us('uRes'), W, H);
        // oldest first, so newer paint lands on top
        [...splats, ...clicks].sort((a, b) => a.born - b.born).forEach(s => drawSplat(s, t));
        g.disable(g.BLEND);
        blur(paint, temp1, small, .8);
        blur(small, temp2, mid, 2.2);
        blur(mid, temp3, large, 5.6);
        g.viewport(0, 0, W, H);
        g.bindFramebuffer(g.FRAMEBUFFER, height.fb);
        g.useProgram(heightProg);
        bind(uh, { uSmall: small.tex[0], uMid: mid.tex[0], uLarge: large.tex[0], uGeo: paint.tex[1] });
        g.drawArrays(g.TRIANGLES, 0, 6);
        g.bindFramebuffer(g.FRAMEBUFFER, null);
        g.useProgram(lightProg);
        bind(ul, { uPaint: paint.tex[0], uSmall: small.tex[0], uMid: mid.tex[0], uLarge: large.tex[0], uHeight: height.tex[0] });
        g.uniform2f(ul('uRes'), W, H);
        g.uniform1f(ul('uPx'), dpr);
        g.uniform1f(ul('uDark'), night.current ? 1 : 0);
        g.uniform3fv(ul('uPaper'), hexRGB(night.current ? '#141416' : '#f7f5f0'));
        g.drawArrays(g.TRIANGLES, 0, 6);
      };

      // Full frame rate only while paint is flying; 30fps while it runs, once a second when settled
      const lateRun = (s: Splat) => Math.max(0, ...Array.from({ length: s.nd }, (_, k) => s.dripT[k * 2] + s.dripT[k * 2 + 1] * 3));
      const pace = () => {
        const ages = [...splats, ...clicks].map(s => ({ s, age: now() - s.born })).filter(x => x.age > -ARRIVE - .05);
        if (ages.some(({ age }) => age < .7)) return Infinity;
        return ages.some(({ s, age }) => age < Math.max(5.5, lateRun(s)) || age > s.life - 2.1) ? 30 : 1;
      };

      // A click on the empty desktop throws paint there. A finger may be at the
      // start of a swipe, so it throws as it lifts.
      let finger = false;
      const throwPaint = (e: MouseEvent) => {
        if (!(e.target as HTMLElement | null)?.hasAttribute?.('data-desktop')) return;
        if (clicks.length >= CLICK_SLOTS) clicks.shift();
        const { left, top } = canvas.getBoundingClientRect();
        clicks.push(makeSplat(rnd, e.clientX - left, e.clientY - top, held ? now() - 8 : now() + ARRIVE));
        if (held) draw();
      };
      const onDown = (e: PointerEvent) => { finger = e.pointerType === 'touch'; if (!finger) throwPaint(e); };
      const onTap = (e: MouseEvent) => { if (finger) throwPaint(e); };

      size();
      draw();
      window.addEventListener('pointerdown', onDown);
      window.addEventListener('click', onTap);
      const rest = held ? undefined : runLoop(canvas, draw, pace);
      return {
        draw,
        resize: size,
        stop: () => {
          rest?.();
          window.removeEventListener('pointerdown', onDown);
          window.removeEventListener('click', onTap);
        },
      };
    };
  }, () => setFailed(true));

  useEffect(() => { scene.current?.draw(); }, [scene, dark]);

  return failed ? <SplashSVG dark={dark} /> : <div {...layer} />;
}

import { NOISE_GLSL } from './gl';

// Dynamic wallpaper. 1440×900 design space, y up from the bottom, x from the
// center; the terrain is procedural, so wider screens see more of it.
export const DYNAMIC_FS = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uSkyTop, uSkyMid, uSkyHor;
uniform vec3 uHill0, uHill1, uHill2, uHill3;
uniform vec3 uGlow;  uniform float uGlowA;
uniform float uNight;
uniform vec3 uCloud; uniform float uCloudA;
uniform vec3 uSun;   uniform vec2 uSunPos;
uniform vec2 uMoonPos; uniform float uMoonA;
uniform float uMist;
uniform float uDim;
uniform float uCover, uRain;
${NOISE_GLSL}

const float HORIZON = 366.;
const float BASE[6] = float[6](380., 336., 282., 220., 150., 74.);
const float AMP[6]  = float[6](30., 40., 50., 54., 50., 40.);
const float FREQ[6] = float[6](.0042, .0034, .0029, .0025, .0021, .0017);
const float HAZE[6] = float[6](.5, .33, .2, .1, .04, 0.);

float px;   // one screen pixel in scene units

float grove(float x, float s) { return smoothstep(.46, .62, n1(x * .0045 + s)); }

float ridgeBase(int i, float x) {
  return BASE[i] + AMP[i] * (fbm1(x * FREQ[i] + float(i) * 31.7) - .5) * 2.;
}

float ridge(int i, float x) {
  float fi = float(i);
  float r = ridgeBase(i, x);
  if (i == 0) r += 2.5 * fbm1(x * .21 + 4.);                                       // far woodland edge
  if (i == 1) r += grove(x, 3.) * (5. + 5. * fbm1(x * .12));
  if (i == 2) r += grove(x, 9.) * (8. + 8. * fbm1(x * .075 + 2.));
  if (i >= 4) r += .9 * n1(x * .8 + fi) + .6 * n1(x * 2.1 + fi);                   // grass tufts
  return r;
}

vec3 hillColor(int i) {
  float t = float(i) * .6;
  vec3 c = mix(uHill0, uHill1, clamp(t, 0., 1.));
  c = mix(c, uHill2, clamp(t - 1., 0., 1.));
  return mix(c, uHill3, clamp(t - 2., 0., 1.));
}

// Live oak: a broad, billowing dome much wider than tall, on a short, thick
// trunk that forks low. Returns coverage; shade gets the crown's light and
// dark clumps.
float oak(vec2 p, vec2 base, float sz, float seed, out float shade) {
  vec2 q = (p - base) / sz;
  shade = 1.;
  if (abs(q.x) > 1.9 || q.y < -.1 || q.y > 1.9) return 0.;
  float lean = sin(seed) * .1;
  float trunk = max(abs(q.x - lean * q.y) - (.12 - q.y * .04), max(-q.y, q.y - .62));
  float fork = max(abs(q.x - lean * .6 - (q.y - .4) * 1.1) - .05, max(.4 - q.y, q.y - .85));
  fork = min(fork, max(abs(q.x - lean * .6 + (q.y - .42) * .95) - .045, max(.42 - q.y, q.y - .82)));
  vec2 c = (q - vec2(lean * .8, .98)) / vec2(1.42, .66);
  float leaf = fbm2(q * 2.6 + seed * 7.);
  float crown = length(c) - (.8 + .5 * (leaf - .5));
  crown = max(crown * .62, .6 - q.y - .12 * leaf);                                   // gently flattened underside
  float d = min(min(trunk, fork), crown) * sz;
  float cov = clamp(.5 - d / px, 0., 1.);
  // clumps of leaves: lit on top, darker underneath
  shade = crown < trunk
    ? .74 + .34 * smoothstep(.75, 1.45, q.y) + .22 * (fbm2(q * 6. + seed) - .5)
    : .62;
  return cov;
}

float capsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - r;
}

// A horse in profile, hooves at base, one body length = sz. graze lowers
// the head to the grass. Returns coverage; lit gets light along its back.
float horse(vec2 p, vec2 base, float sz, float dir, float graze, out float lit) {
  vec2 q = (p - base) / sz;
  q.x *= dir;
  lit = 1.;
  if (abs(q.x) > 1.1 || q.y < -.05 || q.y > 1.2) return 0.;
  float d = (length((q - vec2(0., .63)) / vec2(.44, .165)) - 1.) * .165;
  d = min(d, length(q - vec2(.29, .62)) - .165);                                  // chest
  d = min(d, length(q - vec2(-.3, .66)) - .175);                                  // hindquarters
  d = min(d, capsule(q, vec2(.3, .52), vec2(.33, .02), .034));                    // forelegs
  d = min(d, capsule(q, vec2(.19, .52), vec2(.15, .02), .034));
  d = min(d, capsule(q, vec2(-.28, .58), vec2(-.35, .3), .05));                   // hind legs, hock bent back
  d = min(d, capsule(q, vec2(-.35, .3), vec2(-.31, .02), .03));
  d = min(d, capsule(q, vec2(-.38, .58), vec2(-.46, .31), .045));
  d = min(d, capsule(q, vec2(-.46, .31), vec2(-.43, .02), .03));
  vec2 n0 = vec2(.34, .7);
  vec2 n1 = mix(vec2(.56, 1.), vec2(.6, .3), graze);
  vec2 hd = mix(vec2(.76, .86), vec2(.64, .05), graze);
  d = min(d, capsule(q, n0, n1, .08));                                            // neck
  d = min(d, capsule(q, n1, hd, .052));                                           // head
  d = min(d, capsule(q, n1 + vec2(-.02, .02), n1 + mix(vec2(-.02, .12), vec2(.06, .02), graze), .018)); // ears
  d = min(d, capsule(q, vec2(-.46, .7), vec2(-.56, .34), .032 + .015 * q.y));     // tail
  lit = .8 + .45 * smoothstep(.62, .82, q.y);
  return clamp(.5 - d * sz / px, 0., 1.);
}

// Cumulus clouds: each a heap of round puffs over a row of low ones cut flat
// underneath. Returns density; N is the surface facing us, up the height in it.
float puffs(vec2 p, out vec3 N, out float up) {
  N = vec3(0., 0., 1.);
  up = 0.;
  if (p.y < 430. || p.y > 860.) return 0.;
  vec2 wp = p + (vec2(fbm2(p * .013 + uTime * .006), fbm2(p * .013 + 9.)) - .5) * 34. + (vec2(n2(p * .09), n2(p * .09 + 5.)) - .5) * 9.;
  float A = 0., W = 0.;
  vec3 S = vec3(0.);
  float span = uRes.x / uRes.y * 900. + 620.;
  for (int c = 0; c < 7; c++) {
    float fc = float(c), sz = mix(44., 112., h11(fc * 7. + 2.));
    float by = 474. + 40. * fc / 7. + 74. * h11(fc * 3. + 1.) + sz * .1;
    float cx = mod((fc + .35 * h11(fc + 5.)) / 7. * span + uTime * (1.1 + sz * .012), span) - span * .5;
    vec2 q = wp - vec2(cx, by);
    if (abs(q.x) > sz * 2.7 || q.y > sz * 2.2 || q.y < -sz * .3) continue;
    float a = 0.;
    for (int k = 0; k < 18; k++) {
      float fk = float(k);
      bool low = k > 10;
      float u = low ? (fk - 14.) / 3.4 : fk / 10. * 2. - 1.;
      float e = pow(max(0., 1. - u * u), .8) * (.55 + .7 * h11(fk * 5. + fc * 13.));
      float r = low ? sz * (.3 + .22 * (1. - u * u)) : sz * (.2 + .33 * e);
      vec2 o = low ? vec2(u * sz * 1.35, r * .42) : vec2(u * sz * 1.7 + (h11(fk + fc * 9.) - .5) * sz * .3, e * sz * .74 + r * .2);
      vec2 d = (q - o) / r;
      float rr = dot(d, d);
      if (rr > 1.) continue;
      float z = sqrt(1. - rr);
      float w = exp(min(20., (z * r + h11(fk * 3. + fc) * sz * .22) / (sz * .055)));
      S += w * vec3(d, z + .15);
      W += w;
      a = max(a, smoothstep(0., .5, z));
    }
    float fl = smoothstep(-3., sz * .13, q.y + (n2(p * .03 + fc) - .5) * sz * .13);
    a *= fl;
    if (a > A) { A = a; up = clamp(q.y / (sz * 1.15), 0., 1.); }
  }
  if (W > 0.) {
    N = normalize(S);
    float bump = fbm2(p * .035) - fbm2(p * .035 + vec2(-.07, .12));
    N = normalize(N + vec3(-bump, bump, 0.) * .95);
  }
  return A;
}

// One bird of a flock: two wings, beating in bursts
float birds(vec2 p, vec2 c, float sz, float ph) {
  vec2 q = (p - c) / sz;
  if (abs(q.x) > 1.3 || abs(q.y) > .9) return 0.;
  float f = sin(uTime * 5.2 + ph) * .5 * smoothstep(-.4, .5, sin(uTime * .7 + ph)) + .12;
  float x = abs(q.x);
  float y = x * f * 1.4 - x * x * (.55 + f * .7);
  return (1. - smoothstep(.05, .05 + px / sz, abs(q.y - y) - .05 * (1. - x))) * step(x, 1.);
}

vec3 skyColor(vec2 p) {
  float y = p.y;
  float t = clamp((y - HORIZON) / (900. - HORIZON), 0., 1.);
  vec3 c = mix(uSkyHor, uSkyMid, smoothstep(0., .42, t));
  c = mix(c, uSkyTop, smoothstep(.42, 1., t));

  // Night: stars, a faint band of the Milky Way, the moon
  if (uNight > .01) {
    float fade = smoothstep(HORIZON + 30., HORIZON + 240., y) * uNight;
    vec2 g = p / 9.;
    vec2 id = floor(g), f = fract(g) - .5;
    float r = h21(id + 17.);
    if (r > .9) {
      vec2 o = (h22(id) - .5) * .6;
      float d = length(f - o) * 9.;
      float b = (r - .9) * 10.;
      float tw = .7 + .3 * sin(uTime * (.8 + 2. * h21(id + 3.)) + r * 40.);
      c += vec3(1., .97, .92) * b * b * tw * (1. - smoothstep(0., max(1.1, px * 1.1), d)) * fade;
    }
    vec2 dir = normalize(vec2(1., -.52));
    float dl = abs(dot(p - vec2(-300., 880.), vec2(-dir.y, dir.x)));
    float band = exp(-dl * dl / (2. * 95. * 95.));
    c += vec3(.72, .78, 1.) * band * fbm2(p * .009) * fbm2(p * .03 + 5.) * .5 * fade;
    float dm = length(p - uMoonPos);
    float disk = (1. - smoothstep(15.5, 16.5, dm)) * smoothstep(13.8, 14.8, length(p - uMoonPos - vec2(7., 4.)));
    c += vec3(.94, .95, 1.) * disk * uMoonA + vec3(.55, .63, .9) * exp(-dm / 70.) * .16 * uMoonA;
  }

  // Sun and its glow
  float ds = length(p - uSunPos);
  float day = 1. - uNight;
  c += uGlow * uGlowA * (.5 * exp(-ds / 230.) + .45 * exp(-abs(y - HORIZON) / 75.) * exp(-abs(p.x - uSunPos.x) / 560.));
  c += uSun * ((1. - smoothstep(18.5, 20., ds)) * .85 + exp(-ds / 30.) * .22 + exp(-ds / 120.) * .1) * day;

  // Cumulus: heaps of round puffs on a flat base, lit from the sun's side
  if (uCloudA > .01) {
    vec3 N;
    float up;
    float dens = puffs(p, N, up);
    if (dens > 0.) {
      vec2 sd = uSunPos - p;
      vec3 L = normalize(vec3(sd * vec2(.9, 1.), 260.));
      float df = clamp(dot(N, L) * .62 + .42, 0., 1.);
      float lit = smoothstep(.12, .92, df) * mix(.62, 1., up);
      vec3 sh = mix(mix(uSkyMid, uSkyHor, .5), vec3(dot(uSkyMid, vec3(.33))), .22) * mix(.8, .97, up);
      sh = mix(sh, uHill0, .16);
      vec3 cc = mix(sh, uCloud * 1.03, lit);
      cc += uGlow * uGlowA * (.1 + .3 * lit);
      cc += (uGlow * uGlowA * .9 + uSun * .12 * day) * exp(-ds / 230.) * (1. - dens) * 1.4;
      float far = smoothstep(HORIZON + 20., HORIZON + 170., y);
      cc = mix(mix(uSkyHor, uSkyMid, .3), cc, .5 + .5 * far);
      c = mix(c, cc, dens * min(1., uCloudA * 1.4) * (1. - .55 * uCover));
    }
    // High, thin streaks
    float ci = fbm2(vec2(p.x * .0009 + uTime * .0014, y * .02 + 3.));
    c = mix(c, uCloud, smoothstep(.58, .84, ci) * smoothstep(600., 800., y) * .28 * uCloudA);
  }
  // An overcast sheet, closing in as the cover grows
  if (uCover > .01) {
    float pv = 260. / max(40., p.y - HORIZON + 60.);
    vec2 oq = vec2(p.x * .0021 * pv + uTime * .006, pv * 2.2);
    float sn = fbm2(oq + .8 * vec2(fbm2(oq * .8 + 2.), fbm2(oq * .8 + 7.)));
    vec3 lo = mix(uSkyMid, uSkyTop, .4) * .8, hi = mix(uSkyHor, uCloud, .6);
    vec3 ov = mix(lo, hi, smoothstep(.36, .68, sn));
    ov = mix(ov, uSkyHor, smoothstep(HORIZON + 170., HORIZON, p.y) * .8);
    float gap = smoothstep(.3, .46, sn + (uCover - .5) * .9); c = mix(c, ov, smoothstep(.0, .75, uCover) * gap);
  }
  // Shafts of light fanning out from a low sun
  if (uGlowA > .3 && day > .1) {
    vec2 rd = p - uSunPos; float an = atan(rd.y, rd.x);
    float ra = smoothstep(.45, .85, fbm1(an * 9. + 3. + uTime * .012)) * smoothstep(-.1, .5, rd.y / (length(rd) + 60.));
    c += uGlow * ra * exp(-length(rd) / 520.) * .34 * (uGlowA - .3) * day * (1. - uCover);
  }
  // egrets and swallows heading home at dusk, out again at dawn
  float fly = smoothstep(.3, .8, uGlowA) * day * (1. - uRain);
  if (fly > .01) {
    vec2 fc = vec2(mod(uTime * 11. + 260., uRes.x / uRes.y * 900. + 500.) - uRes.x / uRes.y * 450. - 250., 640. + 24. * sin(uTime * .13));
    float bd = 0.;
    for (int k = 0; k < 9; k++) {
      float fk = float(k), side = mod(fk, 2.) < .5 ? 1. : -1.;
      float r = ceil(fk * .5);
      vec2 o = vec2(-r * 27., side * r * 12. + 3. * sin(uTime * .6 + fk));
      bd = max(bd, birds(p, fc + o, 9.5 - r * .5, fk * 1.9));
    }
    c = mix(c, uHill3 * .8, bd * fly * .85);
  }
  return c;
}

// Oaks: x, size, seed, layer
const vec4 OAKS[6] = vec4[6](
  vec4(-560., 46., 1.3, 4.), vec4(610., 38., 4.1, 4.),
  vec4(-250., 25., 2.2, 3.), vec4(640., 29., 5.7, 3.), vec4(150., 17., 8.9, 3.),
  vec4(-40., 12., 3.3, 2.)
);

void main() {
  float s = uRes.y / 900.;
  px = 1. / s;
  vec2 p = vec2(gl_FragCoord.x - uRes.x * .5, gl_FragCoord.y) / s;

  vec3 hazeC = mix(uSkyHor, uSkyMid, .4);
  vec3 mistC = mix(uSkyHor, vec3(1.), .28) + uGlow * uGlowA * .12;
  // shadows fall away from the sun
  float shadowDir = clamp(-uSunPos.x / 500., -1.2, 1.2);
  float shadowK = (1. - uNight) * smoothstep(HORIZON - 20., HORIZON + 80., uSunPos.y);
  vec3 acc = vec3(0.);
  float A = 0.;
  float rNear = -1e5;

  // Front to back, stopping at the first solid ridge
  for (int i = 5; i >= 0; i--) {
    float r = ridge(i, p.x);
    float cov = clamp((r - p.y) / px + .5, 0., 1.);
    float tree = 0., shade = 1., shadow = 0.;
    for (int k = 0; k < 6; k++) {
      if (int(OAKS[k].w) != i) continue;
      vec2 base = vec2(OAKS[k].x, ridge(i, OAKS[k].x) - OAKS[k].y * .12);
      float sh;
      float o = oak(p, base, OAKS[k].y, OAKS[k].z, sh);
      if (o > tree) { tree = o; shade = sh; }
      // a soft pool of shade on the grass beside the trunk
      vec2 e = (p - base - vec2(shadowDir * OAKS[k].y * .9, -OAKS[k].y * .06)) / vec2(OAKS[k].y * 1.7, OAKS[k].y * .16);
      shadow = max(shadow, (1. - smoothstep(.55, 1., length(e))) * shadowK);
    }
    float horseA = 0., horseLit = 1.;
    if (i == 4) {
      float hl;
      float h = horse(p, vec2(392., ridgeBase(4, 392.) - 16.), 34., -1., 1., hl);
      if (h > horseA) {
        horseA = h;
        horseLit = hl;
      }
      h = horse(p, vec2(456., ridgeBase(4, 456.) - 24.), 36., 1., 0., hl);
      if (h > horseA) {
        horseA = h;
        horseLit = hl;
      }
    }
    float a = max(max(cov, tree), horseA);
    if (a > 0.) {
      vec3 c = hillColor(i);
      float depth = r - p.y;
      // sunlit crest, gentle shade further down each slope
      c += uGlow * exp(-max(depth, 0.) / 16.) * (.05 + .2 * uGlowA) * (1. - float(i) * .12);
      c *= mix(1., .87, smoothstep(0., 170., depth));
      if (i >= 3) c *= .9 + .14 * fbm2(p * vec2(.007, .026) + float(i) * 7.) + .03 * n2(p * .6);
      // the side of each hill that faces the sun, and clouds passing over
      float sl = (ridgeBase(i, p.x + 70.) - ridgeBase(i, p.x - 70.)) / 140.;
      float face = clamp(-sl * sign(uSunPos.x + .01) * 1.6 * min(1., abs(uSunPos.x) / 260.), -.5, .5);
      float dayK = (1. - uNight) * (1. - uCover * .8);
      c *= 1. + face * .8 * dayK * (1. - smoothstep(0., 150., depth) * .6);
      float cs = smoothstep(.5, .66, fbm2(vec2((p.x + uTime * 1.5) * .0028, p.y * .012 + float(i) * 3.)));
      c *= 1. - .26 * cs * dayK * (1. - uGlowA * .5);
      c += uSun * .055 * (1. - cs) * dayK * smoothstep(120., 0., depth);
      if (i >= 3) {
        float g = fbm2(vec2(p.x * .035, (r - p.y) * .19) + float(i) * 5.);
        c *= .93 + .14 * g;
        c *= 1. + .05 * (n2(vec2(p.x * .9, p.y * 1.4)) - .5);
      }
      c = mix(c, vec3(dot(c, vec3(.33))) * vec3(.88, .98, 1.02), uCover * .3) * (1. - .16 * uCover * (1. - uNight));
      c *= 1. - .3 * shadow;
      // a black three-board fence running along the middle pasture
      if (i == 3) {
        float fy = r - 30. - 10. * n1(p.x * .0035 + 3.);
        float run = smoothstep(.3, .36, n1(p.x * .0021 + 9.));
        float post = step(mod(p.x + 11., 46.), 2.1) * step(fy, p.y) * step(p.y, fy + 21.);
        float rail = 0.;
        for (int k = 0; k < 3; k++) rail = max(rail, 1. - smoothstep(.7, .7 + px, abs(p.y - fy - 8. - float(k) * 6.)));
        c = mix(c, c * .24, max(post, rail) * run * .85);
      }
      // a spring in the middle pasture, holding the sky
      if (i == 4) {
        float py = ridgeBase(4, -300.) - 34.;
        vec2 w = (p - vec2(-300., py)) / vec2(250., 19.);
        w.x += .1 * sin(p.y * .35) + .16 * (fbm1(p.x * .013) - .5);
        float ed = length(w); float wc = 1. - smoothstep(.95, .95 + 2. * px / 19., ed);
        if (ed < 1.35) c = mix(c, c * .62, (1. - smoothstep(.95, 1.35, ed)) * .7);
        if (wc > 0.) {
          float dp = (py + 19. - p.y);
          float rip = (n2(vec2(p.x * .05, p.y * .9 - uTime * .9)) - .5) * (3. + dp * .35);
          vec2 up = vec2(p.x + rip * 2., HORIZON + 40. + dp * 9. + rip * 5.);
          vec3 wv = mix(skyColor(up), mix(uSkyMid, uHill2, .45), .24);
          wv = mix(wv, hillColor(2) * .8, smoothstep(9., 2., dp + rip) * .65);
          float gl = exp(-abs(p.x - uSunPos.x * .5 + 150.) / 90.) * smoothstep(.55, .8, n2(vec2(p.x * .12, p.y * 1.3 - uTime * 1.4)));
          wv += uSun * gl * (.18 + .5 * uGlowA) * (1. - uNight) * (1. - uCover);
          if (uRain > .01) {
            vec2 rg = floor(p / vec2(16., 5.));
            float rp = fract(uTime * 1.1 + h21(rg) * 7.);
            vec2 rc = (rg + .5) * vec2(16., 5.);
            float rr = length((p - rc) * vec2(1., 3.));
            wv += uRain * .22 * (1. - smoothstep(0., 1.6, abs(rr - rp * 8.))) * (1. - rp);
          }
          c = mix(c, wv, wc);
        }
      }
      // a white farmhouse, its windows lit after dark
      if (i == 3) {
        vec2 h0 = vec2(250., ridgeBase(3, 250.) - 46.);
        vec2 q = p - h0;
        float eve = clamp(uNight + smoothstep(.45, 1., uGlowA) * .75, 0., 1.);
        vec3 wall = mix(vec3(.93, .92, .88), uSkyHor, .22) * mix(1., .3, uNight) + uGlow * uGlowA * .08;
        vec3 roof = mix(vec3(.47, .22, .19), uHill2, .2) * mix(1., .45, uNight);
        float bx = step(abs(q.x), 21.) * step(-2., q.y) * step(q.y, 15.);
        float wing = step(abs(q.x - 30.), 11.) * step(-2., q.y) * step(q.y, 10.);
        float rf = step(abs(q.x), 25. - (q.y - 15.) * 1.35) * step(15., q.y) * step(q.y, 27.);
        float rf2 = step(abs(q.x - 30.), 14. - (q.y - 10.) * 1.2) * step(10., q.y) * step(q.y, 17.);
        float ch = step(abs(q.x + 12.), 2.) * step(18., q.y) * step(q.y, 31.);
        c = mix(c, wall * (.9 + .1 * step(q.x, 0.)), max(bx, wing)); c = mix(c, roof, max(max(rf, rf2), ch));
        vec2 wq = vec2(mod(q.x + 21., 10.5) - 5.25, q.y - 7.5);
        float wn = step(abs(wq.x), 1.9) * step(abs(wq.y), 2.9) * step(abs(q.x), 20.);
        float w2 = step(abs(abs(q.x - 30.) - 4.5), 1.5) * step(abs(q.y - 5.), 2.);
        c = mix(c, mix(vec3(.3, .36, .42), vec3(1., .78, .42), eve), max(wn, w2));
        c += vec3(1., .66, .3) * eve * (.3 * exp(-length(q - vec2(4., 6.)) / 15.) + .1 * exp(-length(q) / 46.));
      }
      if (tree > 0.) c = mix(c, hillColor(i) * .7 * shade + uGlow * uGlowA * .05, tree);
      // bay horses by day, silhouettes at night
      if (horseA > 0.) c = mix(c, mix(hillColor(i) * .4, vec3(.36, .22, .14) * horseLit + uGlow * uGlowA * .06, 1. - uNight), horseA);
      c = mix(c, hazeC, HAZE[i]);
      // mist pooling in the valley in front of this ridge
      if (i < 5) c = mix(c, mistC, uMist * exp(-max(0., p.y - rNear) / 24.) * (.35 + .12 * float(5 - i)));
      acc += (1. - A) * a * c;
      A += (1. - A) * a;
    }
    if (A > .998) break;
    rNear = ridgeBase(i, p.x);
  }
  if (A < .998) {
    vec3 sky = skyColor(p);
    sky = mix(sky, mistC, uMist * .5 * exp(-max(0., p.y - rNear) / 40.));
    acc += (1. - A) * sky;
  }

  // fireflies over the grass, each on its own slow blink
  float ff = smoothstep(.35, .9, uNight) * (1. - uRain) * (1. - .6 * uCover);
  if (ff > .01 && p.y < 330.) {
    for (int k = 0; k < 2; k++) {
      float fk = float(k), cs = 74. - fk * 26.;
      vec2 q = p + vec2(26. * sin(uTime * .21 + fk * 3.), 16. * sin(uTime * .33 + fk));
      vec2 id = floor(q / cs), f = fract(q / cs) - .5;
      float r = h21(id + 40. + fk * 9.);
      if (r > .5) {
        vec2 o = (h22(id + fk) - .5) * .36;
        float bl = pow(max(0., sin(uTime * (.7 + r * .7) + r * 90.)), 6.);
        float dd = length(f - o) * cs;
        acc += vec3(.86, 1., .42) * bl * ff * (exp(-dd * dd / 2.6) * 1.1 + exp(-dd / 6.) * .4 * smoothstep(cs * .3, cs * .08, dd));
      }
    }
  }
  // rain, near and far, leaning with the wind
  if (uRain > .01) {
    acc = mix(acc, vec3(dot(acc, vec3(.33))) * vec3(.9, .97, 1.05), .28 * uRain);
    for (int k = 0; k < 3; k++) {
      float fk = float(k), sc = 1. + fk * .7;
      vec2 q = vec2(p.x + p.y * .1, p.y) * sc;
      float cx = floor(q.x / 13.);
      float r = h11(cx + fk * 57.);
      float y = fract(q.y / 520. + uTime * (1.75 + r * .5) + r * 9.);
      float ln = smoothstep(0., .02, y) * smoothstep(.075 + .05 * r, .02, y);
      float wd = 1. - smoothstep(.35, .35 + px * sc, abs(mod(q.x, 13.) - 6.5 + (r - .5) * 7.) - .25);
      acc += vec3(.8, .88, 1.) * ln * wd * uRain * step(.35, r) * (.17 - fk * .04) * mix(1., .55, uNight);
    }
  }

  // Low sun glare over everything, then dusk-proofing for dark mode
  float ds = length(p - uSunPos);
  acc += uSun * exp(-ds / 190.) * .1 * (1. - uNight) * smoothstep(HORIZON - 60., HORIZON + 40., uSunPos.y);
  acc = mix(acc, acc * vec3(.66, .7, .82), uDim);
  acc += (h21(gl_FragCoord.xy) - .5) / 255.;
  outColor = vec4(acc, 1.);
}
`;

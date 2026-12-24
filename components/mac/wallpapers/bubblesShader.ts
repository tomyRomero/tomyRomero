import { NOISE_GLSL } from './gl';

// The sea behind the bubbles. 1440×900 design space, y up, x from the center.
export const SEA_FS = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uTop, uMid, uDeep, uRay, uSand, uGrass, uSnow;
uniform float uDark;
${NOISE_GLSL}

float px;

// Light bunched up by ripples into a net of thin bright lines
float caustic(vec2 x, float t) {
  vec2 q = mod(x * 1.7, 6.28318) - 250., i = q;
  float c = 1.;
  for (int n = 0; n < 4; n++) {
    float tt = t * .8 * (1. - 3.5 / float(n + 1));
    i = q + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1. / length(vec2(q.x / (sin(i.x + tt) / .005), q.y / (cos(i.y + tt) / .005)));
  }
  c = 1.17 - pow(c / 4., 1.4);
  return clamp(pow(abs(c), 7.) * 1.25, 0., 1.);
}

float floorY(float x) { return 64. + 26. * (fbm1(x * .0034 + 2.) - .5) * 2. + 4. * n1(x * .03); }

// Seagrass: x, height, width, phase
const vec4 GRASS[14] = vec4[14](
  vec4(-700., 250., 7., 0.), vec4(-676., 330., 8., 1.3), vec4(-652., 210., 6., 2.1), vec4(-628., 290., 7., 3.4),
  vec4(-604., 180., 6., 4.2), vec4(-580., 240., 6., 5.),
  vec4(560., 200., 6., .7), vec4(586., 300., 8., 1.9), vec4(612., 240., 7., 2.8), vec4(640., 350., 8., 3.6),
  vec4(668., 220., 6., 4.4), vec4(696., 280., 7., 5.3),
  vec4(-40., 120., 5., 2.4), vec4(-18., 160., 6., 3.9)
);
const vec2 STREAMS[4] = vec2[4](vec2(-470., 1.), vec2(-150., 1.6), vec2(310., 1.25), vec2(520., .8));

void main() {
  float s = uRes.y / 900.;
  px = 1. / s;
  vec2 p = vec2(gl_FragCoord.x - uRes.x * .5, gl_FragCoord.y) / s;
  float y = p.y / 900.;
  float t = uTime;

  // Water: bright under the surface, deep toward the floor
  vec3 col = mix(uDeep, uMid, smoothstep(0., .62, y));
  col = mix(col, uTop, smoothstep(.58, 1., y));
  vec2 src = vec2(-240., 1260.);
  col += uRay * exp(-length(p - vec2(-240., 960.)) / 520.) * (.22 - .1 * uDark);

  // Light shafts fanning down from above the surface, slowly swaying
  vec2 d = p - src;
  float ang = atan(d.x, -d.y);
  float rays = smoothstep(.5, .92, fbm1(ang * 13. + t * .05)) * .75
             + smoothstep(.55, .95, fbm1(ang * 23. - t * .038 + 7.)) * .45;
  rays *= smoothstep(-150., 900., p.y) * (.25 + .75 * y);
  col += uRay * rays * (.2 - .08 * uDark);

  // The underside of the surface, rippling
  float band = smoothstep(790., 900., p.y);
  if (band > 0.) {
    float sc = caustic(vec2(p.x * .0042, p.y * .017) + vec2(t * .02, 0.), t * .9);
    col += uRay * (sc * .22 + .14) * band * band;
  }

  // Specks drifting down in the current; they glow at night
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float sc = 58. - fk * 14.;
    vec2 q = p + vec2(t * (3. + fk * 2.), t * (5. + fk * 3.));
    vec2 g = q / sc, id = floor(g), f = fract(g) - .5;
    float r = h21(id + fk * 13.);
    if (r > .8 + .06 * (1. - uDark)) {
      vec2 o = (h22(id + fk) - .5) * .7;
      float dd = length(f - o) * sc;
      float size = .7 + fk * .45;
      float pulse = mix(.8, .35 + .65 * pow(.5 + .5 * sin(t * (1. + r) + r * 60.), 3.), uDark);
      col += uSnow * (1. - smoothstep(size * .4, size + px * 1.6, dd)) * (.14 + .12 * fk) * pulse;
      col += uSnow * exp(-dd / 5.) * .1 * uDark * pulse;
    }
  }

  // Streams of tiny bubbles rising from the floor
  for (int k = 0; k < 4; k++) {
    vec2 st = STREAMS[k];
    if (abs(p.x - st.x) > 24.) continue;
    for (int b = 0; b < 7; b++) {
      float fb = float(b);
      float ph = fract(t * st.y * .028 + fb / 7. + h11(fb + float(k) * 7.));
      float by = floorY(st.x) + ph * 880.;
      float bx = st.x + sin(by * .03 + fb * 2.) * (4. + ph * 8.);
      float r = 1.4 + 1.6 * h11(fb * 3. + float(k));
      float dd = length(p - vec2(bx, by));
      float ring = (1. - smoothstep(r, r + px, dd)) * (.35 + .65 * smoothstep(r - 1.2, r, dd));
      col += uRay * ring * .5 * (1. - ph * .6);
    }
  }

  // Sandy floor under moving caustics, softened by the water in front
  float fl = floorY(p.x);
  float fcov = clamp((fl - p.y) / px + .5, 0., 1.);
  if (fcov > 0.) {
    vec3 sand = uSand * (.86 + .16 * fbm2(p * vec2(.05, .11)));
    sand *= .8 + .2 * smoothstep(fl - 70., fl, p.y);
    // The floor runs away from us, so the net of light tightens toward its far edge
    float z = 90. / (fl - p.y + 26.);
    float ca = caustic(vec2(p.x * .0105 * z, z * 3.1), t * .9) * smoothstep(3.4, 1.4, z);
    sand *= .82 + .3 * smoothstep(3.2, .8, z);
    sand += uRay * ca * (.5 - .3 * uDark);
    sand = mix(sand, uDeep, .24);
    col = mix(col, sand, fcov);
  }

  // Seagrass leaning and swaying in the current
  for (int k = 0; k < 14; k++) {
    vec4 gb = GRASS[k];
    if (abs(p.x - gb.x) > 70.) continue;
    float base = floorY(gb.x) - 6.;
    float h = (p.y - base) / gb.y;
    if (h < 0. || h > 1.) continue;
    float sway = sin(t * .55 + gb.w + h * 2.2) * 22. * pow(h, 1.4) + 14. * h * h;
    float w = gb.z * pow(1. - h, .55) + .6;
    float across = (p.x - gb.x - sway) / w;
    float cov = clamp((1. - abs(across)) * w / px + .5, 0., 1.);
    // A curved blade: lit on the side the light comes from, brighter toward the
    // tip where it shines through, with a pale rib down the middle
    vec3 gc = uGrass * (.62 + .75 * h * h) * (.85 + .15 * sin(gb.w * 3.));
    gc *= 1. - .3 * across;
    gc += uRay * (.05 * exp(-across * across * 40.) + .1 * h * h * (1. - abs(across))) * (1. - .7 * uDark);
    col = mix(col, mix(gc, uMid, .18 * (1. - h)), cov * .92);
  }

  // Deeper at the corners
  vec2 v = gl_FragCoord.xy / uRes - .5;
  col *= 1. - .28 * smoothstep(.35, .95, length(v * vec2(1.1, 1.3)));
  col += (h21(gl_FragCoord.xy) - .5) / 255.;
  outColor = vec4(col, 1.);
}
`;

// One bubble on its own square, over the sea drawn above. q: -1 to 1 across it.
export const BUBBLE_VS = `#version 300 es
in vec2 aPos;
uniform vec2 uRes;
uniform vec3 uBub;
out vec2 q;
void main() {
  q = (aPos * 2. - 1.) * 1.12;
  gl_Position = vec4((uBub.xy + q * uBub.z) / uRes * 2. - 1., 0., 1.);
}`;

export const BUBBLE_FS = `#version 300 es
precision highp float;
in vec2 q;
out vec4 outColor;
uniform sampler2D uSea;
uniform vec2 uRes;
uniform vec3 uBub, uTop, uDeep, uRay;
uniform float uTime, uSeed, uDark, uPx;
${NOISE_GLSL}

// The color a soap skin turns as it gets thicker
vec3 film(float x) { return .5 + .5 * cos(6.2831 * (x * vec3(1., 1.22, 1.5) + vec3(0., .33, .62))); }

void main() {
  float size = uBub.z / uPx;                             // radius in CSS pixels
  float ang = atan(q.y, q.x), loose = smoothstep(4., 30., size);
  vec2 d = q * (1. + loose * (.022 * sin(ang * 2. + uTime * 2.1 + uSeed * 9.) + .014 * sin(ang * 3. - uTime * 2.9 + uSeed * 5.)));
  d.y *= 1.04;
  float r = length(d), rr = min(r, .999);
  float cov = clamp((1. - r) * uBub.z + .5, 0., 1.);
  if (cov <= 0.) discard;

  // Air in water spreads the view: the sea shrinks toward the rim, where it
  // turns into a mirror of the bright surface above and the deep below
  vec2 look = uBub.xy + d * uBub.z * mix(1.4, 8., pow(rr, 3.2));
  vec3 col = texture(uSea, clamp(look / uRes, .003, .997)).rgb * 1.05;
  vec3 mirror = mix(uDeep, uTop + uRay * .08, smoothstep(-.75, .7, d.y));
  col = mix(col, mirror, pow(rr, 6.) * .7);

  // Colors sliding down the skin
  float thick = .55 + rr * .9 + .55 * fbm2(d * 1.5 + vec2(uTime * .07, -uTime * .11) + uSeed * 20.) - d.y * .35;
  col += (film(thick) - .42) * (.04 + .6 * pow(rr, 3.4)) * (.55 - .15 * uDark) * smoothstep(1., .96, rr);

  // Light gathered on the far side
  float far = max(dot(normalize(d + 1e-4), normalize(vec2(.42, -.9))), 0.);
  col += (uRay * .5 + .3) * smoothstep(.55, .92, rr) * smoothstep(1., .95, rr) * pow(far, 5.) * (.95 - .3 * uDark);

  // The light above, bent into a small curved window; soft enough to stay
  // clean on a bubble a few pixels wide
  vec2 w = mat2(.84, .54, -.54, .84) * (d - vec2(-.44, .52));
  w.x += w.y * w.y * 1.5;
  float soft = max(.05, 1. / size);
  float win = (1. - smoothstep(0., soft, abs(w.x) - .2)) * (1. - smoothstep(0., soft, abs(w.y) - .085));
  col += win * smoothstep(.99, .86, rr) * (.88 - .24 * uDark);
  col += (1. - smoothstep(.03, .03 + soft, length(d - vec2(-.1, .76)))) * (.55 - .2 * uDark) * loose;
  col += (1. - smoothstep(.03, .03 + soft, length(d - vec2(.42, -.5)))) * .45 * loose;

  // The bright line around the edge, always about a pixel and a half wide
  float line = smoothstep(1. - 2.6 / size, 1. - .6 / size, rr);
  col = mix(col, vec3(1.), line * (.34 + .34 * smoothstep(-.3, 1., d.y)) * (1. - .45 * uDark));
  outColor = vec4(col, 1.) * cov;
}`;

export const SHOW_FS = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uSea;
uniform vec2 uRes;
void main() { outColor = vec4(textureLod(uSea, gl_FragCoord.xy / uRes, 0.).rgb, 1.); }`;

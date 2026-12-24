// Splash without WebGL: drawn splats, the same on every visit

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Catmull-Rom through a closed ring of points, as cubic beziers
function smoothPath(pts: { x: number; y: number }[]) {
  const n = pts.length;
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d + 'Z';
}

function makeSplat(seed: number) {
  const rnd = mulberry32(seed);
  const spokes = 16 + Math.floor(rnd() * 6);
  const base = 34;
  const pts: { x: number; y: number }[] = [];
  const satellites: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < spokes; i++) {
    const ang = (i / spokes) * Math.PI * 2 + (rnd() - 0.5) * 0.28;
    let r = base * (0.72 + rnd() * 0.55);
    if (rnd() < 0.34) {
      // A finger with satellite droplets and a rounded tip
      r = base * (1.55 + rnd() * 1.15);
      satellites.push({
        x: Math.cos(ang) * (r - 2),
        y: Math.sin(ang) * (r - 2),
        r: 5.5 + rnd() * 3,
      });
      const nDrops = 1 + Math.floor(rnd() * 2);
      for (let k = 0; k < nDrops; k++) {
        const dist = r * (1.18 + rnd() * 0.55 + k * 0.3);
        const jitter = (rnd() - 0.5) * 0.18;
        satellites.push({
          x: Math.cos(ang + jitter) * dist,
          y: Math.sin(ang + jitter) * dist,
          r: Math.max(1.6, 6.5 - k * 2 - rnd() * 2),
        });
      }
    }
    pts.push({ x: Math.cos(ang) * r, y: Math.sin(ang) * r });
  }
  return { path: smoothPath(pts), satellites };
}

function makeEjecta(seed: number) {
  const rnd = mulberry32(seed * 31 + 7);
  return Array.from({ length: 5 + Math.floor(rnd() * 3) }, () => {
    const ang = rnd() * Math.PI * 2;
    const dist = 70 + rnd() * 90;
    return {
      ex:   Math.cos(ang) * dist,
      up:   -(24 + rnd() * 50),
      down: 18 + rnd() * 46,
      r:    2.5 + rnd() * 3.2,
    };
  });
}

const SPLATS = [
  { x: 150,  y: 180, rot: -12, s: .52, color: '#0A84FF', cyc: 13, delay: -1,  drip: true  },
  { x: 1290, y: 210, rot: 30,  s: .45, color: '#FF375F', cyc: 15, delay: -6,  drip: false },
  { x: 520,  y: 120, rot: 70,  s: .34, color: '#FFD60A', cyc: 12, delay: -9,  drip: false },
  { x: 1060, y: 140, rot: -35, s: .38, color: '#30D158', cyc: 16, delay: -3,  drip: true  },
  { x: 260,  y: 700, rot: 15,  s: .50, color: '#BF5AF2', cyc: 14, delay: -11, drip: false },
  { x: 760,  y: 240, rot: -60, s: .30, color: '#FF375F', cyc: 17, delay: -13, drip: false },
  { x: 1340, y: 520, rot: 8,   s: .42, color: '#0A84FF', cyc: 12, delay: -5,  drip: true  },
  { x: 640,  y: 760, rot: 40,  s: .46, color: '#FFD60A', cyc: 15, delay: -8,  drip: false },
  { x: 980,  y: 640, rot: -20, s: .36, color: '#64D2FF', cyc: 13, delay: -4,  drip: false },
  { x: 420,  y: 430, rot: 55,  s: .30, color: '#30D158', cyc: 13, delay: -2,  drip: false },
  { x: 1180, y: 780, rot: -45, s: .40, color: '#BF5AF2', cyc: 16, delay: -10, drip: false },
  { x: 90,   y: 470, rot: 25,  s: .33, color: '#FF9F0A', cyc: 14, delay: -7,  drip: true  },
].map((sp, i) => ({
  ...sp,
  ...makeSplat(i * 7919 + 13),
  ejecta: makeEjecta(i * 104729 + 5),
}));

// Fallback without WebGL2
export default function SplashSVG({ dark }: { dark: boolean }) {
  return (
    <svg
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"
    >
      {SPLATS.map((sp, i) => (
        <g key={i} transform={`translate(${sp.x} ${sp.y}) scale(${sp.s})`}>
          <circle
            className="wp-splat-drop"
            r="11" fill={sp.color} opacity="0"
            style={{ animation: `splatDrop ${sp.cyc}s linear ${sp.delay}s infinite` }}
          />
          <circle
            className="wp-splat-ring"
            r="26" fill="none" stroke={sp.color} strokeWidth="3" opacity="0"
            style={{
              animation: `splatRing ${sp.cyc}s linear ${sp.delay}s infinite`,
              transformBox: 'fill-box', transformOrigin: 'center',
            }}
          />
          {/* Rotation is on a wrapper so the drip stays vertical */}
          <g transform={`rotate(${sp.rot})`}>
            <g
              className="wp-splat-body"
              fill={sp.color}
              opacity={dark ? .82 : .9}
              style={{
                animation: `splatBody ${sp.cyc}s linear ${sp.delay}s infinite`,
                transformBox: 'fill-box', transformOrigin: 'center',
              }}
            >
              <path d={sp.path} />
              {sp.satellites.map((d, k) => (
                <circle key={k} cx={d.x.toFixed(1)} cy={d.y.toFixed(1)} r={d.r.toFixed(1)} />
              ))}
            </g>
          </g>
          {sp.drip && (
            <g
              className="wp-splat-drip"
              fill={sp.color} opacity={dark ? .8 : .88}
              style={{
                animation: `splatDrip ${sp.cyc}s linear ${sp.delay}s infinite`,
                transformBox: 'fill-box', transformOrigin: 'center top',
              }}
            >
              <rect x="-3.5" y="12" width="7" height="82" rx="3.5" />
              <circle cx="0" cy="98" r="6" />
            </g>
          )}
          {/* Outer element moves horizontally, inner does the arc */}
          {sp.ejecta.map((d, k) => (
            <g
              key={k}
              className="wp-splat-ejx"
              style={{
                animation: `splatEjX ${sp.cyc}s linear ${sp.delay}s infinite`,
                ['--ex' as string]: `${d.ex.toFixed(0)}px`,
              } as React.CSSProperties}
            >
              <circle
                className="wp-splat-ejy"
                r={d.r.toFixed(1)} fill={sp.color} opacity="0"
                style={{
                  animation: `splatEjY ${sp.cyc}s linear ${sp.delay}s infinite`,
                  ['--up' as string]: `${d.up.toFixed(0)}px`,
                  ['--down' as string]: `${d.down.toFixed(0)}px`,
                } as React.CSSProperties}
              />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

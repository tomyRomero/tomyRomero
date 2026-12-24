// Icons for the apps that have no artwork file. Callers pass an id prefix, since
// the Dock and Applications can show the same one at once.

export const APP_BG: Record<string, string> = {
  photos:     'linear-gradient(160deg,#ffffff 0%,#f4f4f7 60%,#e6e6ec 100%)',
  weather:    'linear-gradient(160deg,#5cb8ff 0%,#2a86e8 55%,#1766cc 100%)',
  sketch:     'linear-gradient(160deg,#ffffff 0%,#f4f5fa 58%,#e5e7f0 100%)',
  terminal:   'linear-gradient(160deg,#2c2f36 0%,#17191f 55%,#0c0e12 100%)',
};

// Photos: the petals use multiply blending
const PETALS = ['#f5a13a', '#f6d046', '#b3d24a', '#5cbf73', '#40a7d9', '#5a72d6', '#9c5ac8', '#ea5470'];

// `k` scales the artwork with the tile (1 = the dock's 64px tile)
export function appGlyph(id: string, p: string, k = 1): React.ReactNode {
  switch (id) {
    case 'photos': return (
      <svg width={Math.round(46 * k)} height={Math.round(46 * k)} viewBox="0 0 32 32" aria-hidden="true">
        {PETALS.map((c, i) => (
          <ellipse key={c} cx="16" cy="9.6" rx="3.9" ry="6.2" fill={c} fillOpacity=".86"
            transform={`rotate(${i * 45} 16 16)`} style={{ mixBlendMode: 'multiply' }} />
        ))}
      </svg>
    );
    case 'weather': return (
      <svg width={Math.round(42 * k)} height={Math.round(42 * k)} viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="12" cy="12.5" r="6.2" fill="#ffd60a" />
        <g fill="#fff">
          <circle cx="13" cy="20.6" r="4.4" /><circle cx="18.6" cy="17.6" r="5.8" /><circle cx="23.6" cy="21.2" r="3.9" />
          <rect x="13" y="19.6" width="10.6" height="5.5" />
        </g>
      </svg>
    );
    case 'sketch': return (
      <svg width={Math.round(42 * k)} height={Math.round(42 * k)} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={`${p}-sk-sw`} x1="4" y1="24" x2="28" y2="11" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#0A84FF" />
            <stop offset=".42" stopColor="#AF52DE" />
            <stop offset=".75" stopColor="#FF375F" />
            <stop offset="1" stopColor="#FF9F0A" />
          </linearGradient>
          <linearGradient id={`${p}-sk-pen`} x1="12" y1="18" x2="26" y2="4" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#d8dce6" />
          </linearGradient>
        </defs>
        <path
          d="M4.5 23.2c3.2-5.4 7.8-6.4 11.8-4.2 4 2.2 7.6 1.5 11.2-3.4"
          stroke={`url(#${p}-sk-sw)`}
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        <g transform="rotate(45 18.5 13.5)">
          <rect x="16.2" y="2.6" width="4.6" height="17.2" rx="2.3" fill={`url(#${p}-sk-pen)`} stroke="rgba(29,29,31,.18)" strokeWidth=".7" />
          <rect x="16.2" y="16.4" width="4.6" height="2" fill="#9ca3af" />
          <path d="M16.4 19.6h4.2l-2.1 4.4-2.1-4.4Z" fill="#0A84FF" />
        </g>
      </svg>
    );
    case 'terminal': return (
      <svg width={Math.round(38 * k)} height={Math.round(38 * k)} viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id={`${p}-tm-bg`} x1="16" y1="4" x2="16" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#1b1e25" />
            <stop offset="1" stopColor="#0e1014" />
          </linearGradient>
        </defs>
        <rect x="2.5" y="4.5" width="27" height="23" rx="4.5" fill={`url(#${p}-tm-bg)`} stroke="rgba(255,255,255,.24)" strokeWidth="1.2" />
        <path d="M7.5 11.5 13.2 16 7.5 20.5" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="15.8" y="18.6" width="8.5" height="2.6" rx="1.2" fill="#34d399" />
      </svg>
    );
    default: return null;
  }
}

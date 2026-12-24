import { useId } from 'react';
import type { SkillName } from '@/constants';

// An app icon for each skill in constants, drawn in a 64 by 64 box

type Art = { from: string; to: string; art: React.ReactNode };

const Word = ({ x = 32, y, size, fill = '#fff', weight = 750, children }: {
  x?: number; y: number; size: number; fill?: string; weight?: number; children: string;
}) => (
  <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor="middle" letterSpacing={-1}>{children}</text>
);

const Line = ({ d, w = 5, c = '#fff', opacity }: { d: string; w?: number; c?: string; opacity?: number }) => (
  <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} />
);

const Atom = ({ c, w, scale = 1 }: { c: string; w: number; scale?: number }) => (
  <g transform={`translate(32 32) scale(${scale})`} fill="none" stroke={c} strokeWidth={w}>
    <circle r="4.4" fill={c} stroke="none" />
    {[0, 60, 120].map(a => <ellipse key={a} rx="22" ry="8.4" transform={`rotate(${a})`} />)}
  </g>
);

function Loop() {
  const id = useId().replace(/:/g, '');
  return (
    <>
      <linearGradient id={id} x1="8" x2="56" y1="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop stopColor="#12b76a" /><stop offset="1" stopColor="#2563eb" />
      </linearGradient>
      <Line w={5.6} c={`url(#${id})`} d="M32 32c-5-7-9-10-13.5-10a10 10 0 0 0 0 20c4.5 0 8.5-3 13.5-10s9-10 13.5-10a10 10 0 0 1 0 20c-4.5 0-8.5-3-13.5-10z" />
    </>
  );
}

const ART: Record<SkillName, Art> = {
  'C#': { from: '#a873f5', to: '#5a23b0', art: <Word x={31.5} y={43} size={31}>C#</Word> },
  'JavaScript/TypeScript': {
    from: '#ffe75a', to: '#f2cf0b',
    art: <>
      <path d="M64 0v64H0z" fill="#2f74c0" />
      <Word x={19.5} y={27} size={20} weight={800} fill="#1d1d1f">JS</Word>
      <Word x={45} y={54} size={20} weight={800}>TS</Word>
    </>,
  },
  'SQL': {
    from: '#33cfe0', to: '#057f94',
    art: <>
      <rect x="11" y="13" width="42" height="11" rx="3.5" fill="#fff" />
      <Line w={3.2} d="M11 30h42M11 30v17a4 4 0 0 0 4 4h34a4 4 0 0 0 4-4V30M11 40.5h42M25 30v21" />
    </>,
  },
  'HTML/CSS': {
    from: '#ff7a45', to: '#e8431c',
    art: <>
      <path d="M64 0v64H32V0z" fill="#2a78ec" />
      <Line w={5.4} d="M23 20 11.5 32 23 44M41 20l11.5 12L41 44" />
      <Line w={4.6} d="M36 16 28 48" />
    </>,
  },

  'ASP.NET Core': { from: '#7d5cff', to: '#4420c4', art: <Word x={31} y={40} size={22.5}>.NET</Word> },
  'REST APIs': { from: '#3fdc85', to: '#0a9a52', art: <Line d="M14 24h34M39 14l10 10-10 10M50 41H16M25 31 15 41l10 10" /> },
  'API Design': {
    from: '#ffffff', to: '#e4e9f3',
    art: <>
      <Line w={4.6} c="#1f66d6" d="M22 14c-6 0-7 3-7 7v4c0 4-2 6-5 7 3 1 5 3 5 7v4c0 4 1 7 7 7M42 14c6 0 7 3 7 7v4c0 4 2 6 5 7-3 1-5 3-5 7v4c0 4-1 7-7 7" />
      <circle cx="24" cy="32" r="3.3" fill="#ff4d4d" />
      <circle cx="32" cy="32" r="3.3" fill="#ffb300" />
      <circle cx="40" cy="32" r="3.3" fill="#1fb866" />
    </>,
  },
  'Entity Framework': {
    from: '#ff74b1', to: '#c11d6c',
    art: <>
      <rect x="9" y="19" width="19" height="26" rx="4.5" fill="#fff" />
      <Line w={2.6} c="#d5307f" d="M13.5 27h10M13.5 32.5h10M13.5 38h6" />
      <Line w={4} d="M30 32h7" />
      <path d="M39 22v20c0 2.5 3.6 4 8 4s8-1.5 8-4V22" fill="#fff" />
      <ellipse cx="47" cy="22" rx="8" ry="3.6" fill="#ffd3e6" />
    </>,
  },
  'LINQ': {
    from: '#3a4256', to: '#12151d',
    art: <>
      <Line c="#8be9fd" d="M12 25h15M12 38h15" />
      <Line w={5.4} c="#ffd166" d="M36 20l15 11.5L36 43" />
    </>,
  },
  'SignalR': {
    from: '#63c1ff', to: '#0b63e2',
    art: <>
      <circle cx="32" cy="32" r="5.5" fill="#fff" />
      <Line w={4.4} d="M22 22a14 14 0 0 0 0 20M42 22a14 14 0 0 1 0 20" />
      <Line w={4.4} opacity={.6} d="M14.5 14.5a24.7 24.7 0 0 0 0 35M49.5 14.5a24.7 24.7 0 0 1 0 35" />
    </>,
  },
  'Authentication': {
    from: '#ffd860', to: '#ee9400',
    art: <>
      <Line w={5.2} d="M22 30v-7a10 10 0 0 1 20 0v7" />
      <rect x="15" y="28" width="34" height="25" rx="6" fill="#fff" />
      <circle cx="32" cy="38.5" r="3.6" fill="#e08a00" />
      <Line w={3.4} c="#e08a00" d="M32 39v6.5" />
    </>,
  },

  'React': { from: '#2b303b', to: '#12141a', art: <Atom c="#61dafb" w={3.1} /> },
  'React Native': {
    from: '#74def6', to: '#1787ad',
    art: <>
      <rect x="18" y="8" width="28" height="48" rx="7" fill="#fff" />
      <Line w={2.4} c="#9cc" d="M28 13h8" />
      <Atom c="#1590b8" w={3.8} scale={.5} />
    </>,
  },
  'Next.js': {
    from: '#ffffff', to: '#e5e6eb',
    art: <>
      <circle cx="32" cy="32" r="21.5" fill="#0b0b0c" />
      <Line w={4} d="M25 42V22l17 23M40 22v12" />
    </>,
  },
  'TanStack Query': {
    from: '#ffc65a', to: '#f23d5e',
    art: <>
      <circle cx="32" cy="35" r="16.5" fill="#fff4cf" />
      <path d="M13 38h38M15 43.5h34M19 49h26" stroke="#f4576a" strokeWidth="2.6" />
      <path d="M0 54h64v10H0z" fill="#7a1440" opacity=".85" />
      <path d="M46 55c1-11 0-19-4-26" stroke="#5a0f33" strokeWidth="3" fill="none" />
      <path d="M42 29c-8-4-13-1-15 4 5-3 9-4 15-4zm0 0c-3-7-9-8-14-6 6 1 9 2 14 6zm0 0c1-8 7-10 12-8-5 1-8 3-12 8zm0 0c8-3 13 1 14 6-4-4-8-6-14-6z" fill="#5a0f33" />
    </>,
  },
  'Tailwind CSS': {
    from: '#ffffff', to: '#dff6fb',
    art: <path transform="translate(9 18.5) scale(.852)" fill="#0bb3d2" d="M27 0c-7.2 0-11.7 3.6-13.5 10.8 2.7-3.6 5.85-4.95 9.45-4.05 2.054.513 3.522 2.004 5.147 3.653C30.744 13.09 33.808 16.2 40.5 16.2c7.2 0 11.7-3.6 13.5-10.8-2.7 3.6-5.85 4.95-9.45 4.05-2.054-.513-3.522-2.004-5.147-3.653C36.756 3.11 33.692 0 27 0zM13.5 16.2C6.3 16.2 1.8 19.8 0 27c2.7-3.6 5.85-4.95 9.45-4.05 2.054.514 3.522 2.004 5.147 3.653C17.244 29.29 20.308 32.4 27 32.4c7.2 0 11.7-3.6 13.5-10.8-2.7 3.6-5.85 4.95-9.45 4.05-2.054-.513-3.522-2.004-5.147-3.653C23.256 19.31 20.192 16.2 13.5 16.2z" />,
  },
  'Accessibility': {
    from: '#4fabff', to: '#0757d8',
    art: <>
      <circle cx="32" cy="32" r="21" fill="none" stroke="#fff" strokeWidth="3.6" />
      <circle cx="32" cy="20.5" r="3.9" fill="#fff" />
      <Line w={4} d="M20.5 27.5 32 29.5l11.5-2M32 29.5V36l-5 10M32 36l5 10" />
    </>,
  },

  'SQL Server': {
    from: '#ffffff', to: '#e2e4ec',
    art: <>
      <path d="M14 17v30c0 4.4 8 8 18 8s18-3.6 18-8V17z" fill="#d3222a" />
      <path d="M14 27c0 4.4 8 8 18 8s18-3.6 18-8M14 37c0 4.4 8 8 18 8s18-3.6 18-8" fill="none" stroke="#fff" strokeWidth="2.8" />
      <ellipse cx="32" cy="17" rx="18" ry="8" fill="#f4666b" />
    </>,
  },
  'T-SQL': {
    from: '#f0595f', to: '#9d1119',
    art: <>
      <Word x={17} y={42} size={31}>T</Word>
      <Word x={42} y={42} size={18}>SQL</Word>
    </>,
  },
  'Database Design': {
    from: '#4fdcae', to: '#07875f',
    art: <>
      <Line w={3.6} d="M26 20h10a6 6 0 0 1 6 6v4M20 28v8a6 6 0 0 0 6 6h7" />
      <rect x="9" y="11" width="19" height="18" rx="4" fill="#fff" />
      <rect x="34" y="29" width="21" height="22" rx="4" fill="#fff" />
      <Line w={2.5} c="#0a9068" d="M13 17.5h11M13 23h7M38.5 36h12M38.5 41h12M38.5 46h7" />
    </>,
  },
  'Azure': {
    from: '#ffffff', to: '#deebfb',
    art: <>
      <path d="M25.5 11h11.8L24.8 50.3A3.8 3.8 0 0 1 21.2 53h-9.3a3 3 0 0 1-2.8-4z" fill="#0f6cbd" />
      <path d="M41 38.5H23l12.3 13a4 4 0 0 0 2.9 1.5H53z" fill="#1e88e5" />
      <path d="M37.3 11a3.5 3.5 0 0 1 3.3 2.4L52.9 49a3 3 0 0 1-2.8 4H37.9a3 3 0 0 0 2.7-4L28.3 13.4A3.5 3.5 0 0 0 25.5 11z" fill="#3fb4f4" />
    </>,
  },
  'AWS': {
    from: '#33415a', to: '#111827',
    art: <>
      <Word y={36} size={24}>aws</Word>
      <Line w={3.8} c="#ff9900" d="M14 43c11 7.5 25 7.5 35 1" />
      <Line w={3.4} c="#ff9900" d="M45 42l5.2 1-1.7 5" />
    </>,
  },

  'Git': {
    from: '#ff7d57', to: '#dc3512',
    art: <>
      <Line w={4.6} d="M22 18v28M22 34c0-7 4-8 10-8s10-2 10-6" />
      <circle cx="22" cy="15" r="6" fill="#fff" />
      <circle cx="22" cy="49" r="6" fill="#fff" />
      <circle cx="42" cy="17" r="6" fill="#fff" />
    </>,
  },
  'Docker': {
    from: '#52b4ff', to: '#0a63cf',
    art: <g fill="#fff">
      {[[15, 27], [23, 27], [31, 27], [23, 19], [31, 19], [31, 11]].map(([x, y]) => <rect key={`${x} ${y}`} x={x} y={y} width="6.6" height="6.6" rx="1.3" />)}
      <path d="M8 36h40c3 0 5.5-1.5 6.5-4 1.5.5 3 1.5 3.5 3-1 3.5-4.5 5-8 5-4 9-11.5 13.5-22 13.5C16 53.5 8.5 47 8 36z" />
    </g>,
  },
  'CI/CD': { from: '#ffffff', to: '#e6e9f0', art: <Loop /> },
  'Unit Testing': { from: '#5be07a', to: '#0f8f3d', art: <Line w={7} d="M16 33l11 11 21-23" /> },
  'Integration Testing': {
    from: '#94a2ff', to: '#3644d6',
    art: <>
      <rect x="10" y="10" width="29" height="29" rx="7" fill="#fff" opacity=".55" />
      <rect x="23" y="23" width="31" height="31" rx="7" fill="#fff" />
      <Line w={4.6} c="#3e4ddb" d="M31 39l5.5 5.5L47 33" />
    </>,
  },
  'xUnit': {
    from: '#6b7890', to: '#2a3140',
    art: <>
      <Line c="#8fdcff" d="M14 23l15 19M29 23 14 42" />
      <Line d="M37 23v12a7 7 0 0 0 14 0V23" />
    </>,
  },
};

export default function SkillBadge({ name, size }: { name: SkillName; size: number }) {
  const { from, to, art } = ART[name];
  return (
    <svg
      width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"
      style={{
        display: 'block', flexShrink: 0, overflow: 'hidden', borderRadius: '23%', fontFamily: 'inherit',
        background: `linear-gradient(170deg, ${from}, ${to})`, boxShadow: '0 .04em .3em rgba(0,0,0,.18)', fontSize: size * .4,
      }}
    >
      {art}
      <rect x=".5" y=".5" width="63" height="63" rx="14.2" fill="none" stroke="rgba(0,0,0,.13)" />
    </svg>
  );
}

import { hueOf } from '@/components/projectColors';

const FONT = { md: 24, lg: 34 };

// Fills its (position: relative) parent, for a project with no screenshot
export default function ProjectCover({ title, dark, size = 'md' }: { title: string; dark: boolean; size?: keyof typeof FONT }) {
  const hue = hueOf(title);
  const dot = dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.05)';
  return (
    <div aria-hidden="true" style={{
      position: 'absolute', inset: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: dark
        ? `radial-gradient(120% 100% at 15% 0%, hsl(${hue} 42% 26%), hsl(${(hue + 40) % 360} 34% 13%))`
        : `radial-gradient(120% 100% at 15% 0%, hsl(${hue} 80% 94%), hsl(${(hue + 40) % 360} 55% 84%))`,
    }}>
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `radial-gradient(${dot} 1px, transparent 1px)`,
        backgroundSize: '14px 14px',
      }} />
      <span style={{
        position: 'relative', padding: '0 12%', textAlign: 'center',
        fontSize: FONT[size], fontWeight: 600, letterSpacing: '-.02em', lineHeight: 1.1,
        color: dark ? 'rgba(255,255,255,.92)' : `hsl(${hue} 40% 22%)`,
      }}>
        {title}
      </span>
    </div>
  );
}

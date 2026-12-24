import { useState } from 'react';
import { MoonIcon, SunIcon } from '@/components/mac/Icons';
import { ChevronLeft } from '@/components/mac/Native';
import type { AppId } from './Home';
import { T } from '@/components/mac/tokens';

export default function Screen({ id, title, dark, setDark, hidden, scrollRef, onHome, children }: {
  id: AppId; title: string; dark: boolean; setDark: (v: boolean) => void; hidden: boolean;
  scrollRef: (el: HTMLDivElement | null) => void; onHome: () => void; children: React.ReactNode;
}) {
  const tk = T(dark);
  const [tucked, setTucked] = useState(false);
  return (
    <section id={`m-${id}`} aria-label={title} style={{ position: 'absolute', inset: 0, display: hidden ? 'none' : 'block' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, paddingTop: 'env(safe-area-inset-top, 0px)', pointerEvents: 'none' }}>
        <div aria-hidden="true" style={{
          position: 'absolute', inset: 0,
          background: dark ? 'rgba(22,22,24,.82)' : 'rgba(250,250,252,.82)',
          backdropFilter: 'blur(24px) saturate(1.8)', WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
          borderBottom: `.5px solid ${dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)'}`,
          opacity: tucked ? 1 : 0, transition: 'opacity .18s ease',
        }} />
        <div style={{ position: 'relative', height: 44, display: 'flex', alignItems: 'center' }}>
          <HomeButton onClick={onHome} color={tk.accent} />
          <div aria-hidden="true" style={{
            position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: 16, fontWeight: 600, whiteSpace: 'nowrap',
            opacity: tucked ? 1 : 0, transition: 'opacity .18s ease',
          }}>
            {title}
          </div>
        </div>
      </div>
      <div
        ref={scrollRef}
        onScroll={e => { const t = e.currentTarget.scrollTop > 44; if (t !== tucked) setTucked(t); }}
        style={{
          position: 'absolute', inset: 0, overflowY: 'auto', overscrollBehavior: 'contain',
          paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
          <div style={{ padding: 'calc(46px + env(safe-area-inset-top, 0px)) 20px 0', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <h2 style={{ flex: 1, fontSize: 34, fontWeight: 700, letterSpacing: '-.8px', lineHeight: 1.15 }}>{title}</h2>
            <ThemeButton dark={dark} setDark={setDark} tint={tk.label2} />
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}

export function HomeButton({ onClick, color, onReady }: { onClick: () => void; color: string; onReady?: () => void }) {
  return (
    <button ref={el => { if (el) onReady?.(); }} data-home="" onClick={onClick} className="m-press" style={{
      pointerEvents: 'auto', height: 44, marginLeft: 2, padding: '0 10px 0 6px',
      borderRadius: 17, display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 17, color,
      background: 'transparent',
      transition: 'color .18s ease, background .18s ease',
    }}>
      <ChevronLeft s={21} />Home
    </button>
  );
}

function ThemeButton({ dark, setDark, tint: color }: { dark: boolean; setDark: (v: boolean) => void; tint: string }) {
  return (
    <button
      onClick={() => setDark(!dark)}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      style={{
        width: 44, height: 44, marginTop: 0, flexShrink: 0, borderRadius: '50%', color,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.05)',
      }}
    >
      {dark ? <SunIcon s={17} /> : <MoonIcon s={17} />}
    </button>
  );
}

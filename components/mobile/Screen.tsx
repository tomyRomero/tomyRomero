import { useState } from 'react';
import { MoonIcon, SunIcon } from '@/components/mac/Icons';
import { ChevronLeft } from '@/components/mac/Native';
import { T } from '@/components/mac/tokens';

export default function Screen({ title, dark, setDark, scrollRef, onHome, children }: {
  title: string; dark: boolean; setDark: (v: boolean) => void;
  scrollRef: (el: HTMLDivElement | null) => void; onHome: () => void; children: React.ReactNode;
}) {
  const { tucked, onScroll } = useTuck(44);
  return (
    <>
      <Bar title={title} tucked={tucked} dark={dark}><HomeButton onClick={onHome} color={T(dark).accent} /></Bar>
      <div
        ref={scrollRef}
        onScroll={onScroll}
        style={{
          position: 'absolute', inset: 0, overflowY: 'auto', overscrollBehavior: 'contain',
          paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
          <div style={{ padding: 'calc(46px + env(safe-area-inset-top, 0px)) 20px 0' }}><Heading title={title} dark={dark} setDark={setDark} /></div>
          {children}
        </div>
      </div>
    </>
  );
}

// An app's large title, and the light switch across from it
export function Heading({ title, dark, setDark }: { title: string; dark: boolean; setDark: (v: boolean) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
      <h2 style={{ flex: 1, minWidth: 0, fontSize: 34, fontWeight: 700, letterSpacing: '-.8px', lineHeight: 1.15 }}>{title}</h2>
      <ThemeButton dark={dark} setDark={setDark} />
    </div>
  );
}

// Whether the title has scrolled up out of view, by when the bar takes it
export function useTuck(past: number) {
  const [tucked, setTucked] = useState(false);
  return { tucked, onScroll: (e: React.UIEvent) => setTucked(e.currentTarget.scrollTop > past) };
}

// The top of every app on the phone. The children are the way back, and what
// stands across from it.
export function Bar({ title, tucked, dark, children }: { title: string; tucked: boolean; dark: boolean; children: React.ReactNode }) {
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, paddingTop: 'env(safe-area-inset-top, 0px)', pointerEvents: 'none' }}>
      <div aria-hidden="true" style={{
        position: 'absolute', inset: 0,
        background: dark ? 'rgba(22,22,24,.82)' : 'rgba(250,250,252,.82)',
        backdropFilter: 'blur(24px) saturate(1.8)', WebkitBackdropFilter: 'blur(24px) saturate(1.8)',
        borderBottom: `.5px solid ${dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)'}`,
        opacity: tucked ? 1 : 0, transition: 'opacity .18s ease',
      }} />
      <div style={{ position: 'relative', height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {children}
        <div aria-hidden="true" style={{
          position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: 'min(16px, 4.4vw)', fontWeight: 600, whiteSpace: 'nowrap',
          opacity: tucked ? 1 : 0, transition: 'opacity .18s ease',
        }}>
          {title}
        </div>
      </div>
    </div>
  );
}

export const BarEnd = ({ children }: { children: React.ReactNode }) => <span style={{ display: 'flex', marginRight: 11, pointerEvents: 'auto' }}>{children}</span>;

// to: another app, when this one was opened from inside it
export function HomeButton({ onClick, color, onReady, to = 'Home' }: { onClick: () => void; color: string; onReady?: () => void; to?: string }) {
  return (
    <button ref={el => { if (el) onReady?.(); }} data-home="" onClick={onClick} className="m-press" style={{
      pointerEvents: 'auto', height: 44, marginLeft: 2, padding: '0 10px 0 6px',
      borderRadius: 17, display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 17, color,
      background: 'transparent',
      transition: 'color .18s ease, background .18s ease',
    }}>
      <ChevronLeft s={21} />{to}
    </button>
  );
}

// small: in a bar, where it is as tall as the bar for a finger and smaller to the eye
export function ThemeButton({ dark, setDark, small = false }: { dark: boolean; setDark: (v: boolean) => void; small?: boolean }) {
  return (
    <button
      onClick={() => setDark(!dark)}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      style={{
        width: 44, height: 44, padding: small ? 5 : 0, flexShrink: 0, borderRadius: '50%', color: T(dark).label2,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        backgroundColor: dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.05)', backgroundClip: small ? 'content-box' : undefined,
      }}
    >
      {dark ? <SunIcon s={17} /> : <MoonIcon s={17} />}
    </button>
  );
}

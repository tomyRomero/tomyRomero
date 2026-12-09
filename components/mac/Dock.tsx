'use client';
import { useState, useEffect, useRef } from 'react';
import { T } from './tokens';
import type { Win, WinAction } from './winTypes';
import { requestResume } from './ResumeDialog';
import { APP_BG, appGlyph } from './appIcons';

// Icons
const ICONS: Record<string, React.ReactNode> = Object.fromEntries(
  ['about', 'projects', 'experience', 'skills', 'contact', 'resume', 'photos', 'weather', 'sketch', 'terminal', 'apps']
    .map(id => [id, appGlyph(id, 'dk')]),
);
const POP_ICONS: Record<string, React.ReactNode> = Object.fromEntries(
  ['about', 'projects', 'experience', 'skills', 'contact', 'resume', 'photos', 'weather', 'sketch', 'terminal']
    .map(id => [id, appGlyph(id, 'ap', 0.78)]),
);

const TrashSVG = ({ hot }: { hot: boolean }) => {
  const body = hot ? 'rgba(255,230,80,.92)' : 'rgba(255,255,255,.88)';
  const line = hot ? 'rgba(220,38,38,.52)'  : 'rgba(90,100,130,.40)';
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <rect x="11" y="4" width="10" height="3.5" rx="1.75" fill={hot ? 'rgba(255,230,80,.80)' : 'rgba(255,255,255,.70)'} />
      <rect x="5"  y="7" width="22" height="2.8" rx="1.4"  fill={body} />
      <path d="M8 9.8h16l-2 18H10L8 9.8z" fill={body} />
      <line x1="16"   y1="12.5" x2="16"   y2="24.5" stroke={line} strokeWidth="1.6" strokeLinecap="round" />
      <line x1="12.5" y1="12.5" x2="13"   y2="24.5" stroke={line} strokeWidth="1.6" strokeLinecap="round" />
      <line x1="19.5" y1="12.5" x2="19"   y2="24.5" stroke={line} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
};

// Tile colors
const TRASH_BG = 'linear-gradient(160deg, rgba(88,96,112,.94) 0%, rgba(42,46,58,.96) 100%)';

const DOCK_ITEMS = [
  { id: 'about',      label: 'About Me',   bg: APP_BG.about,      glow: 'rgba(46,125,233,.48)' },
  { id: 'projects',   label: 'Projects',   bg: APP_BG.projects,   glow: 'rgba(42,174,79,.44)'  },
  { id: 'experience', label: 'Experience', bg: APP_BG.experience, glow: 'rgba(138,66,216,.44)' },
  { id: 'skills',     label: 'Skills',     bg: APP_BG.skills,     glow: 'rgba(40,46,58,.55)'   },
  { id: 'contact',    label: 'Contact',    bg: APP_BG.contact,    glow: 'rgba(232,64,79,.44)'  },
  { id: 'resume',     label: 'Resume',     bg: APP_BG.resume,     glow: 'rgba(232,67,42,.44)'  },
];

// Extra apps launched from the Applications stack, widgets, or Spotlight.
// Shown in the Recent / Running dock section between dividers.
const EXTRA_APPS = [
  { id: 'sketch',   label: 'Sketch',   sub: 'Draw',    bg: APP_BG.sketch,   glow: 'rgba(175,82,222,.36)' },
  { id: 'terminal', label: 'Terminal', sub: 'Shell',   bg: APP_BG.terminal, glow: 'rgba(52,211,153,.36)' },
  { id: 'photos',   label: 'Photos',   sub: 'Gallery', bg: APP_BG.photos,   glow: 'rgba(140,110,220,.36)' },
  { id: 'weather',  label: 'Weather',  sub: 'Ocala',   bg: APP_BG.weather,  glow: 'rgba(42,134,232,.44)' },
];

const BASE = 64;

type CtxEntry =
  | { sep: true }
  | { header: string }
  | { label: string; action: () => void; danger?: boolean; disabled?: boolean };

type CtxState = {
  id: string;
  anchorX: number;
  items: CtxEntry[];
};

// Magnification is a smooth function of cursor distance
function magnify(mx: number | null, el: HTMLElement | null) {
  if (mx === null || !el) return { scale: 1, lift: 0 };
  const r = el.getBoundingClientRect();
  const d = Math.abs(mx - (r.left + r.width / 2));
  const t = Math.max(0, 1 - d / 150);
  const e = t * t * (3 - 2 * t); // smoothstep
  return { scale: 1 + 0.30 * e, lift: -11 * e };
}

// Module scope so the icon keeps its identity across renders
function IconBtn({
  id, label, bg, glow, idx, mx, sz = BASE,
  wins, hovIdx, setHovIdx, dark, tk, onClick, onContextMenu, menuOpen,
}: {
  id: string; label: string; bg: string; glow: string; idx: number; mx: number | null; sz?: number;
  wins: Win[]; hovIdx: number | null; setHovIdx: React.Dispatch<React.SetStateAction<number | null>>;
  dark: boolean; tk: ReturnType<typeof T>; onClick: (id: string) => void;
  onContextMenu: (e: React.MouseEvent, el: HTMLElement | null) => void;
  menuOpen: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const w      = wins.find(x => x.id === id);
  const isOpen = w?.isOpen || w?.isMin;
  const isH    = hovIdx === idx && !menuOpen;
  const r      = Math.round(sz * 0.225);
  const { scale, lift } = menuOpen ? { scale: 1, lift: 0 } : magnify(mx, wrapRef.current);

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'relative', display: 'flex', flexDirection: 'column',
        alignItems: 'center', width: sz, flexShrink: 0,
      }}
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHovIdx(idx); }}
      onPointerLeave={() => setHovIdx(null)}
      onContextMenu={e => onContextMenu(e, wrapRef.current)}
    >
      {isH && (
        <div style={{
          position: 'absolute', bottom: Math.round(sz * 1.3) + 20, left: '50%',
          transform: 'translateX(-50%)',
          padding: '5px 12px', borderRadius: 8,
          background: dark ? 'rgba(12,13,17,.96)' : 'rgba(10,11,14,.93)',
          color: '#f2f3f6', fontSize: 12, fontWeight: 500,
          whiteSpace: 'nowrap', fontFamily: 'var(--font-sans),sans-serif',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255,255,255,.10)',
          boxShadow: '0 4px 18px rgba(0,0,0,.44)',
          animation: 'fadeIn .12s ease', pointerEvents: 'none', zIndex: 2,
        }}>
          {label}
          <div style={{
            position: 'absolute', bottom: -5, left: '50%', transform: 'translateX(-50%)',
            borderLeft: '5px solid transparent', borderRight: '5px solid transparent',
            borderTop: `5px solid ${dark ? 'rgba(12,13,17,.96)' : 'rgba(10,11,14,.93)'}`,
          }} />
        </div>
      )}

      <button
        type="button"
        data-dock-id={id}
        onClick={() => onClick(id)}
        onFocus={() => setHovIdx(idx)}
        onBlur={() => setHovIdx(cur => (cur === idx ? null : cur))}
        aria-label={id === 'resume' ? 'Download Resume' : `Open ${label}`}
        style={{
          width: sz, height: sz, borderRadius: r,
          background: bg,
          border: '1px solid rgba(255,255,255,.16)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transform: `scale(${scale}) translateY(${lift}px)`,
          transformOrigin: 'bottom center',
          transition: mx !== null && !menuOpen
            ? 'transform .08s linear, box-shadow .18s ease'
            : 'transform .30s cubic-bezier(.22,1,.36,1), box-shadow .18s ease',
          boxShadow: isH
            ? `0 16px 44px ${glow}, 0 4px 14px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.28)`
            : `0 4px 12px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.20)`,
          cursor: 'pointer',
          position: 'relative', overflow: 'hidden',
        }}
      >
        <div style={{
          position: 'absolute', top: 0, left: '-6%', right: '6%', height: '54%',
          background: 'linear-gradient(170deg,rgba(255,255,255,.30) 0%,rgba(255,255,255,.08) 50%,transparent 100%)',
          borderRadius: `${r}px ${r}px 0 0`,
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0, height: '28%',
          background: 'linear-gradient(0deg,rgba(0,0,0,.22) 0%,transparent 100%)',
          borderRadius: `0 0 ${r}px ${r}px`,
          pointerEvents: 'none',
        }} />
        {ICONS[id]}
      </button>

      <div style={{
        width: 4, height: 4, borderRadius: '50%', marginTop: 5,
        background: isOpen ? tk.accent : 'transparent',
        opacity: isOpen ? 1 : 0, transition: 'opacity .2s', flexShrink: 0,
      }} />
    </div>
  );
}

interface Props {
  wins: Win[];
  dark: boolean;
  dispatch: React.Dispatch<WinAction>;
  recentApps: string[];
  onRemoveRecent: (id: string) => void;
  onClearRecent: () => void;
}

export default function Dock({ wins, dark, dispatch, recentApps, onRemoveRecent, onClearRecent }: Props) {
  const tk = T(dark);
  const [hovIdx, setHovIdx]     = useState<number | null>(null);
  const [mx, setMx]             = useState<number | null>(null);
  const [trHov, setTrHov]       = useState(false);
  const [trTarget, setTrTarget] = useState(false);
  const [trAnim, setTrAnim]     = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [appsHov, setAppsHov]   = useState(false);
  const [ctx, setCtx]           = useState<CtxState | null>(null);
  const [ctxHov, setCtxHov]     = useState<number | null>(null);
  const [vw, setVw]             = useState(1280);
  const trashRef = useRef<HTMLDivElement>(null);
  const appsRef  = useRef<HTMLDivElement>(null);
  const ctxRef   = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setVw(window.innerWidth);
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ near: boolean }>;
      setTrTarget(ce.detail.near);
    };
    window.addEventListener('winNearDock', handler);
    return () => window.removeEventListener('winNearDock', handler);
  }, []);

  // Shake the trash when a window is dropped on it
  useEffect(() => {
    let t = 0;
    const onShake = () => {
      clearTimeout(t);
      setTrAnim(true);
      t = window.setTimeout(() => setTrAnim(false), 560);
    };
    window.addEventListener('dockTrashShake', onShake);
    return () => {
      clearTimeout(t);
      window.removeEventListener('dockTrashShake', onShake);
    };
  }, []);

  // Close the Applications popover or right-click menu on outside press or Escape
  useEffect(() => {
    if (!appsOpen && !ctx) return;
    const onOutside = (e: Event) => {
      const target = e.target as Node;
      if (appsOpen && appsRef.current && !appsRef.current.contains(target)) setAppsOpen(false);
      if (ctx && ctxRef.current && !ctxRef.current.contains(target)) setCtx(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setAppsOpen(false); setCtx(null); }
    };
    document.addEventListener('mousedown', onOutside, true);
    document.addEventListener('touchstart', onOutside, true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside, true);
      document.removeEventListener('touchstart', onOutside, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [appsOpen, ctx]);

  const click = (id: string) => {
    setAppsOpen(false);
    setCtx(null);
    if (id === 'resume') { requestResume(); return; }
    const w = wins.find(x => x.id === id);
    if (!w) return;
    if (w.isMin) dispatch({ type: 'RESTORE', id });
    else if (w.isOpen) dispatch({ type: 'FOCUS', id });
    else dispatch({ type: 'OPEN', id });
  };

  const openContextMenu = (e: React.MouseEvent, id: string, anchorEl: HTMLElement | null, isExtra = false) => {
    e.preventDefault();
    e.stopPropagation();
    setAppsOpen(false);
    setHovIdx(null);
    setAppsHov(false);
    setTrHov(false);
    setCtxHov(null);

    const rect = anchorEl?.getBoundingClientRect();
    const anchorX = rect ? rect.left + rect.width / 2 : e.clientX;
    const items: CtxEntry[] = [];

    if (id === 'resume') {
      items.push({ header: 'Resume' });
      items.push({ label: 'Open Resume Dialog', action: () => requestResume() });
    } else if (id === 'apps') {
      items.push({ header: 'Applications' });
      items.push({ label: 'Open Applications', action: () => setAppsOpen(true) });
      items.push({ sep: true });
      for (const a of EXTRA_APPS) {
        items.push({ label: `Open ${a.label}`, action: () => click(a.id) });
      }
      if (recentApps.length > 0) {
        items.push({ sep: true });
        items.push({ label: 'Clear Recent Apps', danger: true, action: () => onClearRecent() });
      }
    } else if (id === 'trash') {
      const openCount = wins.filter(w => w.isOpen).length;
      const visibleCount = wins.filter(w => w.isOpen && !w.isMin).length;
      items.push({ header: 'Trash & Windows' });
      items.push({ label: 'Arrange Open Windows', disabled: visibleCount < 2, action: () => dispatch({ type: 'ARRANGE' }) });
      items.push({ label: 'Minimize All Windows', disabled: visibleCount === 0, action: () => dispatch({ type: 'MIN_ALL' }) });
      items.push({ sep: true });
      items.push({ label: 'Close All Windows', danger: true, disabled: openCount === 0, action: () => dispatch({ type: 'CLOSE_ALL' }) });
    } else {
      const meta = [...DOCK_ITEMS, ...EXTRA_APPS].find(x => x.id === id);
      const w = wins.find(x => x.id === id);
      const isOpen = !!w?.isOpen;
      const isMin = !!w?.isMin;

      items.push({ header: meta?.label ?? id });
      if (isMin) {
        items.push({ label: 'Show', action: () => dispatch({ type: 'RESTORE', id }) });
        items.push({ label: 'Quit', action: () => dispatch({ type: 'CLOSE', id }) });
      } else if (isOpen) {
        items.push({ label: 'Bring to Front', action: () => dispatch({ type: 'FOCUS', id }) });
        items.push({ label: 'Minimize', action: () => dispatch({ type: 'MIN_DONE', id }) });
        items.push({ label: 'Quit', action: () => dispatch({ type: 'CLOSE', id }) });
      } else {
        items.push({ label: 'Open', action: () => dispatch({ type: 'OPEN', id }) });
      }

      if (isExtra) {
        items.push({ sep: true });
        items.push({ label: 'Remove from Dock', danger: true, action: () => onRemoveRecent(id) });
      }
    }

    setCtx({ id, anchorX, items });
  };

  // Running extra apps stay visible; closed recent apps fill up to 3 total slots
  const runningExtra = EXTRA_APPS.filter(item => wins.some(w => w.id === item.id && (w.isOpen || w.isMin)));
  const recentExtra = recentApps
    .map(id => EXTRA_APPS.find(a => a.id === id))
    .filter((a): a is (typeof EXTRA_APPS)[number] => !!a);
  const dockRecent: (typeof EXTRA_APPS)[number][] = [...runningExtra];
  for (const item of recentExtra) {
    if (dockRecent.length >= 3) break;
    if (!dockRecent.some(x => x.id === item.id)) dockRecent.push(item);
  }
  const divider = (
    <div style={{
      width: 1, height: 44, alignSelf: 'center', margin: '0 2px',
      background: dark
        ? 'linear-gradient(to bottom, transparent, rgba(255,255,255,.18), transparent)'
        : 'linear-gradient(to bottom, transparent, rgba(0,0,0,.16), transparent)',
    }} />
  );

  const slotCount  = DOCK_ITEMS.length + dockRecent.length + 2;
  const divCount   = dockRecent.length > 0 ? 2 : 1;
  const gap        = vw < 980 ? 10 : Math.min(24, Math.max(12, Math.round(vw * 0.017)));
  const padX       = vw < 980 ? 14 : 20;
  const avail      = vw - 24 - padX * 2 - divCount * 5 - (slotCount + divCount - 1) * gap;
  const sz         = Math.max(46, Math.min(BASE, Math.floor(avail / slotCount)));

  const menuActive = appsOpen || !!ctx;
  const isTrashHot = (trTarget || trHov) && !ctx;
  const appsMag    = menuActive ? { scale: 1, lift: 0 } : magnify(mx, appsRef.current);
  const trMag      = menuActive ? { scale: 1, lift: 0 } : magnify(mx, trashRef.current);
  const trScale    = trTarget ? 1.30 : trMag.scale;
  const trLift     = trTarget ? -11  : trMag.lift;
  const r          = Math.round(sz * 0.225);

  const ctxW = 204;
  const ctxLeft = ctx ? Math.max(12, Math.min(vw - ctxW - 12, Math.round(ctx.anchorX - ctxW / 2))) : 0;

  return (
    <>
      {ctx && (
        <div
          ref={ctxRef}
          role="menu"
          aria-label="Dock options"
          onContextMenu={e => e.preventDefault()}
          style={{
            position: 'fixed',
            left: ctxLeft,
            bottom: sz + 38,
            width: ctxW,
            padding: 5,
            borderRadius: 12,
            background: tk.dropBg,
            backdropFilter: 'blur(40px) saturate(2.1)',
            WebkitBackdropFilter: 'blur(40px) saturate(2.1)',
            border: `1px solid ${tk.borderFoc}`,
            boxShadow: dark
              ? '0 18px 48px rgba(0,0,0,.62), inset 0 1px 0 rgba(255,255,255,.08)'
              : '0 14px 40px rgba(0,0,0,.20), inset 0 1px 0 rgba(255,255,255,.7)',
            fontFamily: 'var(--font-sans), sans-serif',
            animation: 'menuIn .13s ease',
            zIndex: 10010,
          }}
        >
          {ctx.items.map((entry, i) => {
            if ('sep' in entry) {
              return <div key={`sep-${i}`} style={{ height: 1, background: tk.divider, margin: '4px 8px' }} />;
            }
            if ('header' in entry) {
              return (
                <div key={`hdr-${i}`} style={{
                  fontSize: 11, fontWeight: 600, color: tk.textMuted,
                  padding: '4px 10px 3px', letterSpacing: '.15px',
                }}>
                  {entry.header}
                </div>
              );
            }
            const on = ctxHov === i && !entry.disabled;
            return (
              <button
                key={entry.label}
                type="button"
                role="menuitem"
                disabled={entry.disabled}
                onMouseEnter={() => setCtxHov(i)}
                onMouseLeave={() => setCtxHov(null)}
                onClick={() => {
                  if (entry.disabled) return;
                  setCtx(null);
                  entry.action();
                }}
                style={{
                  width: '100%', padding: '6px 10px', borderRadius: 7,
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  textAlign: 'left', fontSize: 13, fontWeight: 500,
                  background: on ? (entry.danger ? '#e5484d' : tk.select) : 'transparent',
                  color: entry.disabled
                    ? tk.textMuted
                    : on
                      ? '#fff'
                      : entry.danger
                        ? (dark ? '#ff6961' : '#d92d20')
                        : tk.text,
                  opacity: entry.disabled ? 0.45 : 1,
                  transition: 'background .08s, color .08s',
                }}
              >
                {entry.label}
              </button>
            );
          })}
        </div>
      )}

      <nav
        className="mac-dock"
        role="navigation"
        aria-label="Application dock"
        onContextMenu={e => e.preventDefault()}
        // Mouse only: a tap would leave the magnification and label stuck on; skip under reduced motion
        onPointerMove={e => {
          if (e.pointerType === 'mouse' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setMx(e.clientX);
          }
        }}
        onPointerLeave={() => { setMx(null); setHovIdx(null); }}
        style={{
          position: 'fixed', bottom: 10, left: '50%', transform: 'translateX(-50%)',
          display: 'flex', alignItems: 'flex-end', gap,
          padding: `10px ${padX}px 9px`,
          borderRadius: 24,
          background: dark ? 'rgba(12,13,18,.75)' : 'rgba(255,255,255,.65)',
          backdropFilter: 'blur(60px) saturate(2.4)',
          WebkitBackdropFilter: 'blur(60px) saturate(2.4)',
          border: `1px solid ${dark ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.90)'}`,
          boxShadow: dark
            ? '0 8px 52px rgba(0,0,0,.60), inset 0 1px 0 rgba(255,255,255,.08), inset 0 -1px 0 rgba(0,0,0,.22)'
            : '0 8px 52px rgba(0,0,0,.18), inset 0 1px 0 rgba(255,255,255,.96)',
          zIndex: 9995,
          animation: 'dockSlideUp .5s .15s cubic-bezier(.16,1,.3,1) both',
        }}
      >
        {DOCK_ITEMS.map((item, i) => (
          <IconBtn
            key={item.id} {...item} idx={i} mx={mx} sz={sz}
            wins={wins} hovIdx={hovIdx} setHovIdx={setHovIdx}
            dark={dark} tk={tk} onClick={click}
            onContextMenu={(e, el) => openContextMenu(e, item.id, el, false)}
            menuOpen={menuActive}
          />
        ))}

        {dockRecent.length > 0 && <>
          {divider}
          {dockRecent.map((item, i) => (
            <div key={item.id} style={{ animation: 'dockIconIn .32s cubic-bezier(.2,1.3,.4,1) both' }}>
              <IconBtn
                {...item} idx={DOCK_ITEMS.length + i} mx={mx} sz={sz}
                wins={wins} hovIdx={hovIdx} setHovIdx={setHovIdx}
                dark={dark} tk={tk} onClick={click}
                onContextMenu={(e, el) => openContextMenu(e, item.id, el, true)}
                menuOpen={menuActive}
              />
            </div>
          ))}
        </>}

        {divider}

        {/* Applications folder stack */}
        <div
          ref={appsRef}
          style={{
            position: 'relative', display: 'flex', flexDirection: 'column',
            alignItems: 'center', width: sz, flexShrink: 0,
          }}
          onPointerEnter={e => { if (e.pointerType === 'mouse') setAppsHov(true); }}
          onPointerLeave={() => setAppsHov(false)}
          onContextMenu={e => openContextMenu(e, 'apps', appsRef.current, false)}
        >
          {appsOpen && (
            <div
              role="dialog"
              aria-label="Applications"
              onPointerMove={e => e.stopPropagation()}
              onClick={e => e.stopPropagation()}
              style={{
                position: 'absolute', bottom: 'calc(100% + 18px)', right: -48,
                width: 368, maxWidth: 'calc(100vw - 24px)',
                padding: '14px 14px 12px', borderRadius: 20,
                background: tk.dropBg,
                backdropFilter: 'blur(48px) saturate(2.1)',
                WebkitBackdropFilter: 'blur(48px) saturate(2.1)',
                border: `1px solid ${tk.borderFoc}`,
                boxShadow: dark
                  ? '0 24px 64px rgba(0,0,0,.64), inset 0 1px 0 rgba(255,255,255,.08)'
                  : '0 22px 58px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.78)',
                fontFamily: 'var(--font-sans), sans-serif',
                animation: 'menuIn .16s ease',
                zIndex: 10002,
              }}
            >
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0 6px 10px',
              }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: tk.text, letterSpacing: '-.1px' }}>
                  Applications
                </span>
                {recentExtra.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearRecent}
                    style={{ fontSize: 11.5, fontWeight: 500, color: tk.accent }}
                  >
                    Clear Recent
                  </button>
                )}
              </div>

              {/* macOS 4-column app tile grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                {EXTRA_APPS.map(a => {
                  const active = wins.some(w => w.id === a.id && (w.isOpen || w.isMin));
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => click(a.id)}
                      onContextMenu={e => openContextMenu(e, a.id, appsRef.current, true)}
                      style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                        padding: '10px 6px 8px', borderRadius: 14,
                        color: tk.text, background: 'transparent', transition: 'background .14s',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = tk.fill)}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >
                      <span style={{
                        position: 'relative', width: 48, height: 48, borderRadius: 12, background: a.bg,
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
                        boxShadow: '0 5px 14px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.26)',
                        border: '1px solid rgba(255,255,255,.16)',
                      }}>
                        <span style={{
                          position: 'absolute', top: 0, left: '-6%', right: '6%', height: '52%',
                          background: 'linear-gradient(170deg,rgba(255,255,255,.28) 0%,transparent 100%)',
                          pointerEvents: 'none',
                        }} />
                        {POP_ICONS[a.id]}
                      </span>
                      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, fontWeight: 600 }}>
                          {a.label}
                          {active && <span style={{ width: 4.5, height: 4.5, borderRadius: '50%', background: tk.accent }} />}
                        </span>
                        <span style={{ fontSize: 11, color: tk.textMuted }}>{a.sub}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {recentExtra.length > 0 && (
                <>
                  <div style={{ height: 1, background: tk.divider, margin: '10px 6px 9px' }} />
                  <div style={{
                    fontSize: 11, fontWeight: 600, letterSpacing: '.35px', textTransform: 'uppercase',
                    color: tk.textMuted, padding: '0 6px 6px',
                  }}>
                    Recent in Dock
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '0 4px' }}>
                    {recentExtra.slice(0, 3).map(a => (
                      <div
                        key={a.id}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '3px 4px 3px 8px', borderRadius: 9,
                          background: tk.pillBg, border: `1px solid ${tk.pillBorder}`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => click(a.id)}
                          style={{ fontSize: 12, fontWeight: 500, color: tk.text, padding: '1px 2px' }}
                        >
                          {a.label}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${a.label} from Dock`}
                          title="Remove from Dock"
                          onClick={() => onRemoveRecent(a.id)}
                          style={{
                            width: 18, height: 18, borderRadius: 5,
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            color: tk.textMuted, fontSize: 11,
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = tk.fill; e.currentTarget.style.color = tk.text; }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = tk.textMuted; }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div style={{ height: 1, background: tk.divider, margin: '10px 6px 8px' }} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: tk.textMuted }}>Portfolio</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {DOCK_ITEMS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      aria-label={item.label}
                      onClick={() => click(item.id)}
                      style={{
                        width: 28, height: 28, borderRadius: 8, background: item.bg,
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 2px 6px rgba(0,0,0,.18), inset 0 1px 0 rgba(255,255,255,.22)',
                        transition: 'transform .14s',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-2px) scale(1.06)')}
                      onMouseLeave={e => (e.currentTarget.style.transform = 'none')}
                    >
                      <span style={{ transform: 'scale(.62)', display: 'inline-flex' }}>{POP_ICONS[item.id]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {appsHov && !menuActive && (
            <div style={{
              position: 'absolute', bottom: Math.round(sz * 1.3) + 20, left: '50%',
              transform: 'translateX(-50%)',
              padding: '5px 12px', borderRadius: 8,
              background: dark ? 'rgba(12,13,17,.96)' : 'rgba(10,11,14,.93)',
              color: '#f2f3f6', fontSize: 12, fontWeight: 500,
              whiteSpace: 'nowrap', fontFamily: 'var(--font-sans),sans-serif',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(255,255,255,.10)',
              boxShadow: '0 4px 18px rgba(0,0,0,.44)',
              animation: 'fadeIn .12s ease', pointerEvents: 'none', zIndex: 2,
            }}>
              Applications
              <div style={{
                position: 'absolute', bottom: -5, left: '50%', transform: 'translateX(-50%)',
                borderLeft: '5px solid transparent', borderRight: '5px solid transparent',
                borderTop: `5px solid ${dark ? 'rgba(12,13,17,.96)' : 'rgba(10,11,14,.93)'}`,
              }} />
            </div>
          )}

          <button
            type="button"
            aria-label="Applications"
            aria-expanded={appsOpen}
            aria-haspopup="dialog"
            onClick={() => { setCtx(null); setAppsOpen(o => !o); }}
            onFocus={() => setAppsHov(true)}
            onBlur={() => setAppsHov(false)}
            style={{
              width: sz, height: sz, borderRadius: r,
              background: APP_BG.apps,
              border: `1px solid ${appsOpen ? 'rgba(255,255,255,.42)' : 'rgba(255,255,255,.16)'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transform: `scale(${appsMag.scale}) translateY(${appsMag.lift}px)`,
              transformOrigin: 'bottom center',
              transition: mx !== null && !menuActive
                ? 'transform .08s linear, box-shadow .18s ease'
                : 'transform .30s cubic-bezier(.22,1,.36,1), box-shadow .18s ease',
              boxShadow: appsOpen || appsHov
                ? '0 16px 40px rgba(79,96,120,.52), 0 4px 14px rgba(0,0,0,.24), inset 0 1px 0 rgba(255,255,255,.28)'
                : '0 4px 12px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.20)',
              cursor: 'pointer', position: 'relative', overflow: 'hidden',
            }}
          >
            <div style={{
              position: 'absolute', top: 0, left: '-6%', right: '6%', height: '54%',
              background: 'linear-gradient(170deg,rgba(255,255,255,.26) 0%,rgba(255,255,255,.06) 50%,transparent 100%)',
              borderRadius: `${r}px ${r}px 0 0`, pointerEvents: 'none',
            }} />
            <div style={{
              position: 'absolute', bottom: 0, left: 0, right: 0, height: '28%',
              background: 'linear-gradient(0deg,rgba(0,0,0,.22) 0%,transparent 100%)',
              borderRadius: `0 0 ${r}px ${r}px`, pointerEvents: 'none',
            }} />
            {ICONS.apps}
          </button>
          <div style={{
            width: 4, height: 4, borderRadius: '50%', marginTop: 5,
            background: appsOpen ? tk.accent : 'transparent',
            opacity: appsOpen ? 1 : 0, transition: 'opacity .2s', flexShrink: 0,
          }} />
        </div>

        <div
          ref={trashRef}
          style={{
            position: 'relative', display: 'flex', flexDirection: 'column',
            alignItems: 'center', width: sz, flexShrink: 0,
          }}
          onPointerEnter={e => { if (e.pointerType === 'mouse') setTrHov(true); }}
          onPointerLeave={() => setTrHov(false)}
          onContextMenu={e => openContextMenu(e, 'trash', trashRef.current, false)}
        >
          {isTrashHot && (
            <div style={{
              position: 'absolute', bottom: Math.round(sz * 1.3) + 20, left: '50%',
              transform: 'translateX(-50%)',
              padding: '5px 11px', borderRadius: 8,
              background: trTarget ? 'rgba(200,30,50,.96)' : (dark ? 'rgba(12,13,17,.96)' : 'rgba(10,11,14,.93)'),
              color: '#f2f3f6', fontSize: 12, fontWeight: 500,
              whiteSpace: 'nowrap', fontFamily: 'var(--font-sans),sans-serif',
              border: '1px solid rgba(255,255,255,.12)',
              boxShadow: '0 4px 18px rgba(0,0,0,.44)', pointerEvents: 'none', zIndex: 2,
            }}>
              {trTarget ? 'Release to Close' : 'Trash · drop a window here to close it'}
              <div style={{
                position: 'absolute', bottom: -5, left: '50%', transform: 'translateX(-50%)',
                borderLeft: '5px solid transparent', borderRight: '5px solid transparent',
                borderTop: `5px solid ${trTarget ? 'rgba(200,30,50,.96)' : (dark ? 'rgba(12,13,17,.96)' : 'rgba(10,11,14,.93)')}`,
              }} />
            </div>
          )}

          <div
            data-dock-trash="true"
            role="button"
            tabIndex={0}
            aria-label="Trash. Drag a window here to close it."
            onClick={() => window.dispatchEvent(new Event('dockTrashShake'))}
            onKeyDown={e => { if (e.key === 'Enter') window.dispatchEvent(new Event('dockTrashShake')); }}
            style={{
            width: sz, height: sz, borderRadius: r,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: trTarget
              ? 'linear-gradient(145deg,#7f1d1d 0%,#dc2626 50%,#ef4444 100%)'
              : TRASH_BG,
            border: '1px solid rgba(255,255,255,.14)',
            transform: `scale(${trScale}) translateY(${trLift}px)`,
            transformOrigin: 'bottom center',
            transition: mx !== null && !trTarget && !menuActive
              ? 'transform .08s linear, background .22s ease, box-shadow .18s'
              : 'transform .30s cubic-bezier(.22,1,.36,1), background .22s ease, box-shadow .18s',
            boxShadow: trTarget
              ? '0 16px 40px rgba(220,38,38,.62), inset 0 1px 0 rgba(255,255,255,.22)'
              : isTrashHot
                ? '0 16px 40px rgba(15,25,45,.45), inset 0 1px 0 rgba(255,255,255,.14)'
                : '0 4px 12px rgba(0,0,0,.28), inset 0 1px 0 rgba(255,255,255,.10)',
            animation: trAnim ? 'trashShake .55s ease' : 'none',
            cursor: 'pointer',
            position: 'relative', overflow: 'hidden',
          }}>
            <div style={{
              position: 'absolute', top: 0, left: '-6%', right: '6%', height: '54%',
              background: 'linear-gradient(170deg,rgba(255,255,255,.18) 0%,transparent 100%)',
              borderRadius: `${r}px ${r}px 0 0`, pointerEvents: 'none',
            }} />
            <div style={{
              position: 'absolute', bottom: 0, left: 0, right: 0, height: '28%',
              background: 'linear-gradient(0deg,rgba(0,0,0,.22) 0%,transparent 100%)',
              borderRadius: `0 0 ${r}px ${r}px`, pointerEvents: 'none',
            }} />
            <TrashSVG hot={trTarget} />
          </div>
          <div style={{ width: 4, height: 4, opacity: 0, marginTop: 5, flexShrink: 0 }} />
        </div>
      </nav>
    </>
  );
}

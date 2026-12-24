'use client';
import { useState, useEffect, useRef } from 'react';
import { T } from './tokens';
import type { Win, WinAction } from './winTypes';
import { requestResume } from './ResumeDialog';
import styles from './dock.module.css';
import DockButton from './DockButton';
import DockApplications from './DockApplications';
import DockMenu, { type DockTarget } from './DockMenu';
import { DOCK_ITEMS, EXTRA_APPS, dockLayout, recentItems, type DockItem } from './dockItems';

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
  const [pointerLabels, setPointerLabels] = useState(false);
  const [mx, setMx]             = useState<number | null>(null);
  const [trTarget, setTrTarget] = useState(false);
  const [trAnim, setTrAnim]     = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [ctx, setCtx]           = useState<DockTarget | null>(null);
  const [vw, setVw]             = useState(1280);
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
    const rect = anchorEl?.getBoundingClientRect();
    const anchorX = rect ? rect.left + rect.width / 2 : e.clientX;
    setCtx({ id, anchorX, isExtra });
  };

  const { recentExtra, dockRecent } = recentItems(wins, recentApps);
  const { gap, padX, slot, zoom } = dockLayout(vw, dockRecent.length);
  const divider = (
    <div style={{
      width: 1, height: 44, flexShrink: 0, alignSelf: 'center', margin: '0 2px',
      background: dark
        ? 'linear-gradient(to bottom, transparent, rgba(255,255,255,.18), transparent)'
        : 'linear-gradient(to bottom, transparent, rgba(0,0,0,.16), transparent)',
    }} />
  );

  const pointerX   = trTarget ? null : mx;
  const menuOpen   = appsOpen || !!ctx;

  const appButton = (item: DockItem, recent = false) => (
    <DockButton
      key={item.id}
      {...item}
      zoom={zoom}
      mx={pointerX}
      menuOpen={menuOpen}
      active={wins.some(w => w.id === item.id && (w.isOpen || w.isMin))}
      onClick={() => click(item.id)}
      onContextMenu={(e, el) => openContextMenu(e, item.id, el, recent)}
    />
  );

  return (
    <>
      {ctx && (
        <DockMenu
          target={ctx} menuRef={ctxRef} dark={dark} slot={slot} vw={vw}
          wins={wins} dispatch={dispatch} hasRecent={recentApps.length > 0}
          onRemoveRecent={onRemoveRecent} onClearRecent={onClearRecent}
          onClose={() => setCtx(null)} onOpenApps={() => setAppsOpen(true)} onOpen={click}
        />
      )}

      <nav
        className={`mac-dock ${styles.dock}`}
        role="navigation"
        aria-label="Application dock"
        onContextMenu={e => e.preventDefault()}
        data-pointer={(pointerLabels && !menuOpen) || undefined}
        onFocus={e => {
          if (e.target.matches(':focus-visible')) {
            setPointerLabels(false);
            setMx(null);
          }
        }}
        onPointerLeave={() => setMx(null)}
        onPointerMove={e => {
          if (e.pointerType !== 'mouse') return;
          setPointerLabels(true);
          if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setMx(e.clientX);
        }}
        style={{
          position: 'fixed', bottom: 10, left: '50%', transform: 'translateX(-50%)',
          display: 'flex', alignItems: 'flex-end', gap,
          ['--slot' as string]: slot + 'px',
          ['--radius' as string]: Math.round(slot * .225) + 'px',
          ['--accent' as string]: tk.accent,
          ['--bubble' as string]: dark ? 'rgba(12,13,17,.96)' : 'rgba(10,11,14,.93)',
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
        {DOCK_ITEMS.map(item => appButton(item))}

        {dockRecent.length > 0 && <>
          {divider}
          {dockRecent.map(item => (
            <div key={item.id} style={{ animation: 'dockIconIn .32s cubic-bezier(.2,1.3,.4,1) both' }}>
              {appButton(item, true)}
            </div>
          ))}
        </>}

        {divider}

        <div ref={appsRef} style={{ position: 'relative' }}>
          <DockButton
            id="apps"
            label="Applications"
            zoom={zoom}
            mx={pointerX}
            menuOpen={menuOpen}
            active={appsOpen}
            onClick={() => { setCtx(null); setAppsOpen(o => !o); }}
            onContextMenu={(e, el) => openContextMenu(e, 'apps', el)}
          />
          {appsOpen && (
            <DockApplications
              wins={wins} dark={dark} recentExtra={recentExtra}
              onClearRecent={onClearRecent} onRemoveRecent={onRemoveRecent}
              onOpen={click} onMenu={(e, id) => openContextMenu(e, id, appsRef.current, EXTRA_APPS.some(a => a.id === id))}
            />
          )}
        </div>

        <DockButton
          id="trash"
          label="Trash · drop a window here to close it"
          zoom={zoom}
          mx={pointerX}
          menuOpen={menuOpen}
          active={false}
          dropTarget={trTarget}
          shake={trAnim}
          onClick={() => window.dispatchEvent(new Event('dockTrashShake'))}
          onContextMenu={(e, el) => openContextMenu(e, 'trash', el)}
        />
      </nav>
    </>
  );
}

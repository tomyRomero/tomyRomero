'use client';
import { useState, useEffect, useLayoutEffect, useReducer, useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import dynamic       from 'next/dynamic';
import MobileView    from '@/components/MobileView';
import { WALLPAPERS, type WallpaperVariant } from '@/components/mac/wallpaperList';
import MenuBar       from '@/components/mac/MenuBar';
import WinShell      from '@/components/mac/WinShell';
import Dock          from '@/components/mac/Dock';
import WelcomeToast  from '@/components/mac/WelcomeToast';
import DesktopPhotos from '@/components/mac/DesktopPhotos';
import ResumeDialog  from '@/components/mac/ResumeDialog';
import AboutWindow      from '@/components/mac/windows/AboutWindow';
import { ABOUT_W, WIDGET_ROW, isWidgetRow, type Win, type WinAction } from '@/components/mac/winTypes';

// Desktop-only & closed-by-default chunks
const Wallpaper        = dynamic(() => import('@/components/mac/Wallpaper'), { ssr: false });
const BubbleField      = dynamic(() => import('@/components/mac/Wallpaper').then(m => m.BubbleField), { ssr: false });
const Widgets          = dynamic(() => import('@/components/mac/Widgets'), { ssr: false });
const ProjectsWindow   = dynamic(() => import('@/components/mac/windows/ProjectsWindow'), { ssr: false });
const ExperienceWindow = dynamic(() => import('@/components/mac/windows/ExperienceWindow'), { ssr: false });
const SkillsWindow     = dynamic(() => import('@/components/mac/windows/SkillsWindow'), { ssr: false });
const ContactWindow    = dynamic(() => import('@/components/mac/windows/ContactWindow'), { ssr: false });
const PhotosWindow     = dynamic(() => import('@/components/mac/Widgets').then(m => m.PhotosWindow), { ssr: false });
const WeatherWindow    = dynamic(() => import('@/components/mac/Widgets').then(m => m.WeatherWindow), { ssr: false });
const SketchWindow     = dynamic(() => import('@/components/mac/windows/SketchWindow'), { ssr: false });
const TerminalWindow   = dynamic(() => import('@/components/mac/windows/TerminalWindow'), { ssr: false });

const EXTRA_APP_IDS = new Set(['sketch', 'terminal', 'photos', 'weather']);

// pos: first-open offset from the center of the free desktop area
const WIN_DEFS = [
  { id: 'about',      title: 'About Me',   sz: { w: ABOUT_W, h: 700 }, pos: { x: 0,  y: 0 },  minSz: { w: 420, h: 420 } },
  { id: 'projects',   title: 'Projects',   sz: { w: 980, h: 660 },     pos: { x: -24, y: -12 }, minSz: { w: 620, h: 440 } },
  { id: 'experience', title: 'Experience', sz: { w: 980, h: 620 },     pos: { x: 0,  y: 6 },  minSz: { w: 640, h: 440 } },
  { id: 'skills',     title: 'Skills',     sz: { w: 860, h: 580 },     pos: { x: 24, y: 18 }, minSz: { w: 600, h: 420 } },
  { id: 'contact',    title: 'Contact',    sz: { w: 880, h: 600 },     pos: { x: 48, y: 30 }, minSz: { w: 640, h: 460 } },
  { id: 'photos',     title: 'Photos',     sz: { w: 960, h: 640 },     pos: { x: -12, y: -6 }, minSz: { w: 520, h: 400 } },
  { id: 'weather',    title: 'Weather',    sz: { w: 700, h: 660 },     pos: { x: 12, y: -6 },  minSz: { w: 420, h: 440 } },
  { id: 'sketch',     title: 'Sketch',     sz: { w: 920, h: 640 },     pos: { x: 18, y: -8 },  minSz: { w: 560, h: 420 } },
  { id: 'terminal',   title: 'Terminal',   sz: { w: 760, h: 500 },     pos: { x: -18, y: 12 }, minSz: { w: 480, h: 320 } },
];

let ZZ = 200;
const nz = () => ++ZZ;

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// Kept across in-app navigation, so coming back from the classic view finds
// the windows where they were
let lastWins: Win[] | null = null;
const settled = (wins: Win[]) => wins.map(w => ({
  ...w, isOpen: w.isOpen && !w.closing, isMin: w.isMin || w.minning, minning: false, closing: false,
}));

// Read synchronously on client mounts so back-navigation doesn't flash the desktop
const subscribeResize = (cb: () => void) => {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
};
// Phones: smallest physical screen side under 500px. Otherwise mobile below
// 768px wide and desktop above 820px, so resizing near the edge doesn't flip.
let mobileLatch = false;
const isMobileSnapshot = () => {
  const phone = Math.min(window.screen.width, window.screen.height) < 500;
  const w = window.innerWidth;
  if (mobileLatch) {
    if (w >= 820 && !phone) mobileLatch = false;
  } else {
    if (w < 768 || phone) mobileLatch = true;
  }
  return mobileLatch;
};
// iPad portrait: no room for the widgets column
const isCompactSnapshot = () => window.innerWidth < 1000;
const isRowSnapshot = () => isWidgetRow(window.innerWidth, window.innerHeight);
// Room for pinned polaroids left of the centered About window
const isWideSnapshot = () => window.innerWidth >= 1260;
const serverSnapshot = () => false;
// Unknown on the server: both layouts render and CSS picks one
const unknownSnapshot = () => null;

function initWins(): Win[] {
  return WIN_DEFS.map(d => ({
    ...d,
    isOpen: false, isMin: false, isMax: false,
    defPos: { ...d.pos }, defSz: { ...d.sz },
    z: 10, minning: false, closing: false,
  }));
}

// Keep windows inside the canvas; first open centers left of the widgets
function fitToViewport(w: Win): Pick<Win, 'pos' | 'sz' | 'defPos' | 'defSz' | 'placed'> {
  const vw = window.innerWidth;
  const maxW = vw - 24;
  const maxH = window.innerHeight - 28 - 110;
  const sz  = { w: Math.min(w.sz.w, maxW), h: Math.min(w.sz.h, maxH) };
  let { x, y } = w.pos;
  const first = !w.placed;
  if (first) {
    const zone = vw >= 1000 ? vw - 200 : vw;
    x = Math.round((zone - sz.w) / 2) + w.pos.x;
    y = Math.round((maxH - sz.h) / 2) + w.pos.y;
  }
  const pos = {
    x: Math.max(0, Math.min(x, vw - sz.w - 12)),
    y: Math.max(0, Math.min(y, maxH - sz.h)),
  };
  return first
    ? { pos, sz, defPos: pos, defSz: sz, placed: true }
    : { pos, sz, defPos: w.defPos, defSz: w.defSz, placed: true };
}

function winReducer(s: Win[], a: WinAction): Win[] {
  switch (a.type) {
    case 'OPEN':
      return s.map(w => w.id === a.id
        ? { ...w, ...(w.isOpen ? {} : fitToViewport(w)), isOpen: true, isMin: false, minning: false, closing: false, z: nz() }
        : w);
    case 'CLOSE':
      return s.map(w => w.id === a.id ? { ...w, isOpen: false, isMin: false, isMax: false, minning: false, closing: false } : w);
    case 'CLOSE_START':
      return s.map(w => w.id === a.id ? { ...w, closing: true } : w);
    case 'MIN_START':
      return s.map(w => w.id === a.id ? { ...w, minning: true } : w);
    case 'MIN_DONE':
      return s.map(w => w.id === a.id ? { ...w, isMin: true, minning: false } : w);
    case 'RESTORE':
      return s.map(w => w.id === a.id ? { ...w, isMin: false, minning: false, z: nz() } : w);
    // pos and sz are kept so unzooming restores them
    case 'TOGGLE_MAX':
      return s.map(w => w.id === a.id ? { ...w, isMax: !w.isMax, z: nz() } : w);
    case 'UNZOOM_AT':
      return s.map(w => w.id === a.id ? { ...w, isMax: false, pos: { x: a.x, y: a.y }, z: nz() } : w);
    case 'FOCUS':
      return s.map(w => w.id === a.id ? { ...w, z: nz() } : w);
    case 'MOVE':
      return s.map(w => w.id === a.id ? { ...w, pos: { x: a.x, y: a.y } } : w);
    case 'RESIZE':
      return s.map(w => w.id === a.id ? { ...w, sz: { w: a.w, h: a.h } } : w);
    case 'OPEN_ALL':
      // nz() per window so the counter ends above all of them
      return s.map(w => ({ ...w, ...(w.isOpen ? {} : fitToViewport(w)), isOpen: true, isMin: false, minning: false, z: nz() }));
    case 'CLOSE_ALL':
      return s.map(w => ({ ...w, isOpen: false, isMin: false, isMax: false, minning: false, closing: false }));
    case 'MIN_ALL':
      return s.map(w => w.isOpen && !w.isMin ? { ...w, isMin: true, minning: false } : w);
    case 'OPEN_AT': {
      const newSz = (a.w && a.h) ? { w: a.w, h: a.h } : s.find(w => w.id === a.id)!.sz;
      return s.map(w => w.id === a.id ? {
        ...w, isOpen: true, isMin: false, minning: false, closing: false, z: nz(),
        pos: { x: a.x, y: a.y }, sz: newSz, defPos: { x: a.x, y: a.y }, defSz: newSz, placed: true,
      } : w);
    }
    case 'ARRANGE': {
      const open = s.filter(w => w.isOpen && !w.isMin);
      const cols = Math.ceil(Math.sqrt(open.length));
      const rows = Math.ceil(open.length / cols);
      const cW = Math.floor((window.innerWidth - 32) / cols);
      const rH = Math.floor((window.innerHeight - 140) / rows);
      return s.map(w => {
        const i = open.findIndex(o => o.id === w.id);
        if (i < 0) return w;
        return { ...w, isMax: false, pos: { x: 16 + (i % cols) * cW, y: 20 + Math.floor(i / cols) * rH }, sz: { w: cW - 10, h: rH - 10 } };
      });
    }
    default:
      return s;
  }
}

export default function Desktop() {
  const [dark, setDark]       = useState(false);
  const isMobile  = useSyncExternalStore<boolean | null>(subscribeResize, isMobileSnapshot, unknownSnapshot);
  const isCompact = useSyncExternalStore(subscribeResize, isCompactSnapshot, serverSnapshot);
  const isWide    = useSyncExternalStore(subscribeResize, isWideSnapshot,    serverSnapshot);
  const isRow     = useSyncExternalStore(subscribeResize, isRowSnapshot,     serverSnapshot);
  const [wins, dispatch] = useReducer(winReducer, undefined, () => (lastWins ? settled(lastWins) : initWins()));
  const [restored] = useState(lastWins !== null);
  useEffect(() => { lastWins = wins; }, [wins]);
  const [focused, setFocused] = useState<string | null>(null);
  const [calPop, setCalPop]   = useState(false);
  const [wallpaper, setWallpaper] = useState<WallpaperVariant>(WALLPAPERS[0].id);
  const [customWallpaper, setCustomWallpaper] = useState<string | null>(null);
  const [recentApps, setRecentApps] = useState<string[]>([]);
  // Don't save until the stored values have been read
  const [prefsReady, setPrefsReady] = useState(false);

  // Restore saved settings, falling back to the system theme. Before paint,
  // so arriving from another page doesn't flash light or the default wallpaper
  useIsoLayoutEffect(() => {
    const wp = localStorage.getItem('wallpaper');
    if (wp && WALLPAPERS.some(w => w.id === wp)) setWallpaper(wp as WallpaperVariant);
    const d = localStorage.getItem('dark');
    if (d !== null) setDark(d === 'true');
    else setDark(window.matchMedia('(prefers-color-scheme: dark)').matches);
    try {
      const saved = JSON.parse(localStorage.getItem('recentApps') || '[]');
      if (Array.isArray(saved)) {
        setRecentApps(saved.filter((id): id is string => typeof id === 'string' && EXTRA_APP_IDS.has(id)).slice(0, 3));
      }
    } catch {}
    setPrefsReady(true);
  }, []);
  useEffect(() => { if (prefsReady) localStorage.setItem('wallpaper', wallpaper); }, [wallpaper, prefsReady]);
  useEffect(() => { if (prefsReady) localStorage.setItem('dark', String(dark)); }, [dark, prefsReady]);
  useEffect(() => { if (prefsReady) localStorage.setItem('recentApps', JSON.stringify(recentApps)); }, [recentApps, prefsReady]);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; }, [dark]);

  // Record non-pinned apps in recency order whenever one opens or rises to the top
  const prevExtraZ = useRef<Record<string, number>>({});
  useEffect(() => {
    const opened: { id: string; z: number }[] = [];
    for (const w of wins) {
      if (!EXTRA_APP_IDS.has(w.id)) continue;
      if (w.isOpen && w.z > (prevExtraZ.current[w.id] ?? 0)) {
        opened.push({ id: w.id, z: w.z });
      }
      if (w.isOpen) prevExtraZ.current[w.id] = w.z;
    }
    if (!opened.length) return;
    opened.sort((a, b) => b.z - a.z);
    setRecentApps(prev => {
      const next = [...opened.map(x => x.id), ...prev.filter(id => !opened.some(x => x.id === id))].slice(0, 3);
      return next.join() === prev.join() ? prev : next;
    });
  }, [wins]);

  // Clicking the wallpaper moves every window to the screen edges, as on
  // macOS; opening or focusing any window brings them back
  const [revealed, setRevealed] = useState(false);
  const shown = wins.filter(w => w.isOpen && !w.isMin && !w.closing);
  const shownKey = shown.map(w => `${w.id}:${w.z}`).join();
  useEffect(() => { setRevealed(false); }, [shownKey]);

  const focus = useCallback((id: string) => {
    setRevealed(false);
    setFocused(id);
    dispatch({ type: 'FOCUS', id });
  }, []);

  // Focus follows the frontmost visible window
  const top = wins.reduce<Win | null>(
    (a, w) => (w.isOpen && !w.isMin && !w.closing && (!a || w.z > a.z) ? w : a), null);
  const topId = top?.id ?? null;
  const topZ  = top?.z ?? 0;
  useEffect(() => { if (topId) setFocused(topId); }, [topId, topZ]);

  const openWin = useCallback((id: string) => {
    dispatch({ type: 'OPEN', id });
    setFocused(id);
  }, []);

  // Open a deep-linked app (/?app=sketch, /?app=terminal, ...) or About immediately on first load
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('app')?.toLowerCase();
    const mapped = raw === 'paint' ? 'sketch' : raw;
    const target = mapped && WIN_DEFS.some(d => d.id === mapped) ? mapped : null;

    if (target) {
      const url = new URL(window.location.href);
      url.searchParams.delete('app');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      const raf = window.requestAnimationFrame(() => {
        dispatch({ type: 'OPEN', id: target });
        setFocused(target);
      });
      return () => window.cancelAnimationFrame(raf);
    }

    if (restored) return;
    const raf = window.requestAnimationFrame(() => {
      const vw = window.innerWidth, vh = window.innerHeight;
      const zone = vw >= 1000 ? vw - 200 : vw;   // stay clear of the widgets column
      const under = isWidgetRow(vw, vh) ? WIDGET_ROW.bottom + 20 : 0;
      const ww = Math.min(ABOUT_W, vw - 80);
      const wh = Math.min(700, vh - 150 - under);
      const cx = Math.max(40, Math.round((zone - ww) / 2));
      // The canvas starts 28px down, under the menu bar
      const cy = under || Math.max(8, Math.round((vh - 28 - 100 - wh) / 2));
      dispatch({ type: 'OPEN_AT', id: 'about', x: cx, y: cy, w: ww, h: wh });
      setFocused('about');
    });
    return () => window.cancelAnimationFrame(raf);
  }, [restored]);

  // Shift chords only; ⌘W, ⌘M and ⌘Q belong to the browser
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || !e.shiftKey) return;
      // e.key is uppercase with Shift held
      const k = e.key.toLowerCase();
      if (k === 'o') { e.preventDefault(); dispatch({ type: 'OPEN_ALL' }); }
      if (k === 'a') { e.preventDefault(); dispatch({ type: 'ARRANGE' }); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const themeTimer = useRef(0);
  useEffect(() => () => clearTimeout(themeTimer.current), []);

  const toggleDark = useCallback((v: boolean | ((prev: boolean) => boolean)) => {
    clearTimeout(themeTimer.current);
    document.documentElement.classList.add('theme-transition');
    setDark(v);
    themeTimer.current = window.setTimeout(() => document.documentElement.classList.remove('theme-transition'), 350);
  }, []);

  const selectWallpaper = useCallback((w: WallpaperVariant) => {
    setCustomWallpaper(null);
    setWallpaper(w);
  }, []);

  const removeRecent = useCallback((id: string) => {
    setRecentApps(prev => prev.filter(x => x !== id));
    dispatch({ type: 'CLOSE', id });
  }, []);

  const clearRecent = useCallback(() => {
    setRecentApps([]);
  }, []);

  // Memoized so a theme change doesn't remount window content
  const CONTENT = useMemo(() => ({
    about:      <AboutWindow      dark={dark} onOpen={openWin} />,
    projects:   <ProjectsWindow   dark={dark} />,
    experience: <ExperienceWindow dark={dark} />,
    skills:     <SkillsWindow     dark={dark} />,
    contact:    <ContactWindow    dark={dark} />,
    photos:     <PhotosWindow     dark={dark} onOpen={openWin} />,
    weather:    <WeatherWindow />,
    sketch:     <SketchWindow     dark={dark} onOpen={openWin} onSetWallpaper={setCustomWallpaper} hasCustomWallpaper={!!customWallpaper} />,
    terminal:   <TerminalWindow   dark={dark} setDark={toggleDark} setWallpaper={selectWallpaper} onOpen={openWin} />,
  }), [dark, openWin, customWallpaper, toggleDark, selectWallpaper]);

  const desktop = (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden' }}>
      {/* Desktop only; phones never load the wallpaper */}
      {isMobile === false && <Wallpaper dark={dark} variant={wallpaper} customBg={customWallpaper} />}

      <MenuBar
        dark={dark} setDark={toggleDark} wins={wins} dispatch={dispatch}
        calPop={calPop} setCalPop={setCalPop}
        wallpaper={wallpaper} setWallpaper={selectWallpaper}
        hasCustomWallpaper={!!customWallpaper}
      />

      <div
        // Clicks inside windows bubble here too; only empty desktop clears focus
        data-desktop=""
        onClick={e => {
          if (e.target !== e.currentTarget) return;
          setFocused(null);
          setRevealed(r => !r && shown.length > 0);
        }}
        style={{ position: 'fixed', top: 28, left: 0, right: 0, bottom: 80, zIndex: 1 }}
      >
        {wallpaper === 'bubbles' && !customWallpaper && <BubbleField dark={dark} />}

        {isWide && <DesktopPhotos dark={dark} />}

        {wins.map(win => (
          <WinShell
            key={win.id}
            win={win}
            dark={dark}
            dispatch={dispatch}
            focused={focused === win.id}
            away={revealed}
            onFocus={focus}
          >
            {CONTENT[win.id as keyof typeof CONTENT]}
          </WinShell>
        ))}

        {/* A row on portrait tablets, hidden on other compact widths; desktop only */}
        {(!isCompact || isRow) && isMobile === false && <Widgets
          dark={dark}
          row={isCompact}
          openCal={() => setCalPop(true)}
          onOpen={(id: string) => {
            const w = wins.find(x => x.id === id);
            if (w?.isMin) dispatch({ type: 'RESTORE', id });
            else dispatch({ type: 'OPEN', id });
            focus(id);
          }}
        />}
      </div>

      <Dock
        wins={wins}
        dark={dark}
        dispatch={dispatch}
        recentApps={recentApps}
        onRemoveRecent={removeRecent}
        onClearRecent={clearRecent}
      />

      <WelcomeToast dark={dark} />

      <ResumeDialog dark={dark} />
    </div>
  );

  // The wrappers keep their slots so the chosen layout isn't remounted
  const pending = isMobile === null;
  return (
    <>
      {isMobile !== false && (
        <div className={pending ? 'ssr-mobile' : undefined}>
          <MobileView dark={dark} setDark={(v: boolean) => toggleDark(v)} />
        </div>
      )}
      {isMobile !== true && (
        <div className={pending ? 'ssr-desktop' : undefined}>
          {desktop}
        </div>
      )}
    </>
  );
}

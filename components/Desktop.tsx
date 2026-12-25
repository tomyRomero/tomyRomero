'use client';
import { readPreference, writePreference } from '@/components/preferences';
import { isDark, setTheme, useDark } from '@/components/theme';
import { still, useIsoLayoutEffect } from '@/components/effects';
import { useState, useEffect, useReducer, useCallback, useMemo, useRef, useSyncExternalStore, type MutableRefObject } from 'react';
import type { Out } from '@/components/home/Stage';
import dynamic       from 'next/dynamic';
import { onDemand, useAhead } from '@/components/onDemand';
import MobileView    from '@/components/MobileView';
import { WALLPAPERS, type WallpaperVariant } from '@/components/mac/wallpaperList';
import MenuBar       from '@/components/mac/MenuBar';
import WinShell      from '@/components/mac/WinShell';
import Dock          from '@/components/mac/Dock';
import { EXTRA_APPS } from '@/components/mac/dockItems';
import WelcomeNote   from '@/components/mac/WelcomeNote';
import DesktopPhotos from '@/components/mac/DesktopPhotos';
import ResumeDialog  from '@/components/mac/ResumeDialog';
import AboutWindow, { Lightbox } from '@/components/mac/windows/AboutWindow';
import { aboutPhotos } from '@/constants';
import { usePhotoGallery } from '@/components/usePhotoGallery';
import { aboutSpot, arrival, ABOUT_H, ABOUT_W, DOCK_SPACE, MENU_BAR_H, isWidgetRow, type Win, type WinAction } from '@/components/mac/winTypes';
import { typeInTerminal } from '@/components/mac/windows/windowBus';

// Desktop-only & closed-by-default chunks
const Wallpaper        = dynamic(() => import('@/components/mac/Wallpaper'), { ssr: false });
const BubbleField      = dynamic(() => import('@/components/mac/wallpapers/BubbleField'), { ssr: false });
const Widgets          = dynamic(() => import('@/components/mac/Widgets'), { ssr: false });
const ProjectsWindow   = onDemand(() => import('@/components/mac/windows/ProjectsWindow').then(m => m.default));
const ExperienceWindow = onDemand(() => import('@/components/mac/windows/ExperienceWindow').then(m => m.default));
const SkillsWindow     = onDemand(() => import('@/components/mac/windows/SkillsWindow').then(m => m.default));
const ContactWindow    = onDemand(() => import('@/components/mac/windows/ContactWindow').then(m => m.default));
const PhotosWindow     = onDemand(() => import('@/components/mac/Widgets').then(m => m.PhotosWindow));
const WeatherWindow    = onDemand(() => import('@/components/mac/Widgets').then(m => m.WeatherWindow));
const SketchWindow     = onDemand(() => import('@/components/mac/windows/SketchWindow').then(m => m.default));
const TerminalWindow   = onDemand(() => import('@/components/mac/windows/TerminalWindow').then(m => m.default));
const DeskWindow       = onDemand(() => import('@/components/table/DeskWindow').then(m => m.default));
const WINDOWS = [ProjectsWindow, ExperienceWindow, SkillsWindow, ContactWindow, PhotosWindow, WeatherWindow, SketchWindow, TerminalWindow, DeskWindow];

const EXTRA_APP_IDS = new Set<string>(EXTRA_APPS.map(a => a.id));

// pos: first-open offset from the center of the free desktop area
const WIN_DEFS = [
  { id: 'about',      title: 'About Me',   sz: { w: ABOUT_W, h: ABOUT_H }, pos: { x: 0,  y: 0 },  minSz: { w: 420, h: 420 } },
  { id: 'projects',   title: 'Projects',   sz: { w: 980, h: 660 },     pos: { x: -24, y: -12 }, minSz: { w: 620, h: 440 } },
  { id: 'experience', title: 'Experience', sz: { w: 980, h: 620 },     pos: { x: 0,  y: 6 },  minSz: { w: 640, h: 440 } },
  { id: 'skills',     title: 'Skills',     sz: { w: 860, h: 580 },     pos: { x: 24, y: 18 }, minSz: { w: 600, h: 420 } },
  { id: 'contact',    title: 'Contact',    sz: { w: 880, h: 600 },     pos: { x: 48, y: 30 }, minSz: { w: 640, h: 460 } },
  { id: 'photos',     title: 'Photos',     sz: { w: 960, h: 640 },     pos: { x: -12, y: -6 }, minSz: { w: 520, h: 400 } },
  { id: 'weather',    title: 'Weather',    sz: { w: 700, h: 660 },     pos: { x: 12, y: -6 },  minSz: { w: 420, h: 440 } },
  { id: 'sketch',     title: 'Sketch',     sz: { w: 920, h: 640 },     pos: { x: 18, y: -8 },  minSz: { w: 560, h: 420 } },
  { id: 'terminal',   title: 'Terminal',   sz: { w: 760, h: 500 },     pos: { x: -18, y: 12 }, minSz: { w: 480, h: 320 } },
  { id: 'desk',       title: 'My Desk',    sz: { w: 1160, h: 740 },    pos: { x: 0,  y: 0 },   minSz: { w: 640, h: 460 } },
];

let ZZ = 200;
const nz = () => ++ZZ;


// Kept across in-app navigation, so coming back from a project page finds the
// windows where they were
let lastWins: Win[] | null = null;
// Whether the Mac has been opened yet, not only seen small in its tile
let opened = false;
const settled = (wins: Win[]) => wins.map(w => ({
  ...w, isOpen: w.isOpen && !w.closing, isMin: w.isMin || w.minning, minning: false, closing: false, unasked: true,
}));

// Read synchronously on client mounts so back-navigation doesn't flash the desktop
const subscribeResize = (cb: () => void) => {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
};
// Phones and tablets: fingers first, or the smallest physical screen side under
// 500px. Otherwise mobile below 768px wide and desktop above 820px, so resizing
// near the edge doesn't flip. The Mac needs a pointer.
let mobileLatch = false;
const isMobileSnapshot = () => {
  const touch = window.matchMedia('(pointer: coarse)').matches || Math.min(window.screen.width, window.screen.height) < 500;
  const w = window.innerWidth;
  if (mobileLatch) {
    if (w >= 820 && !touch) mobileLatch = false;
  } else {
    if (w < 768 || touch) mobileLatch = true;
  }
  return mobileLatch;
};
// A narrow window: no room for the widgets column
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

// Keep windows inside the canvas; first open centers left of the widgets, and
// About takes the place kept for it
function fitToViewport(w: Win): Pick<Win, 'pos' | 'sz' | 'defPos' | 'defSz' | 'placed'> {
  const vw = window.innerWidth;
  const maxW = vw - 24;
  const maxH = Math.max(1, window.innerHeight - 28 - 110);
  const first = !w.placed;
  const spot = first && w.id === 'about' ? aboutSpot(vw, window.innerHeight) : null;
  const want = spot ?? w.sz;
  const sz = {
    w: Math.min(Math.max(want.w, w.minSz?.w ?? 0), maxW),
    h: Math.min(Math.max(want.h, w.minSz?.h ?? 0), maxH),
  };
  let { x, y } = spot ?? w.pos;
  if (first && !spot) {
    const zone = vw >= 1000 ? vw - 200 : vw;
    x = Math.round((zone - sz.w) / 2) + w.pos.x;
    y = Math.round((maxH - sz.h) / 2) + w.pos.y;
  }
  const pos = {
    x: Math.max(first ? 12 : 0, Math.min(x, vw - sz.w - 12)),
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
        ? { ...w, ...(w.isOpen && !w.isMin ? {} : fitToViewport(w)), isOpen: true, isMin: false, minning: false, closing: false, unasked: false, z: nz() }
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
      return s.map(w => w.id === a.id ? { ...w, ...fitToViewport(w), isMin: false, minning: false, z: nz() } : w);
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
      return s.map(w => ({ ...w, ...(w.isOpen && !w.isMin ? {} : fitToViewport(w)), isOpen: true, isMin: false, minning: false, closing: false, z: nz() }));
    case 'CLOSE_ALL':
      return s.map(w => ({ ...w, isOpen: false, isMin: false, isMax: false, minning: false, closing: false }));
    case 'MIN_ALL':
      return s.map(w => w.isOpen && !w.isMin ? { ...w, isMin: true, minning: false } : w);
    case 'OPEN_AT': {
      const newSz = (a.w && a.h) ? { w: a.w, h: a.h } : s.find(w => w.id === a.id)!.sz;
      return s.map(w => w.id === a.id ? {
        ...w, isOpen: true, isMin: false, minning: false, closing: false, unasked: true, z: nz(),
        pos: { x: a.x, y: a.y }, sz: newSz, defPos: { x: a.x, y: a.y }, defSz: newSz, placed: true,
      } : w);
    }
    case 'REFIT':
      return s.map(w => w.isOpen && !w.isMin ? { ...w, ...fitToViewport(w) } : w);
    case 'ARRANGE': {
      const open = s.filter(w => w.isOpen && !w.isMin);
      if (!open.length) return s;
      const width = window.innerWidth - 24;
      const height = Math.max(1, window.innerHeight - 28 - 110);
      const minW = Math.max(...open.map(w => w.minSz?.w ?? 320));
      const minH = Math.max(...open.map(w => w.minSz?.h ?? 200));
      const gap = 10;
      // Prefer a square grid. If the windows cannot fit, cascade within
      // each available cell so the contents retain their minimum size.
      const maxCols = Math.max(1, Math.floor((width + gap) / (minW + gap)));
      const maxRows = Math.max(1, Math.floor((height + gap) / (minH + gap)));
      const cols = Math.min(maxCols, Math.max(Math.ceil(Math.sqrt(open.length)), Math.ceil(open.length / maxRows)));
      const rows = Math.min(maxRows, Math.ceil(open.length / cols));
      const cellW = Math.floor((width + gap) / cols);
      const cellH = Math.floor((height + gap) / rows);
      const layers = Math.ceil(open.length / (cols * rows));
      const offsetX = Math.max(0, Math.min(28 * (layers - 1), cellW - gap - minW));
      const offsetY = Math.max(0, Math.min(28 * (layers - 1), cellH - gap - minH));
      return s.map(w => {
        const i = open.indexOf(w);
        if (i < 0) return w;
        const depth = layers === 1 ? 0 : Math.floor(i / (cols * rows)) / (layers - 1);
        const x = 12 + (i % cols) * cellW + Math.round(offsetX * depth);
        const y = (Math.floor(i / cols) % rows) * cellH + Math.round(offsetY * depth);
        return { ...w, isMax: false, pos: { x, y }, sz: { w: cellW - gap - offsetX, h: cellH - gap - offsetY } };
      });
    }
    default:
      return s;
  }
}

// active: open full size. Otherwise it is running small in the home page's tile,
// where it can be watched but not used.
export default function Desktop({ active, out }: { active: boolean; out: MutableRefObject<Out> }) {
  const dark = useDark();
  const isMobile  = useSyncExternalStore<boolean | null>(subscribeResize, isMobileSnapshot, unknownSnapshot);
  const gallery = usePhotoGallery(aboutPhotos.length, isMobile === true);
  const openPhoto = gallery.show;
  const isCompact = useSyncExternalStore(subscribeResize, isCompactSnapshot, serverSnapshot);
  const isWide    = useSyncExternalStore(subscribeResize, isWideSnapshot,    serverSnapshot);
  const isRow     = useSyncExternalStore(subscribeResize, isRowSnapshot,     serverSnapshot);
  const [wins, dispatch] = useReducer(winReducer, undefined, () => (lastWins ? settled(lastWins) : initWins()));
  const initialized = useRef(false);
  useIsoLayoutEffect(() => {
    if (isMobile !== false) return;
    const refit = () => { if (!isMobileSnapshot()) dispatch({ type: 'REFIT' }); };
    refit();
    return subscribeResize(refit);
  }, [isMobile]);
  useEffect(() => { if (initialized.current) lastWins = wins; }, [wins]);
  const [calPop, setCalPop]   = useState(false);
  const [wallpaper, setWallpaper] = useState<WallpaperVariant>(WALLPAPERS[0].id);
  const [customWallpaper, setCustomWallpaper] = useState<string | null>(null);
  const [recentApps, setRecentApps] = useState<string[]>([]);
  // Don't save until the stored values have been read
  const [prefsReady, setPrefsReady] = useState(false);

  // Restore saved settings before paint, so arriving from another page doesn't
  // flash the default wallpaper
  useIsoLayoutEffect(() => {
    const wp = readPreference('mac-wallpaper');
    if (wp && WALLPAPERS.some(w => w.id === wp)) setWallpaper(wp as WallpaperVariant);
    try {
      const saved = JSON.parse(readPreference('recentApps') || '[]');
      if (Array.isArray(saved)) {
        setRecentApps(saved.filter((id): id is string => typeof id === 'string' && EXTRA_APP_IDS.has(id)).slice(0, 3));
      }
    } catch {}
    setPrefsReady(true);
  }, []);
  useEffect(() => { if (prefsReady) writePreference('recentApps', JSON.stringify(recentApps)); }, [recentApps, prefsReady]);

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
    dispatch({ type: 'FOCUS', id });
  }, []);

  // Focus follows the frontmost visible window
  const top = wins.reduce<Win | null>(
    (a, w) => (w.isOpen && !w.isMin && !w.closing && (!a || w.z > a.z) ? w : a), null);
  const front = useRef(top);
  front.current = active ? top : null;

  const openWin = useCallback((id: string) => {
    dispatch({ type: 'OPEN', id });
  }, []);

  // The first screen: work already open. A deep link (/mac?app=sketch) opens
  // that app alone instead.
  useEffect(() => {
    if (isMobile !== false || initialized.current) return;
    const raf = window.requestAnimationFrame(() => {
      if (isMobileSnapshot()) return;
      initialized.current = true;
      const url = new URL(window.location.href);
      const raw = url.searchParams.get('app')?.toLowerCase();
      const target = raw === 'paint' ? 'sketch' : raw;
      if (active && target && WIN_DEFS.some(d => d.id === target)) {
        url.searchParams.delete('app');
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
        openWin(target);
        return;
      }
      if (lastWins) return;
      arrival(window.innerWidth, window.innerHeight).forEach(at => dispatch({ type: 'OPEN_AT', ...at }));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isMobile, active, openWin]);

  useAhead(active && isMobile === false, WINDOWS);

  // In its tile the Mac shows once, by itself, that it works
  useEffect(() => {
    if (active) opened = true;
    if (opened || isMobile !== false || still()) return;
    const timer = window.setTimeout(() => typeInTerminal('SELECT name, issuer FROM certifications;'), 2600);
    return () => window.clearTimeout(timer);
  }, [active, isMobile]);

  // Shift chords only; ⌘W, ⌘M and ⌘Q belong to the browser
  useEffect(() => {
    if (isMobile !== false || !active) return;
    const handler = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || !e.shiftKey) return;
      // e.key is uppercase with Shift held
      const k = e.key.toLowerCase();
      if (k === 'o') { e.preventDefault(); dispatch({ type: 'OPEN_ALL' }); }
      if (k === 'a') { e.preventDefault(); dispatch({ type: 'ARRANGE' }); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isMobile, active]);

  const toggleDark = useCallback((v: boolean | ((prev: boolean) => boolean)) => {
    setTheme(typeof v === 'function' ? v(isDark()) : v);
  }, []);

  const selectWallpaper = useCallback((w: WallpaperVariant) => {
    setCustomWallpaper(null);
    setWallpaper(w);
    writePreference('mac-wallpaper', w);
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
    about:      <AboutWindow      dark={dark} onOpen={openWin} openPhoto={openPhoto} />,
    projects:   <ProjectsWindow   dark={dark} />,
    experience: <ExperienceWindow dark={dark} />,
    skills:     <SkillsWindow     dark={dark} onOpen={openWin} />,
    contact:    <ContactWindow    dark={dark} />,
    photos:     <PhotosWindow     dark={dark} onOpen={openWin} />,
    weather:    <WeatherWindow />,
    sketch:     <SketchWindow     dark={dark} onOpen={openWin} onSetWallpaper={setCustomWallpaper} hasCustomWallpaper={!!customWallpaper} />,
    terminal:   <TerminalWindow   dark={dark} setDark={toggleDark} setWallpaper={selectWallpaper} onOpen={openWin} takesKeys={() => front.current?.id === 'terminal' && !front.current.unasked} />,
    desk:       <DeskWindow       isFront={() => front.current?.id === 'desk'} putAway={() => dispatch({ type: 'MIN_START', id: 'desk' })} />,
  }), [dark, openWin, openPhoto, customWallpaper, toggleDark, selectWallpaper]);

  const desktop = (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden' }}>
      {/* Desktop only; phones never load the wallpaper */}
      {isMobile === false && <Wallpaper dark={dark} variant={wallpaper} customBg={customWallpaper} />}

      {!isMobile && <MenuBar
        active={active} dark={dark} setDark={toggleDark} wins={wins} dispatch={dispatch}
        calPop={calPop} setCalPop={setCalPop}
        wallpaper={wallpaper} setWallpaper={selectWallpaper}
        hasCustomWallpaper={!!customWallpaper}
      />}

      <div
        // Clicks inside windows bubble here too; only the empty desktop moves them aside
        data-desktop=""
        onClick={e => {
          if (e.target !== e.currentTarget) return;
          setRevealed(r => !r && shown.length > 0);
        }}
        style={{ position: 'fixed', top: MENU_BAR_H, left: 0, right: 0, bottom: DOCK_SPACE, zIndex: 1 }}
      >
        {!isMobile && wallpaper === 'bubbles' && !customWallpaper && <BubbleField dark={dark} />}

        {!isMobile && isWide && <DesktopPhotos dark={dark} openPhoto={openPhoto} />}

        {wins.map(win => (
          <WinShell
            key={win.id}
            win={win}
            suspended={isMobile === true}
            dark={dark}
            dispatch={dispatch}
            focused={!revealed && win.id === top?.id}
            away={revealed}
            onFocus={focus}
          >
            {CONTENT[win.id as keyof typeof CONTENT]}
          </WinShell>
        ))}

        {/* A row in tall narrow windows, hidden on other compact widths; desktop only */}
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

      {!isMobile && <Dock
        wins={wins}
        dark={dark}
        dispatch={dispatch}
        recentApps={recentApps}
        onRemoveRecent={removeRecent}
        onClearRecent={clearRecent}
      />}

      {isMobile === false && gallery.index !== null && <Lightbox gallery={gallery} index={gallery.index} />}
      {!isMobile && active && <WelcomeNote />}
      {!isMobile && <ResumeDialog dark={dark} />}
    </div>
  );

  // The wrappers keep their slots so the chosen layout isn't remounted. The
  // address is only the phone's to read once it is a phone.
  const pending = isMobile === null;
  return (
    <>
      {isMobile !== false && (
        <div className={pending ? 'ssr-mobile' : undefined}>
          <MobileView active={active && isMobile === true} dark={dark} gallery={gallery} setDark={(v: boolean) => toggleDark(v)} paper={wallpaper} setPaper={selectWallpaper} out={out} />
        </div>
      )}
      <div hidden={isMobile === true} className={pending ? 'ssr-desktop' : undefined}>
        {desktop}
      </div>
    </>
  );
}

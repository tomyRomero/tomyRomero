'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MutableRefObject } from 'react';
import { flushSync } from 'react-dom';
import { projects } from '@/constants';
import { focusOn, still, useIsoLayoutEffect } from '@/components/effects';
import { onDemand, useAhead } from '@/components/onDemand';
import { onEdge, watchPull } from '@/components/pull';
import type { Out } from '@/components/home/Stage';
import { T } from '@/components/mac/tokens';
import { visit } from '@/components/visit';
import ResumeDialog from '@/components/mac/ResumeDialog';
import AboutWindow from '@/components/mac/windows/AboutWindow';
import { requestExperienceSection } from '@/components/mac/windows/windowBus';
import type { WallpaperVariant } from '@/components/mac/wallpaperList';
import AboutProfile from '@/components/AboutProfile';
import { projectApp, projectOf, type AppId, type Part } from '@/components/mobile/Home';
import HomeScreen, { type Front } from '@/components/mobile/HomeScreen';
import Screen, { HomeButton } from '@/components/mobile/Screen';
import PhotoViewer from '@/components/mobile/PhotoViewer';
import WorkScreen, { type Filter } from '@/components/mobile/WorkScreen';
import ContactScreen from '@/components/mobile/ContactScreen';
import ExperienceScreen from '@/components/mobile/ExperienceScreen';
import ResumeScreen from '@/components/mobile/ResumeScreen';
import SkillsScreen from '@/components/mobile/SkillsScreen';
import { GroupLabel } from '@/components/mobile/Group';
import { Zoom } from '@/components/mobile/zoom';
import h from '@/components/mobile/home.module.css';
import styles from '@/components/mobile/mobile.module.css';
import type { PhotoGallery } from '@/components/usePhotoGallery';

// Behind each app, light and dark: what shows before its own page has drawn,
// and through the sidebars of the Mac's windows
const APPS: Record<string, [title: string, light: string, dark: string]> = {
  about: ['About Me', '#fff', '#212124'], work: ['Projects', '#f2f2f7', '#141416'], experience: ['Experience', '#f2f2f7', '#000'],
  contact: ['Contact', '#f2f2f7', '#141416'], skills: ['Skills', '#f2f2f7', '#000'], photos: ['Photos', '#fff', '#1c1c1f'],
  weather: ['Weather', '#33314b', '#33314b'], desk: ['My Desk', '#22c1c6', '#22c1c6'], resume: ['Resume', '#e9e9ee', '#2a2a2e'],
};
const PROJECT: [string, string] = ['#f6f4ee', '#0e0f12'];

// A project's address is its title. Older links use #work for Projects, and the
// Mac's own links name its windows (/mac?app=projects).
function appNamed(name: string | null): AppId | null {
  if (!name) return null;
  if (name === 'projects') return 'work';
  const project = projects.find(p => p.title === name);
  return project ? projectApp(project.title) : name in APPS ? (name as AppId) : null;
}
const nameOf = (id: AppId) => projectOf(id) ?? id;
const appFromHash = () => {
  // A percent sign that stands for nothing can't be read
  try { return appNamed(decodeURIComponent(window.location.hash.slice(1))); } catch { return null; }
};

const WeatherWidget = onDemand(() => import('@/components/mac/Widgets').then(m => m.WeatherWidget));
const PhotosWidget  = onDemand(() => import('@/components/mac/Widgets').then(m => m.PhotosWidget));

const PhotosApp   = onDemand(() => import('@/components/mac/Widgets').then(m => m.PhotosWindow));
const WeatherApp  = onDemand(() => import('@/components/mac/Widgets').then(m => m.WeatherWindow));
const DeskApp     = onDemand(() => import('@/components/table/DeskWindow').then(m => m.DeskApp));
const ProjectPage = onDemand(() => import('@/components/ProjectPage').then(m => m.default));
// A tablet has room for the Mac's own windows
const ProjectsWindow   = onDemand(() => import('@/components/mac/windows/ProjectsWindow').then(m => m.default));
const ExperienceWindow = onDemand(() => import('@/components/mac/windows/ExperienceWindow').then(m => m.default));
const SkillsWindow     = onDemand(() => import('@/components/mac/windows/SkillsWindow').then(m => m.default));
const ContactWindow    = onDemand(() => import('@/components/mac/windows/ContactWindow').then(m => m.default));
const LATER = [PhotosApp, WeatherApp, DeskApp, ProjectPage];
const LATER_TABLET = [...LATER, ProjectsWindow, ExperienceWindow, SkillsWindow, ContactWindow];

const TABLET = '(min-width: 600px) and (min-height: 600px)';   // home.module.css has the same line
const watchTablet = (changed: () => void) => {
  const q = window.matchMedia(TABLET);
  q.addEventListener('change', changed);
  return () => q.removeEventListener('change', changed);
};

const withoutApp = () => {
  const rest = { ...((window.history.state ?? {}) as Record<string, unknown>) };
  delete rest.mApp;
  return rest;
};

// Outlives the component, so Back from a project page lands where you were
const appScroll: Record<string, number> = {};
let taught = false;   // the hint about swiping up shows once

// active: open at /mac. Small in the home page's tile it ignores the address,
// whose #names are the page's own sections there.
// out: the way back to what the phone was opened from.
export default function MobileView({ active, dark, setDark, paper, setPaper, gallery, out }: {
  active: boolean; dark: boolean; setDark: (v: boolean) => void; paper: WallpaperVariant; setPaper: (p: WallpaperVariant) => void;
  gallery: PhotoGallery; out: MutableRefObject<Out>;
}) {
  const tk = T(dark);
  const tablet = useSyncExternalStore(watchTablet, () => window.matchMedia(TABLET).matches, () => false);
  const [app, setApp] = useState<AppId | null>(null);
  const [workFilter, setWorkFilter] = useState<Filter>('all');
  const [loaded, setLoaded] = useState<AppId[]>([]);   // apps stay mounted once opened
  const [teach, setTeach] = useState(false);
  const [part, setPart] = useState<Part>();   // where in the app it opened
  const appRef = useRef(app);
  appRef.current = app;
  const root = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const skin = useRef<HTMLDivElement>(null);
  const zoom = useRef<Zoom | null>(null);
  const front = useRef<Front>(null);
  const opener = useRef<HTMLElement | null>(null);   // the icon that opened the app
  const pushed = useRef(false);     // whether we pushed a history entry
  const backing = useRef(false);    // on the way back to the home entry, which the browser reports later
  const late = useRef<AppId | null>(null);   // the app still to focus its Home button
  const scrollers = useRef<Record<string, HTMLDivElement | null>>({});
  const saved = useRef(appScroll);

  useAhead(active, tablet ? LATER_TABLET : LATER);

  const iconOf = (id: AppId) => home.current?.querySelector<HTMLButtonElement>(`button[data-app="${id}"]`) ?? null;
  const keepScroll = () => {
    const id = appRef.current;
    const el = id && scrollers.current[id];
    if (id && el) saved.current[id] = el.scrollTop;
  };
  const put = (id: AppId) => {
    setApp(id);
    setLoaded(l => (l.includes(id) ? l : [...l, id]));
  };
  const address = (id: AppId) => [{ ...window.history.state, mApp: id }, '', `#${encodeURIComponent(nameOf(id))}`] as const;
  const push = (id: AppId) => { window.history.pushState(...address(id)); pushed.current = true; };

  // An app that loads as it first opens has no Home button yet: it asks again
  // once it does
  const focusHome = (id: AppId) => {
    const button = document.getElementById(`m-${id}`)?.querySelector<HTMLElement>('[data-home]');
    late.current = button ? null : id;
    focusOn(button);
  };
  const homeReady = (id: AppId) => () => { if (late.current === id) focusHome(id); };

  // Where the open app goes when it goes home
  const homeTo = (icon: HTMLElement | null) => {
    opener.current = icon;
    front.current?.turnTo(icon);
    zoom.current!.retarget(icon);
  };
  const toEducation = () => document.getElementById('m-education')?.scrollIntoView({ block: 'start' });
  const show = (id: AppId, from: HTMLElement | null, at?: Part) => {
    if (zoom.current!.leaving) zoom.current!.land();
    opener.current = from;
    if (at === 'mess') visit.messy = true;
    if (at === 'education') { saved.current.experience = 0; requestExperienceSection(at); }
    flushSync(() => { put(id); setPart(at); });
    if (at === 'education') toEducation();
    zoom.current!.launch(from, true);
    focusHome(id);
    // The desk has a hint of its own
    if (!taught && id !== 'desk' && !still()) { taught = true; setTeach(true); }
  };
  const hide = () => {
    if (!appRef.current || zoom.current!.leaving) return;
    homeTo(opener.current?.isConnected ? opener.current : iconOf(appRef.current));
    zoom.current!.goHome();
  };
  // The address goes home, and popstate then closes the app if a finger hasn't
  const leaveAddress = () => {
    if (pushed.current) { backing.current = true; window.history.back(); return; }
    window.history.replaceState(withoutApp(), '', window.location.pathname + window.location.search);
    hide();
  };
  const goHome = () => { if (!backing.current && !zoom.current!.leaving) leaveAddress(); };

  const open = (id: AppId, from: HTMLElement | null, at?: Part) => {
    if (backing.current || (appRef.current && !zoom.current!.leaving)) return;
    push(id);
    show(id, from ?? iconOf(id), at);
  };
  // Switch apps without adding a history entry
  const switchTo = (id: AppId) => {
    if (!appRef.current || appRef.current === id) return;
    keepScroll();
    window.history.replaceState(...address(id));
    flushSync(() => put(id));
    if (!still()) layer.current?.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    homeTo(iconOf(id));
    focusHome(id);
  };
  // The Mac's windows call Projects by its own name
  const openWindow = (id: string) => { const to = appNamed(id); if (to) switchTo(to); };

  const told = useRef({ onOpened: () => {}, onHome: () => {}, onStay: () => {}, onLanded: () => {} });
  told.current = {
    // Opened from a notification it goes home to its own icon, as that is put away under it
    onOpened: () => {
      front.current?.close();
      if (appRef.current && !home.current!.contains(opener.current)) homeTo(iconOf(appRef.current));
    },
    onHome: leaveAddress,
    onStay: () => { if (appRef.current) push(appRef.current); },
    onLanded: () => {
      keepScroll();
      flushSync(() => { setApp(null); setTeach(false); });
      focusOn(opener.current);
    },
  };

  useIsoLayoutEffect(() => {
    const z = new Zoom(
      { root: root.current!, home: home.current!, wall: wall.current!, dim: dim.current!, app: layer.current!, skin: skin.current! },
      { onOpened: () => told.current.onOpened(), onHome: () => told.current.onHome(), onStay: () => told.current.onStay(), onLanded: () => told.current.onLanded() },
    );
    zoom.current = z;
    const unwatch = watchPull(root.current!, '[data-bar]', {
      ready: (_, y) => !z.open && !!front.current?.free() && onEdge(y, root.current!.clientHeight) && 'up',
      take: (...at) => out.current.take(...at),
      drag: (...at) => out.current.drag(...at),
      letGo: speed => out.current.letGo(speed),
    });
    // Focus is moved along with what a finger opens and closes, and Safari would ring it
    const el = root.current!, listening = new AbortController(), how = { capture: true, passive: true, signal: listening.signal };
    el.addEventListener('touchstart', () => { el.dataset.touched = ''; }, how);
    addEventListener('keydown', () => { delete el.dataset.touched; }, how);
    return () => { z.dispose(); unwatch(); listening.abort(); };
  }, [out]);

  const idle = useCallback(() => !zoom.current?.open, []);

  // Give deep links a home entry so Back closes the app.
  useIsoLayoutEffect(() => {
    if (!active) return;
    const url = new URL(window.location.href);
    const id = appFromHash() ?? appNamed(url.searchParams.get('app')?.toLowerCase() ?? null);
    url.searchParams.delete('app');
    backing.current = false;
    if (!id) { zoom.current!.close(); pushed.current = false; setApp(null); return; }
    if (window.history.state?.mApp !== id) {
      window.history.replaceState(withoutApp(), '', url.pathname + url.search);
      push(id);
    }
    pushed.current = true;
    put(id);
    opener.current = iconOf(id);
    zoom.current!.launch(opener.current, false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onPop = () => {
      backing.current = false;
      if (window.location.pathname !== '/mac') return;
      const id = appFromHash();
      if (id === appRef.current && !zoom.current!.leaving) return;
      if (!id) { pushed.current = false; hide(); return; }
      pushed.current = window.history.state?.mApp === id;
      if (appRef.current && !zoom.current!.leaving) switchTo(id);
      else show(id, iconOf(id));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    if (!teach) return;
    const timer = setTimeout(() => setTeach(false), 3400);
    return () => clearTimeout(timer);
  }, [teach]);

  useIsoLayoutEffect(() => {
    const el = app && scrollers.current[app];
    if (el) el.scrollTop = saved.current[app] ?? 0;
  }, [app]);
  useIsoLayoutEffect(() => keepScroll, []);

  const keep = (id: AppId) => (el: HTMLDivElement | null) => { scrollers.current[id] = el; };
  const [, light, night] = app ? APPS[app] ?? ['', ...PROJECT] : ['', '', ''];

  const section = (id: AppId, children: React.ReactNode, className?: string) => (
    <section key={id} id={`m-${id}`} aria-label={projectOf(id) ?? APPS[id][0]} hidden={app !== id} className={className}>{children}</section>
  );
  const screen = (id: AppId, children: React.ReactNode) => section(id, (
    <Screen title={APPS[id][0]} dark={dark} setDark={setDark} onHome={goHome} scrollRef={keep(id)}>{children}</Screen>
  ));
  const mac = (id: AppId, children: React.ReactNode) => loaded.includes(id) && section(id, (
    <>
      <div className={h.wayHome}><HomeButton onClick={goHome} color={id === 'weather' ? '#fff' : tk.accent} /></div>
      {children}
    </>
  ), `mac-window ${h.window}`);

  return (
    <div data-rest={active ? undefined : ''} style={{ position: 'fixed', inset: 0, color: tk.label, fontFamily: 'var(--font-sans), sans-serif' }}>
      <div ref={root} className={`${h.root} ${teach ? h.teach : ''}`}>
        <HomeScreen
          active={active} app={app} idle={idle} dark={dark} setDark={setDark} paper={paper} setPaper={setPaper} open={open}
          root={root} wall={wall} home={home} front={front}
        />
        <div ref={dim} className={h.dim} />

        <div ref={layer} className={h.app} data-closed={app ? undefined : ''} style={{
          background: dark ? night : light, ['--behind' as string]: dark ? night : light, ['--mobile-group' as string]: dark ? '#1c1c1e' : '#fff',
        }}>
          {tablet ? (
            <>
              {mac('about', <AboutWindow dark={dark} onOpen={openWindow} openPhoto={gallery.show} />)}
              {mac('work', <ProjectsWindow dark={dark} />)}
              {mac('experience', <ExperienceWindow dark={dark} />)}
              {mac('contact', <ContactWindow dark={dark} />)}
              {mac('skills', <SkillsWindow dark={dark} onOpen={openWindow} />)}
              {mac('photos', <PhotosApp dark={dark} onOpen={openWindow} />)}
              {mac('weather', <WeatherApp />)}
            </>
          ) : (
            <>
              {section('about', (
                <AboutProfile
                  dark={dark} openPhoto={gallery.show}
                  phone={{ scrollRef: keep('about'), onHome: goHome }}
                  onContact={() => switchTo('contact')}
                  onExperience={part => {
                    saved.current.experience = 0;
                    switchTo('experience');
                    if (part === 'education') toEducation();
                  }}
                >
                  <GroupLabel dark={dark}>Widgets</GroupLabel>
                  <div className={styles.widgets}>
                    <div><WeatherWidget dark={dark} onOpen={() => switchTo('weather')} fluid /></div>
                    <div><PhotosWidget dark={dark} onOpen={() => switchTo('photos')} fluid /></div>
                  </div>
                </AboutProfile>
              ))}
              {screen('work', <WorkScreen dark={dark} filter={workFilter} setFilter={setWorkFilter} />)}
              {screen('experience', <ExperienceScreen dark={dark} />)}
              {screen('contact', <ContactScreen dark={dark} />)}
              {screen('skills', <SkillsScreen dark={dark} />)}
              {loaded.includes('photos') && section('photos',
                <PhotosApp dark={dark} onOpen={() => {}} nav={<HomeButton onReady={homeReady('photos')} onClick={goHome} color={tk.accent} />} />)}
              {loaded.includes('weather') && section('weather',
                <WeatherApp nav={<HomeButton onReady={homeReady('weather')} onClick={goHome} color="#fff" />} />)}
            </>
          )}
          {loaded.includes('resume') && section('resume', <ResumeScreen dark={dark} onHome={goHome} scrollRef={keep('resume')} />)}
          {projects.map(({ title }) => {
            const id = projectApp(title);
            return loaded.includes(id) && section(id, <ProjectPage title={title} dark={dark} onBack={goHome} app={{ scrollRef: keep(id), ready: homeReady(id) }} />);
          })}
          {app === 'desk' && section('desk',
            <DeskApp isFront={() => appRef.current === 'desk'} putAway={goHome} ready={homeReady('desk')} start={part === 'ball' ? part : undefined} />)}
          <span className={h.hint} aria-hidden="true"><b>Swipe up to go home</b></span>
        </div>
        <div ref={skin} className={h.skin} aria-hidden="true" />
        {/* An open app has a Home button of its own */}
        <button
          type="button" data-bar="" data-pale={(app ? (dark ? app !== 'desk' : app === 'weather') : dark || paper === 'bubbles' || paper === 'dynamic') || undefined} className={h.bar}
          aria-hidden={app ? true : undefined} tabIndex={app ? -1 : undefined} aria-label="Put the iPhone down" onClick={() => { if (app) goHome(); else if (!front.current?.close()) out.current.leave(); }}
        ><i /></button>
        <i className={h.island} />
      </div>

      <ResumeDialog dark={dark} touch />
      <PhotoViewer gallery={gallery} />
    </div>
  );
}

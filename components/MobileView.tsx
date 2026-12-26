'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MutableRefObject } from 'react';
import { flushSync } from 'react-dom';
import { projects } from '@/constants';
import { focusOn, still, useIsoLayoutEffect } from '@/components/effects';
import { onDemand, useAhead } from '@/components/onDemand';
import { onEdge, watchPull } from '@/components/pull';
import type { Out } from '@/components/home/Stage';
import { T } from '@/components/mac/tokens';
import { shownAlready } from '@/components/nav';
import { visit } from '@/components/visit';
import ResumeDialog from '@/components/mac/ResumeDialog';
import AboutWindow from '@/components/mac/windows/AboutWindow';
import { requestExperienceSection } from '@/components/mac/windows/windowBus';
import type { WallpaperVariant } from '@/components/mac/wallpaperList';
import AboutProfile from '@/components/AboutProfile';
import { projectApp, projectOf, type AppId, type Part } from '@/components/mobile/Home';
import HomeScreen, { type Front } from '@/components/mobile/HomeScreen';
import Screen, { Bar, BarEnd, Heading, HomeButton, ThemeButton } from '@/components/mobile/Screen';
import PhotoViewer from '@/components/mobile/PhotoViewer';
import WorkScreen, { type Filter } from '@/components/mobile/WorkScreen';
import ContactScreen from '@/components/mobile/ContactScreen';
import ExperienceScreen from '@/components/mobile/ExperienceScreen';
import ResumeScreen from '@/components/mobile/ResumeScreen';
import SkillsScreen from '@/components/mobile/SkillsScreen';
import { GroupLabel } from '@/components/mobile/Group';
import { Zoom } from '@/components/mobile/zoom';
import { TABLET, watchMedia } from '@/components/home/Device';
import h from '@/components/mobile/home.module.css';
import styles from '@/components/mobile/mobile.module.css';
import type { PhotoGallery } from '@/components/usePhotoGallery';

// Behind each app, light and dark: its page on the phone, and what shows through
// the sidebars of the Mac's windows on a tablet
const NIGHT = '#141416';
const APPS: Record<string, [title: string, light: string, dark: string]> = {
  about: ['About Me', '#fff', NIGHT], work: ['Projects', '#f2f2f7', NIGHT], experience: ['Experience', '#f2f2f7', NIGHT],
  contact: ['Contact', '#f2f2f7', NIGHT], skills: ['Skills', '#f2f2f7', NIGHT], photos: ['Photos', '#fff', NIGHT],
  weather: ['Weather', '#33314b', '#33314b'], desk: ['My Desk', 'var(--desk)', 'var(--desk)'], resume: ['Resume', '#e9e9ee', NIGHT],
};
const PROJECT: [string, string] = ['#f2f2f7', NIGHT];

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
const ProjectScreen = onDemand(() => import('@/components/mobile/ProjectScreen').then(m => m.default));
// A tablet has room for the Mac's own windows
const ProjectsWindow   = onDemand(() => import('@/components/mac/windows/ProjectsWindow').then(m => m.default));
const ExperienceWindow = onDemand(() => import('@/components/mac/windows/ExperienceWindow').then(m => m.default));
const SkillsWindow     = onDemand(() => import('@/components/mac/windows/SkillsWindow').then(m => m.default));
const ContactWindow    = onDemand(() => import('@/components/mac/windows/ContactWindow').then(m => m.default));
const LATER = [PhotosApp, WeatherApp, DeskApp, ProjectScreen];
const LATER_TABLET = [...LATER, ProjectsWindow, ExperienceWindow, SkillsWindow, ContactWindow];

const watchTablet = watchMedia(TABLET);

const withoutApp = () => {
  const rest = { ...((window.history.state ?? {}) as Record<string, unknown>) };
  delete rest.mApp;
  delete rest.mFrom;
  return rest;
};

// Outlives the component, so that an app is where it was left after the phone is put down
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
  const device = tablet ? 'iPad' : 'iPhone';
  const [app, setApp] = useState<AppId | null>(null);
  const [from, setFrom] = useState<AppId>();   // the app it was opened from inside, which is one step back
  const [workFilter, setWorkFilter] = useState<Filter>('all');
  const [loaded, setLoaded] = useState<AppId[]>([]);   // apps stay mounted once opened
  const [teach, setTeach] = useState(false);
  const [part, setPart] = useState<Part>();   // where in the app it opened
  const appRef = useRef(app), fromRef = useRef(from);
  appRef.current = app;
  fromRef.current = from;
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
  const inner = useRef<HTMLElement | null>(null);    // what opened an app from inside another
  const late = useRef<AppId | null>(null);   // the app still to focus its Home button
  const scrollers = useRef<Record<string, HTMLDivElement | null>>({});
  const saved = useRef(appScroll);

  // The page itself calls it My Mac (mac/page.tsx)
  useEffect(() => { if (active) document.title = document.title.replace(/^My \w+/, `My ${device}`); }, [active, device]);

  useAhead(active, tablet ? LATER_TABLET : LATER);

  const iconOf = (id: AppId) => home.current?.querySelector<HTMLButtonElement>(`button[data-app="${id}"]`) ?? null;
  const keepScroll = () => {
    const id = appRef.current;
    const el = id && scrollers.current[id];
    if (id && el) saved.current[id] = el.scrollTop;
  };
  const put = (id: AppId, inside?: AppId) => {
    setApp(id);
    setFrom(inside);
    setLoaded(l => (l.includes(id) ? l : [...l, id]));
  };
  const address = (id: AppId, inside?: AppId) => [{ ...window.history.state, mApp: id, mFrom: inside }, '', `#${encodeURIComponent(nameOf(id))}`] as const;
  const push = (id: AppId, inside?: AppId) => { window.history.pushState(...address(id, inside)); pushed.current = true; };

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
  const show = (id: AppId, icon: HTMLElement | null, at?: Part, inside?: AppId) => {
    if (zoom.current!.leaving) zoom.current!.land();
    opener.current = icon;
    if (at === 'mess') visit.messy = true;
    if (at === 'education') { saved.current.experience = 0; requestExperienceSection(at); }
    flushSync(() => { put(id, inside); setPart(at); });
    if (at === 'education') toEducation();
    zoom.current!.launch(icon, true);
    focusHome(id);
    // The desk has a hint of its own, and it would cover the buttons at the bottom of these two
    if (!taught && !['desk', 'resume', 'contact'].includes(id) && !still()) { taught = true; setTeach(true); }
  };
  const hide = () => {
    if (!appRef.current || zoom.current!.leaving) return;
    homeTo(opener.current?.isConnected ? opener.current : iconOf(appRef.current));
    zoom.current!.goHome();
  };
  // The address goes home, and popstate then closes the app if a finger hasn't
  const leaveAddress = () => {
    if (pushed.current) { backing.current = true; window.history.go(window.history.state?.mFrom ? -2 : -1); return; }
    window.history.replaceState(withoutApp(), '', window.location.pathname + window.location.search);
    hide();
  };
  const goHome = () => { if (!backing.current && !zoom.current!.leaving) leaveAddress(); };
  const goBack = () => { if (!backing.current && !zoom.current!.leaving) { backing.current = true; window.history.back(); } };

  const open = (id: AppId, icon: HTMLElement | null, at?: Part) => {
    if (backing.current || (appRef.current && !zoom.current!.leaving)) return;
    push(id);
    show(id, icon ?? iconOf(id), at);
  };
  // From one app to another. One opened from inside this one comes in from the
  // right, and goes back the way it came.
  const turnTo = (id: AppId, inside?: AppId, quiet = still()) => {
    const was = appRef.current, way = inside && inside === was ? 1 : fromRef.current === id ? -1 : 0;
    keepScroll();
    flushSync(() => put(id, inside));
    if (!quiet) {
      if (way) document.getElementById(`m-${id}`)?.animate([{ opacity: 0, transform: `translateX(${way * 56}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.85,.25,1)' });
      else layer.current?.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
    homeTo(iconOf(id));
    // Back at what opened the other one
    if (way < 0 && document.getElementById(`m-${id}`)!.contains(inner.current)) focusOn(inner.current); else focusHome(id);
  };
  // In place of this app, without adding a history entry
  const switchTo = (id: AppId) => {
    if (!appRef.current || appRef.current === id) return;
    window.history.replaceState(...address(id));
    turnTo(id);
  };
  // Over this app, which Back then returns to
  const openInside = (id: AppId) => {
    const inside = appRef.current;
    if (!inside || backing.current || zoom.current!.leaving) return;
    inner.current = document.activeElement as HTMLElement | null;
    push(id, inside);
    turnTo(id, inside);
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
    onStay: () => {
      if (from) push(from);
      if (appRef.current) push(appRef.current, from);
    },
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
    put(id, window.history.state?.mFrom);
    opener.current = iconOf(id);
    zoom.current!.launch(opener.current, false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onPop = (e: PopStateEvent) => {
      backing.current = false;
      if (window.location.pathname !== '/mac') return;
      const id = appFromHash();
      if (id === appRef.current && !zoom.current!.leaving) return;
      if (!id) { pushed.current = false; hide(); return; }
      const { mApp, mFrom } = window.history.state ?? {};
      pushed.current = mApp === id;
      if (!pushed.current) window.history.replaceState(...address(id));
      if (appRef.current && !zoom.current!.leaving) turnTo(id, mFrom, shownAlready(e) || still());
      else show(id, iconOf(id), undefined, mFrom);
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
      <div className={h.wayHome}>
        <HomeButton onClick={goHome} color={id === 'weather' ? '#fff' : tk.accent} />
        {id !== 'weather' && <ThemeButton dark={dark} setDark={setDark} small />}
      </div>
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
          background: dark ? night : light, ['--behind' as string]: dark ? night : light, ['--mobile-group' as string]: dark ? '#1f1f22' : '#fff',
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
                  phone={{
                    scrollRef: keep('about'),
                    bar: (tucked, share) => (
                      <Bar title="About Me" tucked={tucked} dark={dark}>
                        <HomeButton onClick={goHome} color={tk.accent} />
                        <BarEnd>{share}<ThemeButton dark={dark} setDark={setDark} small /></BarEnd>
                      </Bar>
                    ),
                  }}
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
              {screen('work', <WorkScreen dark={dark} filter={workFilter} setFilter={setWorkFilter} open={title => openInside(projectApp(title))} />)}
              {screen('experience', <ExperienceScreen dark={dark} />)}
              {screen('contact', <ContactScreen dark={dark} />)}
              {screen('skills', <SkillsScreen dark={dark} />)}
              {loaded.includes('photos') && section('photos',
                <PhotosApp dark={dark} onOpen={() => {}} phone={{
                  nav: <HomeButton onReady={homeReady('photos')} onClick={goHome} color={tk.accent} />,
                  heading: title => <Heading title={title} dark={dark} setDark={setDark} />,
                  onProject: title => openInside(projectApp(title)),
                }} />)}
              {loaded.includes('weather') && section('weather',
                <WeatherApp nav={<HomeButton onReady={homeReady('weather')} onClick={goHome} color="#fff" />} />)}
            </>
          )}
          {loaded.includes('resume') && section('resume', <ResumeScreen dark={dark} onHome={goHome} scrollRef={keep('resume')} />)}
          {projects.map(({ title }) => {
            const id = projectApp(title);
            const to = app === id ? from : undefined;
            return loaded.includes(id) && section(id, (
              <ProjectScreen title={title} dark={dark} setDark={setDark} to={to && APPS[to][0]} onBack={to ? goBack : goHome} scrollRef={keep(id)} onReady={homeReady(id)} />
            ));
          })}
          {app === 'desk' && section('desk',
            <DeskApp isFront={() => appRef.current === 'desk'} putAway={goHome} ready={homeReady('desk')} start={part === 'ball' ? part : undefined} />)}
          <span className={h.hint} aria-hidden="true"><b>Swipe up to go home</b></span>
        </div>
        <div ref={skin} className={h.skin} aria-hidden="true" />
        {/* An open app has a Home button of its own */}
        <button
          type="button" data-bar="" data-pale={(app ? (dark || app === 'weather') : dark || paper === 'bubbles' || paper === 'dynamic') || undefined} className={h.bar}
          aria-hidden={app ? true : undefined} tabIndex={app ? -1 : undefined} aria-label={`Put the ${device} down`} onClick={() => { if (app) goHome(); else if (!front.current?.close()) out.current.leave(); }}
        ><i /></button>
        <i className={h.island} />
      </div>

      <ResumeDialog dark={dark} touch />
      <PhotoViewer gallery={gallery} />
    </div>
  );
}

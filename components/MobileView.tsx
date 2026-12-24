'use client';
import { useState, useEffect, useRef } from 'react';
import { still, useIsoLayoutEffect } from '@/components/effects';
import { flushSync } from 'react-dom';
import dynamic from 'next/dynamic';
import { onDemand, useAhead } from '@/components/onDemand';
import { T } from '@/components/mac/tokens';
import ResumeDialog from '@/components/mac/ResumeDialog';
import AboutProfile from '@/components/AboutProfile';
import Home, { type AppId } from '@/components/mobile/Home';
import Screen, { HomeButton } from '@/components/mobile/Screen';
import PhotoViewer from '@/components/mobile/PhotoViewer';
import WorkScreen, { type Filter } from '@/components/mobile/WorkScreen';
import ContactScreen from '@/components/mobile/ContactScreen';
import ExperienceScreen from '@/components/mobile/ExperienceScreen';
import SkillsScreen from '@/components/mobile/SkillsScreen';
import { GroupLabel } from '@/components/mobile/Group';
import styles from '@/components/mobile/mobile.module.css';
import type { PhotoGallery } from '@/components/usePhotoGallery';

const APPS: Record<AppId, string> = {
  about: 'About Me', work: 'Projects', experience: 'Experience', contact: 'Contact',
  skills: 'Skills', photos: 'Photos', weather: 'Weather', desk: 'My Desk',
};
// Older links use #work for Projects.
function appFromHash(hash: string): AppId | null {
  const h = hash.replace(/^#/, '');
  if (h === 'projects') return 'work';
  return h in APPS ? (h as AppId) : null;
}

const WeatherWidget = dynamic(() => import('@/components/mac/Widgets').then(m => m.WeatherWidget), { ssr: false });
const PhotosWidget  = dynamic(() => import('@/components/mac/Widgets').then(m => m.PhotosWidget), { ssr: false });

const PhotosApp  = onDemand(() => import('@/components/mac/Widgets').then(m => m.PhotosWindow));
const DeskApp    = onDemand(() => import('@/components/table/DeskWindow').then(m => m.DeskApp));
const WeatherApp = onDemand(() => import('@/components/mac/Widgets').then(m => m.WeatherWindow));
const LOADED_LATER = [PhotosApp, WeatherApp, DeskApp];

const ZOOM_RADIUS = '44px';

const withoutApp = () => {
  const rest = { ...((window.history.state ?? {}) as Record<string, unknown>) };
  delete rest.mApp;
  return rest;
};

// Transform and opacity only, so the zoom stays on the compositor
function atIcon(r: DOMRect | null): Keyframe {
  const vw = window.innerWidth, vh = window.innerHeight;
  if (!r) return { transform: 'scale(.92)', opacity: 0 };
  return {
    transform: `translate(${r.left + r.width / 2 - vw / 2}px, ${r.top + r.height / 2 - vh / 2}px) scale(${r.width / vw})`,
    opacity: 0,
  };
}
// Outlives the component, so Back from a project page lands where you were
const appScroll: Record<string, number> = {};
const rectOf = (el: HTMLElement | null) => (el?.closest<HTMLElement>('[data-app]') ?? el)?.getBoundingClientRect() ?? null;

// active: open at /mac. Small in the home page's tile it ignores the address,
// whose #names are the page's own sections there.
export default function MobileView({ active, dark, setDark, gallery }: { active: boolean; dark: boolean; setDark: (v: boolean) => void; gallery: PhotoGallery }) {
  const tk = T(dark);
  const [app, setApp] = useState<AppId | null>(null);
  const [workFilter, setWorkFilter] = useState<Filter>('all');
  const [loaded, setLoaded] = useState<AppId[]>([]);   // Photos and Weather stay mounted once opened
  const appRef = useRef(app);
  appRef.current = app;
  const layer = useRef<HTMLDivElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);   // the icon that opened the app
  const pushed = useRef(false);   // whether we pushed a history entry
  const late = useRef<AppId | null>(null);   // the app still to focus its Home button
  const moving = useRef<Animation[]>([]);
  const scrollers = useRef<Record<string, HTMLDivElement | null>>({});
  const saved = useRef(appScroll);

  useAhead(active, LOADED_LATER);

  const iconOf = (id: AppId) => home.current?.querySelector<HTMLButtonElement>(`button[data-app="${id}"]`) ?? null;
  const stop = () => {
    moving.current.forEach(a => a.cancel());
    moving.current = [];
    if (layer.current) Object.assign(layer.current.style, { borderRadius: '', transform: '' });
    if (home.current) Object.assign(home.current.style, { transform: '', opacity: '' });
  };
  const keepScroll = () => {
    const id = appRef.current;
    const el = id && scrollers.current[id];
    if (id && el) saved.current[id] = el.scrollTop;
  };

  // An app that loads as it first opens has no Home button yet: it asks again
  // once it does
  const focusHome = (id: AppId) => {
    const button = layer.current?.querySelector<HTMLElement>(`#m-${id} [data-home]`);
    late.current = button ? null : id;
    button?.focus({ preventScroll: true });
  };
  const homeReady = (id: AppId) => () => { if (late.current === id) focusHome(id); };

  const show = (id: AppId, from: HTMLElement | null, animate: boolean) => {
    stop();
    opener.current = from;
    flushSync(() => {
      setApp(id);
      setLoaded(l => (l.includes(id) ? l : [...l, id]));
    });
    const r = animate && !still() ? rectOf(from) : null;
    if (animate && !still()) {
      const ease = 'cubic-bezier(.2,.9,.25,1)';
      const a = layer.current!.animate(
        [atIcon(r), { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }],
        { duration: 460, easing: ease },
      );
      layer.current!.style.borderRadius = ZOOM_RADIUS;
      a.onfinish = () => { if (layer.current) layer.current.style.borderRadius = ''; };
      moving.current.push(a);
      if (home.current && r) {
        home.current.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
        moving.current.push(home.current.animate([{ transform: 'none' }, { transform: 'scale(1.12)', opacity: .35 }], { duration: 460, easing: ease, fill: 'forwards' }));
      }
    }
    focusHome(id);
  };

  const hide = () => {
    if (!appRef.current) return;
    keepScroll();
    const back = opener.current?.isConnected ? opener.current : iconOf(appRef.current);
    const done = () => {
      flushSync(() => setApp(null));
      stop();
      back?.focus({ preventScroll: true });
    };
    stop();
    if (still()) { done(); return; }
    const r = rectOf(back);
    const ease = 'cubic-bezier(.4,0,.2,1)';
    const a = layer.current!.animate(
      [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .65 }, atIcon(r)],
      { duration: 380, easing: ease, fill: 'forwards' },
    );
    layer.current!.style.borderRadius = ZOOM_RADIUS;
    moving.current.push(a);
    if (home.current && r) {
      home.current.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
      moving.current.push(home.current.animate([{ transform: 'scale(1.12)', opacity: .35 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: ease }));
    }
    a.onfinish = done;
  };

  const open = (id: AppId, from: HTMLElement | null) => {
    if (appRef.current) return;
    window.history.pushState({ ...window.history.state, mApp: id }, '', `#${id}`);
    pushed.current = true;
    show(id, from ?? iconOf(id), true);
  };
  const openAllProjects = (from?: HTMLElement) => {
    saved.current.work = 0;
    setWorkFilter('all');
    if (from) open('work', from);
    else switchTo('work');
  };
  // Switch apps without adding a history entry
  const switchTo = (id: AppId) => {
    if (!appRef.current || appRef.current === id) return;
    keepScroll();
    window.history.replaceState({ ...window.history.state, mApp: id }, '', `#${id}`);
    flushSync(() => {
      setApp(id);
      setLoaded(l => (l.includes(id) ? l : [...l, id]));
    });
    if (!still()) layer.current?.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    opener.current = iconOf(id);
    focusHome(id);
  };
  const goHome = () => {
    if (pushed.current) { window.history.back(); return; }   // popstate closes it
    window.history.replaceState(withoutApp(), '', window.location.pathname + window.location.search);
    hide();
  };

  // Give deep links a home entry so Back closes the app.
  useIsoLayoutEffect(() => {
    if (!active) return;
    const id = appFromHash(window.location.hash);
    if (!id) { stop(); pushed.current = false; setApp(null); return; }
    if (window.history.state?.mApp !== id) {
      const base = withoutApp();
      window.history.replaceState(base, '', window.location.pathname + window.location.search);
      window.history.pushState({ ...base, mApp: id }, '', `#${id}`);
    }
    pushed.current = true;
    setApp(id);
    setLoaded(l => (l.includes(id) ? l : [...l, id]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onPop = () => {
      if (window.location.pathname !== '/mac') return;
      const id = appFromHash(window.location.hash);
      if (id === appRef.current) return;
      if (!id) { pushed.current = false; hide(); return; }
      pushed.current = window.history.state?.mApp === id;
      if (appRef.current) switchTo(id);
      else show(id, iconOf(id), true);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useIsoLayoutEffect(() => {
    const el = app && scrollers.current[app];
    if (el) el.scrollTop = saved.current[app] ?? 0;
  }, [app]);
  useIsoLayoutEffect(() => keepScroll, []);

  useEffect(() => {
    if (home.current) home.current.inert = !!app;
  }, [app]);

  const bg = dark ? (app === 'work' || app === 'contact' ? '#141416' : '#000000') : '#f2f2f7';
  const screen = (id: AppId, children: React.ReactNode) => (
    <Screen
      key={id} id={id} title={APPS[id]} dark={dark} setDark={setDark} hidden={app !== id} onHome={goHome}
      scrollRef={el => { scrollers.current[id] = el; }}
    >
      {children}
    </Screen>
  );

  return (
    <div style={{
      position: 'fixed', inset: 0, overflow: 'hidden', background: dark ? '#141416' : '#f7f5f0', color: tk.label,
      fontFamily: 'var(--font-sans), sans-serif', userSelect: 'text',
    }}>
      <ResumeDialog dark={dark} touch />

      <Home dark={dark} setDark={setDark} open={open} openAllProjects={openAllProjects} homeRef={home} />

      <div ref={layer} style={{
        position: 'absolute', inset: 0, zIndex: 20, overflow: 'hidden', background: bg,
        visibility: app ? 'visible' : 'hidden',
        ['--mobile-group' as string]: dark ? '#1c1c1e' : '#fff',
      }}>
        <section id="m-about" aria-label={APPS.about} style={{ position: 'absolute', inset: 0, display: app === 'about' ? 'flex' : 'none' }}>
          <AboutProfile
            dark={dark} openPhoto={gallery.show}
            phone={{
              scrollRef: el => { scrollers.current.about = el; },
              onHome: goHome,
            }}
            onContact={() => switchTo('contact')}
            onExperience={section => {
              saved.current.experience = 0;
              switchTo('experience');
              if (section === 'education') document.getElementById('m-education')?.scrollIntoView({ block: 'start' });
            }}
          >
            <GroupLabel dark={dark}>Widgets</GroupLabel>
            <div className={styles.widgets}>
              <div>
                <WeatherWidget dark={dark} onOpen={() => switchTo('weather')} fluid />
              </div>
              <div>
                <PhotosWidget dark={dark} onOpen={() => switchTo('photos')} fluid />
              </div>
            </div>
          </AboutProfile>
        </section>
        {screen('work', <WorkScreen dark={dark} filter={workFilter} setFilter={setWorkFilter} />)}
        {screen('experience', <ExperienceScreen dark={dark} />)}
        {screen('contact', <ContactScreen dark={dark} />)}
        {screen('skills', <SkillsScreen dark={dark} />)}
        {loaded.includes('photos') && (
          <section id="m-photos" aria-label="Photos" style={{ position: 'absolute', inset: 0, display: app === 'photos' ? 'flex' : 'none', background: tk.pane }}>
            <PhotosApp dark={dark} onOpen={() => {}} nav={<HomeButton onReady={homeReady('photos')} onClick={goHome} color={tk.accent} />} />
          </section>
        )}
        {loaded.includes('weather') && (
          <section id="m-weather" aria-label="Weather" style={{ position: 'absolute', inset: 0, display: app === 'weather' ? 'flex' : 'none' }}>
            <WeatherApp nav={
              <div style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}><HomeButton onReady={homeReady('weather')} onClick={goHome} color="#fff" /></div>
            } />
          </section>
        )}
        {app === 'desk' && (
          <section id="m-desk" aria-label={APPS.desk} style={{ position: 'absolute', inset: 0, display: 'flex' }}>
            <DeskApp nav={<HomeButton onReady={homeReady('desk')} onClick={goHome} color="#10202a" />} isFront={() => appRef.current === 'desk'} putAway={goHome} />
          </section>
        )}
      </div>

      <PhotoViewer gallery={gallery} />
    </div>
  );
}

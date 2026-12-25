import { ME, projects } from '@/constants';
import { GitHubIcon, LinkedInIcon, MoonIcon, SunIcon } from '@/components/mac/Icons';
import { appGlyph } from '@/components/mac/appIcons';
import PortfolioIcon, { type PortfolioIconId } from '@/components/PortfolioIcon';
import { useLeave } from '@/components/nav';
import h from './home.module.css';

// A project is an app too, under its own title
export type AppId = 'about' | 'work' | 'experience' | 'contact' | 'skills' | 'desk' | 'photos' | 'weather' | 'resume' | `project:${string}`;
export type IconId = AppId | 'github' | 'linkedin' | 'classic';
// Where in the app it opens
export type Part = 'ball' | 'mess' | 'education';
export type Open = (id: AppId, from: HTMLElement, part?: Part) => void;
export const projectApp = (title: string): AppId => `project:${title}`;
export const projectOf = (id: IconId) => (id.startsWith('project:') ? id.slice(8) : null);

const DRAWN: Partial<Record<IconId, PortfolioIconId>> = {
  about: 'about', work: 'projects', experience: 'experience', contact: 'contact', skills: 'skills', desk: 'desk', resume: 'resume',
};
const PROJECT_ICONS: Record<string, string> = { ArtifyMe: '/icons/apps/artifyme.webp', Sparks: '/icons/apps/sparks.svg' };
const LINKS: Partial<Record<IconId, string>> = { github: ME.github, linkedin: ME.linkedin };

const DOCK: [AppId, string][] = [['about', 'About Me'], ['work', 'Projects'], ['experience', 'Experience'], ['contact', 'Contact']];
const APPS: [IconId, string][] = [
  ...projects.map((p): [AppId, string] => [projectApp(p.title), p.title]),
  ['skills', 'Skills'], ['desk', 'My Desk'], ['photos', 'Photos'], ['weather', 'Weather'], ['resume', 'Resume'],
  ['github', 'GitHub'], ['linkedin', 'LinkedIn'], ['classic', 'Classic'],
];
export const APP_ORDER = APPS.map(([id]) => id);
export const nameOf = new Map<IconId, string>([...DOCK, ...APPS]);

function ProjectIcon({ title }: { title: string }) {
  if (title === 'StoreOperations') return <span className={h.ring} />;
  // eslint-disable-next-line @next/next/no-img-element
  if (PROJECT_ICONS[title]) return <img src={PROJECT_ICONS[title]} alt="" draggable={false} />;
  return <b>{title[0]}</b>;
}

const TILES: Partial<Record<IconId, [art: React.ReactNode, className?: string]>> = {
  photos: [appGlyph('photos', 'home')],
  weather: [appGlyph('weather', 'home'), h.weather],
  github: [<GitHubIcon key="" s={24} />, h.github],
  linkedin: [<LinkedInIcon key="" s={24} />, h.linkedin],
  'project:Sparks': [<ProjectIcon key="" title="Sparks" />, h.sparks],
  classic: [
    <svg key="" viewBox="0 0 32 32" fill="none" stroke="#1d1d1f" strokeWidth="2.4" strokeLinecap="round">
      <circle cx="10.5" cy="10.5" r="3" fill="#0065cc" stroke="none" /><path d="M17 10.5h7M8 17.5h16M8 23h10" />
    </svg>,
  ],
};

// data-art is what an app grows out of (zoom.ts). The drawn icons' files keep a
// margin of a sixteenth on each side, and the tiles match them.
export function AppArt({ id }: { id: IconId }) {
  const drawn = DRAWN[id], project = projectOf(id), [art, look = ''] = TILES[id] ?? [project && <ProjectIcon title={project} />];
  return (
    <span className={h.ico} data-art="" data-inset=".0625" data-round=".2" aria-hidden="true">
      {drawn ? <PortfolioIcon id={drawn} /> : <span className={`${h.tile} ${look}`}>{art}</span>}
    </span>
  );
}

function AppIcon({ id, open, leave }: { id: IconId; open: Open; leave: () => void }) {
  const inside = <><AppArt id={id} /><span className={h.label}>{nameOf.get(id)}</span></>;
  const props = { className: h.icon, 'data-app': id };
  if (LINKS[id]) return <a {...props} href={LINKS[id]} target="_blank" rel="noopener noreferrer" draggable={false}>{inside}</a>;
  return (
    <button
      type="button" {...props} aria-label={id === 'classic' ? 'Classic view' : undefined}
      onClick={e => (id === 'classic' ? leave() : open(id as AppId, e.currentTarget))}
    >
      {inside}
    </button>
  );
}

// page: 0 for the apps, 1 for the widgets, which are the children. The dock stays for both.
export default function Home({ dark, setDark, open, homeRef, order, page, moving, children }: {
  dark: boolean; setDark: (v: boolean) => void; open: Open; homeRef: React.Ref<HTMLDivElement>;
  order: IconId[]; page: number; moving: boolean; children?: React.ReactNode;
}) {
  const leave = useLeave();
  const away = (el: HTMLDivElement | null) => { if (el) el.inert = page > 0; };
  return (
    <div
      ref={homeRef} className={h.home} data-moving={moving || undefined}
      onClickCapture={e => { if (moving && (e.target as Element).closest('[data-app]')) { e.preventDefault(); e.stopPropagation(); } }}
    >
      <div className={h.side}>
        <div ref={away} className={h.name} data-page="">
          <h1>Tomy F.<br /> Romero</h1>
          <p>{ME.line}</p>
          <div className={h.actions}>
            <button type="button" className={`${h.act} ${h.blue}`} data-art="" onClick={e => open('resume', e.currentTarget)}>Resume</button>
            <button type="button" className={h.act} data-art="" onClick={e => open('contact', e.currentTarget)}>Email</button>
          </div>
          <button type="button" className={h.moon} onClick={() => setDark(!dark)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
            {dark ? <SunIcon s={19} /> : <MoonIcon s={19} />}
          </button>
        </div>
      </div>
      <div className={h.side}>
        <div ref={away} className={h.icons} data-page="" data-grid="">
          {order.map(id => <AppIcon key={id} id={id} open={open} leave={leave} />)}
        </div>
      </div>
      {children}
      <nav aria-label="Sections" className={h.dock}>
        <span className={h.dots} aria-hidden="true"><i data-on={page === 0 || undefined} /><i data-on={page === 1 || undefined} /></span>
        {DOCK.map(([id]) => <AppIcon key={id} id={id} open={open} leave={leave} />)}
      </nav>
    </div>
  );
}

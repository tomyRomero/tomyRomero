'use client';
import { ME, projects } from '@/constants';
import { GitHubIcon, LinkedInIcon, MoonIcon, SunIcon } from '@/components/mac/Icons';
import { appGlyph } from '@/components/mac/appIcons';
import PortfolioIcon, { type PortfolioIconId } from '@/components/PortfolioIcon';
import { useLeave } from '@/components/nav';
import h from './home.module.css';

// A project is an app too, under its own title
export type AppId = 'about' | 'work' | 'experience' | 'contact' | 'skills' | 'desk' | 'photos' | 'weather' | 'resume' | `project:${string}`;
export const projectApp = (title: string): AppId => `project:${title}`;
export const projectOf = (id: AppId) => (id.startsWith('project:') ? id.slice(8) : null);

type Open = (id: AppId, from: HTMLElement) => void;

const DRAWN: Partial<Record<AppId, PortfolioIconId>> = {
  about: 'about', work: 'projects', experience: 'experience', contact: 'contact', skills: 'skills', desk: 'desk', resume: 'resume',
};
const PROJECT_ICONS: Record<string, string> = { ArtifyMe: '/icons/apps/artifyme.webp', Sparks: '/icons/apps/sparks.svg' };

function ProjectIcon({ title }: { title: string }) {
  if (title === 'StoreOperations') return <span className={h.ring} />;
  // eslint-disable-next-line @next/next/no-img-element
  if (PROJECT_ICONS[title]) return <img src={PROJECT_ICONS[title]} alt="" draggable={false} />;
  return <b>{title[0]}</b>;
}

// data-art is what an app grows out of (zoom.ts). The drawn icons' files keep a
// margin of a sixteenth on each side, and the tiles match them.
const Art = ({ children }: { children: React.ReactNode }) => (
  <span className={h.ico} data-art="" data-inset=".0625" data-round=".2" aria-hidden="true">{children}</span>
);
const Tile = ({ className = '', children }: { className?: string; children: React.ReactNode }) => (
  <Art><span className={`${h.tile} ${className}`}>{children}</span></Art>
);

function AppIcon({ id, name, open }: { id: AppId; name: string; open: Open }) {
  const drawn = DRAWN[id], project = projectOf(id);
  return (
    <button type="button" className={h.icon} data-app={id} onClick={e => open(id, e.currentTarget)}>
      {drawn ? <Art><PortfolioIcon id={drawn} /></Art>
        : <Tile className={id === 'weather' ? h.weather : ''}>{project ? <ProjectIcon title={project} /> : appGlyph(id, 'home')}</Tile>}
      <span className={h.label}>{name}</span>
    </button>
  );
}

const away = { target: '_blank', rel: 'noopener noreferrer' } as const;
const DOCK: [AppId, string][] = [['about', 'About Me'], ['work', 'Projects'], ['experience', 'Experience'], ['contact', 'Contact']];
const APPS: [AppId, string][] = [
  ...projects.map((p): [AppId, string] => [projectApp(p.title), p.title]),
  ['skills', 'Skills'], ['desk', 'My Desk'], ['photos', 'Photos'], ['weather', 'Weather'], ['resume', 'Resume'],
];

export default function Home({ dark, setDark, open, homeRef }: {
  dark: boolean; setDark: (v: boolean) => void; open: Open; homeRef: React.Ref<HTMLDivElement>;
}) {
  const leave = useLeave();
  return (
    <div ref={homeRef} className={h.home}>
      <div className={h.side}>
        <div className={h.name}>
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
        <div className={h.icons}>
          {APPS.map(([id, name]) => <AppIcon key={id} id={id} name={name} open={open} />)}
          <a className={h.icon} href={ME.github} {...away}><Tile className={h.github}><GitHubIcon s={24} /></Tile><span className={h.label}>GitHub</span></a>
          <a className={h.icon} href={ME.linkedin} {...away}><Tile className={h.linkedin}><LinkedInIcon s={24} /></Tile><span className={h.label}>LinkedIn</span></a>
          <button type="button" className={h.icon} onClick={leave} aria-label="Classic view">
            <Tile>
              <svg viewBox="0 0 32 32" fill="none" stroke="#1d1d1f" strokeWidth="2.4" strokeLinecap="round">
                <circle cx="10.5" cy="10.5" r="3" fill="#0065cc" stroke="none" /><path d="M17 10.5h7M8 17.5h16M8 23h10" />
              </svg>
            </Tile>
            <span className={h.label}>Classic</span>
          </button>
        </div>
      </div>
      <nav aria-label="Sections" className={h.dock}>
        {DOCK.map(([id, name]) => <AppIcon key={id} id={id} name={name} open={open} />)}
      </nav>
    </div>
  );
}

'use client';
import Image from 'next/image';
import { SelectedWork, MyJob } from '@/components/FeaturedWork';
import { ME, profilePhoto } from '@/constants';
import { GitHubIcon, LinkedInIcon, MoonIcon, SunIcon, PinIcon } from '@/components/mac/Icons';
import { requestResume } from '@/components/mac/ResumeDialog';
import { APP_BG, appGlyph } from '@/components/mac/appIcons';
import PortfolioIcon, { type PortfolioIconId } from '@/components/PortfolioIcon';
import { ChevronLeft, Download, Envelope } from '@/components/mac/Native';
import { useLeave } from '@/components/nav';

export type AppId = 'about' | 'work' | 'experience' | 'contact' | 'skills' | 'photos' | 'weather' | 'desk';
type Open = (id: AppId, from: HTMLElement | null) => void;

// Cards slip under the Dock instead of ending on a hard line
const FADE = 'linear-gradient(#000 calc(100% - 22px), transparent)';

const labelStyle = (dark: boolean): React.CSSProperties => ({
  fontSize: 12, fontWeight: 500, lineHeight: 1.2, color: dark ? '#f5f5f7' : '#1d1d1f',
  textShadow: dark ? '0 1px 3px rgba(0,0,0,.6)' : '0 1px 2px rgba(255,255,255,.6)', whiteSpace: 'nowrap',
});

function HomeIcon({ id }: { id: PortfolioIconId }) {
  return (
    <span style={{ width: 'min(var(--home-icon, 62px), 100%)', aspectRatio: '1' }}>
      <PortfolioIcon id={id} />
    </span>
  );
}

// As large as the drawn icons, whose files keep a margin of a sixteenth on each side
function Tile({ bg, glyph }: { bg: string; glyph: React.ReactNode }) {
  return (
    <span aria-hidden="true" style={{
      position: 'relative', width: 'calc(min(var(--home-icon, 62px), 100%) * .875)', aspectRatio: '1', borderRadius: '23%', overflow: 'hidden',
      margin: 'calc(min(var(--home-icon, 62px), 100%) * .0625) 0',
      display: 'flex', alignItems: 'center', justifyContent: 'center', background: bg,
      boxShadow: `0 5px 14px rgba(0,0,0,.2), inset 0 1px 0 rgba(255,255,255,.22)`,
    }}>
      <span style={{
        position: 'absolute', top: 0, left: '-6%', right: '6%', height: '54%',
        background: 'linear-gradient(170deg,rgba(255,255,255,.28) 0%,rgba(255,255,255,.06) 50%,transparent 100%)',
      }} />
      <span style={{ position: 'relative', display: 'inline-flex' }}>{glyph}</span>
    </span>
  );
}

const cell: React.CSSProperties = {
  minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
  color: 'inherit', textDecoration: 'none', WebkitTapHighlightColor: 'transparent',
};

export default function Home({ dark, setDark, open, openAllProjects, homeRef }: {
  dark: boolean; setDark: (v: boolean) => void; open: Open;
  openAllProjects: (from: HTMLElement) => void; homeRef: React.RefObject<HTMLDivElement>;
}) {
  const leave = useLeave();
  const ink = dark ? '#f5f5f7' : '#1d1d1f';
  const sub = dark ? 'rgba(245,245,247,.72)' : 'rgba(29,29,31,.66)';
  const glass: React.CSSProperties = {
    background: dark ? 'rgba(32,33,38,.94)' : 'rgba(255,255,255,.95)',
    backdropFilter: 'blur(26px) saturate(1.8)', WebkitBackdropFilter: 'blur(26px) saturate(1.8)',
    boxShadow: `0 8px 28px rgba(0,0,0,${dark ? .3 : .1}), inset 0 0 0 .5px rgba(255,255,255,${dark ? .08 : .4})`,
  };
  const action: React.CSSProperties = {
    flex: 1, height: 44, borderRadius: 22, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
    fontSize: 15, fontWeight: 600, background: dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.07)', color: ink,
  };
  const round: React.CSSProperties = {
    ...glass, height: 44, borderRadius: 22, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: ink,
    background: dark ? 'rgba(36,36,40,.8)' : 'rgba(255,255,255,.86)',
  };
  // Zoom from the tile around the tapped control
  const tap = (id: AppId) => (e: React.MouseEvent<HTMLElement>) => open(id, e.currentTarget);

  return (
    <div ref={homeRef} style={{ position: 'absolute', inset: 0, background: dark ? '#050507' : '#eceae5' }}>
      <Image key={String(dark)} src={`/paint/paint-tall${dark ? '-dark' : ''}.webp`} alt="" fill sizes="100vw" style={{ objectFit: 'cover' }} />
      <div style={{ position: 'absolute', inset: '0 0 calc(120px + env(safe-area-inset-bottom, 0px))', overflowY: 'auto', scrollbarWidth: 'none', overscrollBehavior: 'contain', maskImage: FADE, WebkitMaskImage: FADE }}>
        <h1 className="sr-only">{`${ME.name}, ${ME.title}`}</h1>
        <div className="m-grid" style={{
          maxWidth: 440, margin: '0 auto', boxSizing: 'border-box',
          padding: 'calc(var(--home-pad, 12px) + env(safe-area-inset-top, 0px)) var(--m-pad) 22px',
          display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', columnGap: 'var(--m-gap)', rowGap: 'var(--home-gap, 17px)', alignItems: 'start',
        }}>
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between' }}>
            <button onClick={leave} className="m-press" style={{ ...round, padding: '0 16px 0 10px', gap: 4, fontSize: 14, fontWeight: 600 }}>
              <ChevronLeft s={17} />Classic view
            </button>
            <button
              onClick={() => setDark(!dark)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="m-press" style={{ ...round, width: 44 }}
            >
              {dark ? <SunIcon s={17} /> : <MoonIcon s={17} />}
            </button>
          </div>
          <div style={{ ...cell, gridColumn: '1 / -1' }}>
            <div data-app="about" className="m-press" style={{ ...glass, position: 'relative', width: '100%', borderRadius: 22 }}>
              <div aria-hidden="true" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '3.6%', padding: '16px 14px 13px', boxSizing: 'border-box' }}>
                <span style={{ position: 'relative', width: '26%', maxWidth: 96, aspectRatio: '1', flexShrink: 0, borderRadius: '50%', overflow: 'hidden', boxShadow: '0 0 0 3px rgba(255,255,255,.75)' }}>
                  <Image src={profilePhoto} alt="" fill sizes="104px" priority style={{ objectFit: 'cover' }} />
                </span>
                <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, color: ink }}>
                  <span style={{ fontSize: 'clamp(16px, 4.9vw, 20px)', fontWeight: 700, letterSpacing: '-.3px', whiteSpace: 'nowrap' }}>{ME.name}</span>
                  <span style={{ fontSize: 13.5, fontWeight: 500, color: sub }}>{ME.title}</span>
                  <span style={{ fontSize: 12.5, color: sub, display: 'flex', alignItems: 'center', gap: 4 }}><PinIcon s={11} />{ME.location}</span>
                </span>
              </div>
              <button
                onClick={tap('about')}
                aria-label={`About Me: ${ME.name}, ${ME.title}, ${ME.location}. Open About Me`}
                className="widget-hit" style={{ position: 'absolute', inset: 0, borderRadius: 22 }}
              />
              <div style={{ position: 'relative', display: 'flex', gap: 9, padding: '0 14px 14px', pointerEvents: 'none' }}>
                <button onClick={() => requestResume()} style={{ ...action, background: '#0065cc', color: '#fff', pointerEvents: 'auto' }}><Download s={17} />Resume</button>
                <button data-app="contact" onClick={tap('contact')} style={{ ...action, pointerEvents: 'auto' }}><Envelope s={17} />Email</button>
              </div>
            </div>
          </div>

          <MyJob onClick={tap('experience')} />
          <SelectedWork dark={dark} onAll={e => openAllProjects(e.currentTarget)} />

          <div style={{
            ...glass, gridColumn: '1 / -1', borderRadius: 22, padding: '15px 12px 12px',
            display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', columnGap: 'calc(var(--m-gap) - 8px)', rowGap: 12,
          }}>
            <button data-app="skills" onClick={tap('skills')} className="m-press" style={cell}>
              <HomeIcon id="skills" />
              <span style={labelStyle(dark)}>Skills</span>
            </button>
            <button onClick={() => requestResume()} className="m-press" style={cell}>
              <HomeIcon id="resume" />
              <span style={labelStyle(dark)}>Resume</span>
            </button>
            <button data-app="desk" onClick={tap('desk')} className="m-press" style={cell}>
              <HomeIcon id="desk" />
              <span style={labelStyle(dark)}>My Desk</span>
            </button>
            {([['photos', 'Photos'], ['weather', 'Weather']] as const).map(([id, label]) => (
              <button key={id} data-app={id} onClick={tap(id)} className="m-press" style={cell}>
                <Tile bg={APP_BG[id]} glyph={appGlyph(id, 'home', .84)} />
                <span style={labelStyle(dark)}>{label}</span>
              </button>
            ))}
            <a href={ME.github} target="_blank" rel="noopener noreferrer" className="m-press" style={cell}>
              <Tile bg="linear-gradient(160deg,#454b55 0%,#24292f 55%,#16191d 100%)" glyph={<span style={{ color: '#fff', display: 'inline-flex' }}><GitHubIcon s={27} /></span>} />
              <span style={labelStyle(dark)}>GitHub</span>
            </a>
            <a href={ME.linkedin} target="_blank" rel="noopener noreferrer" className="m-press" style={cell}>
              <Tile bg="linear-gradient(160deg,#2f8be0 0%,#0a66c2 55%,#07509a 100%)" glyph={<span style={{ color: '#fff', display: 'inline-flex' }}><LinkedInIcon s={24} /></span>} />
              <span style={labelStyle(dark)}>LinkedIn</span>
            </a>
          </div>
        </div>
      </div>

      <nav aria-label="Sections" style={{
        position: 'absolute', left: 0, right: 0, bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
        display: 'flex', justifyContent: 'center', padding: '0 10px', pointerEvents: 'none',
      }}>
        <div style={{
          ...glass, pointerEvents: 'auto', width: '100%', maxWidth: 420, height: 110, boxSizing: 'border-box', borderRadius: 34,
          background: dark ? 'rgba(38,38,44,.74)' : 'rgba(255,255,255,.74)',
          padding: '0 calc(var(--m-pad) - 10px)', display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          columnGap: 'var(--m-gap)', alignItems: 'center', justifyItems: 'center',
        }}>
          {([['about', 'About Me', 'about'], ['work', 'Projects', 'projects'], ['experience', 'Experience', 'experience'], ['contact', 'Contact', 'contact']] as const).map(([id, label, art]) => (
            <button key={id} data-app={id} onClick={tap(id)} aria-label={label} className="m-press" style={{ ...cell, width: '100%' }}>
              <HomeIcon id={art} />
              <span style={{ ...labelStyle(dark), fontSize: 'clamp(10.5px, 3vw, 11.5px)', fontWeight: 600 }}>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

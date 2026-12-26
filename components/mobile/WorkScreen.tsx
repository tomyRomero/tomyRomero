import { projects, shotsFor, isTallShot } from '@/constants';
import ProjectCover from '@/components/ProjectCover';
import { kindOf } from '@/components/ProjectShowcase';
import { Browser, Phone } from '@/components/DeviceFrames';
import { plainClick } from '@/components/nav';
import { T } from '@/components/mac/tokens';
import styles from './mobile.module.css';

export type Filter = 'all' | 'web' | 'mobile';

export default function WorkScreen({ dark, filter, setFilter, open }: {
  dark: boolean; filter: Filter; setFilter: (filter: Filter) => void; open: (title: string) => void;
}) {
  const tk = T(dark);
  return (
    <>
      <div className={styles.summary} style={{ color: tk.label2 }}>{projects.length} projects</div>
      <div role="group" aria-label="Filter projects" style={{
        margin: '14px 16px 0', padding: 2, borderRadius: 9, background: dark ? 'rgba(118,118,128,.24)' : 'rgba(118,118,128,.14)',
        display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      }}>
        {(['all', 'web', 'mobile'] as const).map(f => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} style={{
            height: 44, borderRadius: 7, fontSize: 13.5, fontWeight: filter === f ? 600 : 500, color: tk.label,
            background: filter === f ? (dark ? '#636366' : '#ffffff') : 'transparent',
            boxShadow: filter === f ? '0 1px 3px rgba(0,0,0,.12)' : 'none', transition: 'background .15s',
          }}>
            {f === 'all' ? 'All' : f === 'web' ? 'Web' : 'Mobile'}
          </button>
        ))}
      </div>
      {/* Filters hide cards instead of unmounting them, so images don't reload */}
      <div style={{ margin: '16px 16px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {projects.map(p => (
          <div key={p.title} style={{ display: filter === 'all' || p.platform === filter ? undefined : 'none' }}>
            <ProjectCard p={p} dark={dark} open={() => open(p.title)} />
          </div>
        ))}
      </div>
    </>
  );
}

function ProjectCard({ p, dark, open }: { p: (typeof projects)[number]; dark: boolean; open: () => void }) {
  const mobile = p.platform === 'mobile';
  const shots = shotsFor(p.title);
  const phones = shots.filter(isTallShot);
  const ink = dark ? '#f5f5f7' : '#1d1d1f';
  const tags = p.techStack.split(', ');
  return (
    <div style={{
      position: 'relative', display: 'flex', flexDirection: 'column', height: mobile ? 470 : 382, borderRadius: 22, overflow: 'hidden', color: ink,
      background: mobile ? (dark ? '#2b2520' : '#f4ede6') : (dark ? '#1f2229' : '#eaeef5'),
      boxShadow: `0 14px 34px rgba(0,0,0,${dark ? '.4' : '.1'})`,
    }}>
      {mobile && <div style={{ position: 'absolute', inset: 0, backgroundImage: `radial-gradient(${dark ? 'rgba(255,220,180,.07)' : 'rgba(120,80,40,.11)'} 1px, transparent 1px)`, backgroundSize: '14px 14px' }} />}
      <div style={{ position: 'relative', padding: '20px 20px 0', display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.3px', color: mobile ? (dark ? '#e3a56f' : '#93511e') : (dark ? '#8fb3ea' : '#36598f') }}>
          {kindOf(p)}
        </span>
        <span style={{ fontSize: mobile ? 32 : 26, fontWeight: 700, letterSpacing: mobile ? '-.9px' : '-.6px', lineHeight: 1.05 }}>{p.title}</span>
        <span style={{ fontSize: 15, color: mobile ? (dark ? '#d6cfc8' : '#4a4038') : (dark ? '#c7cbd3' : '#434a55') }}>{p.tagline}</span>
      </div>

      {mobile && phones[0] ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 142, display: 'flex', justifyContent: 'center' }}>
          {phones[1] && <Phone shot={phones[1]} width={112} sizes="120px" style={{ position: 'absolute', right: '50%', marginRight: 20, top: 28, transform: 'rotate(-9deg)' }} />}
          {phones.length > 2 && <Phone shot={phones[phones.length - 1]} width={112} sizes="120px" style={{ position: 'absolute', left: '50%', marginLeft: 20, top: 28, transform: 'rotate(9deg)' }} />}
          <Phone shot={phones[0]} width={130} sizes="140px" alt={`${p.title} screens`} shadow={dark ? '0 22px 40px rgba(0,0,0,.5)' : '0 22px 40px rgba(80,40,10,.34)'} style={{ position: 'relative' }} />
        </div>
      ) : p.cover ? (
        <div style={{ position: 'absolute', left: 22, right: 22, top: 120 }}>
          <Browser shot={p.cover} label={p.title} dark={dark} aspect="16 / 10" sizes="(max-width: 560px) 90vw, 500px" />
        </div>
      ) : (
        <div style={{ position: 'absolute', left: 22, right: 22, top: 120, height: 180, borderRadius: 10, overflow: 'hidden' }}>
          <ProjectCover title={p.title} dark={dark} />
        </div>
      )}

      <div style={{
        marginTop: 'auto', zIndex: 1, height: 100, display: 'grid', alignContent: 'center', gap: 9, padding: '0 16px',
        background: 'var(--mobile-group)',
      }}>
        <span style={{ fontSize: 13, color: dark ? '#c7c7cc' : '#4a4a4f' }}>
          {tags.slice(0, 2).join(' · ')}{tags.length > 2 && ` · +${tags.length - 2}`}
        </span>
        <span style={{ display: 'flex', gap: 8 }}>
          <a
            className={styles.open} href={`/project/${encodeURIComponent(p.title)}`} aria-label={`How I built it: ${p.title}`}
            onClick={e => { if (plainClick(e)) { e.preventDefault(); open(); } }}
          >
            How I built it
          </a>
          <a className={styles.code} href={p.link} target="_blank" rel="noopener noreferrer" aria-label={`${p.title} code on GitHub`}>Code</a>
        </span>
      </div>
    </div>
  );
}

'use client';
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { T } from '../tokens';
import { coreSkills, skills, skillsUsed, experiences, projects, homeShots, isTallShot, type SkillName } from '@/constants';
import { Sidebar, SidebarHeading, SidebarItem, Toolbar, ToolbarButton, ChevronLeft, SearchLine } from '../Native';
import { CATS } from '@/components/SkillIcon';
import SkillBadge from '@/components/SkillBadge';
import { TINTS, albumTint, projectDot } from '@/components/projectColors';
import { consumeSkill, requestExperienceSection, requestProjectDetail } from './windowBus';
import s from './skills.module.css';

// Styled after the App Store: every skill is an app, and its page shows where it was used

type View = { kind: 'home' } | { kind: 'skill' | 'place'; name: string };
type Place = { name: string; role: string; color: string; job?: (typeof experiences)[number] };

const HOME: View = { kind: 'home' };
const ALL = Object.entries(skills).flatMap(([cat, names]) => names.map(name => ({ name, cat })));
const PLACES: Place[] = [
  ...experiences.map(job => ({ name: job.short, role: job.title, color: TINTS[job.tint].bar, job })),
  ...projects.map(p => ({ name: p.title, role: p.tagline, color: projectDot(p.title) })),
];
const skillsAt = (place: string) => skillsUsed[place] ?? [];
const usedAt = (skill: SkillName) => PLACES.filter(p => skillsAt(p.name).includes(skill));

// "MEDsys and 4 more", "MEDsys, 3 projects", "Sparks"
function usedLine(skill: SkillName) {
  const all = usedAt(skill);
  const jobs = all.filter(p => p.job);
  const own = all.filter(p => !p.job);
  if (jobs.length > 1) return `${jobs[0].name} and ${all.length - 1} more`;
  return [jobs[0]?.name, own.length > 1 ? `${own.length} projects` : own[0]?.name].filter(Boolean).join(', ');
}

const Star = () => <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />;

function Cover({ place, dark, size }: { place: Place; dark: boolean; size: React.CSSProperties }) {
  if (place.job) return (
    <span className={s.cover} aria-hidden="true" style={{ ...size, background: `linear-gradient(150deg, color-mix(in oklab, ${place.color}, #fff 22%), color-mix(in oklab, ${place.color}, #000 12%))` }}>
      {place.job.logo}
    </span>
  );
  const shot = homeShots(place.name)[0];
  return (
    <span className={s.cover} style={{ ...size, background: albumTint(place.name, dark) }}>
      {shot && (isTallShot(shot)
        ? <span className={s.phone}><Image src={shot.src} alt="" width={shot.w} height={shot.h} sizes="120px" /></span>
        : <Image src={shot.src} alt="" fill sizes="240px" style={{ objectFit: 'cover', objectPosition: 'top' }} />)}
    </span>
  );
}

export default function SkillsWindow({ dark, onOpen }: { dark: boolean; onOpen: (id: string) => void }) {
  const tk = T(dark);
  const [trail, setTrail] = useState<View[]>([HOME]);
  const [cat, setCat] = useState('');
  const [query, setQuery] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const homeTop = useRef(0);
  const jumpedTo = useRef(-1);
  const from = useRef<string | null>(null);

  const view = trail[trail.length - 1];
  const q = query.trim().toLowerCase();
  const onHome = !q && view.kind === 'home';

  const open = useCallback((next: View) => {
    from.current = null;
    setQuery('');
    setTrail(t => {
      const now = t[t.length - 1];
      return now.kind !== 'home' && next.kind !== 'home' && now.name === next.name ? t : [...t, next];
    });
  }, []);
  const back = () => {
    if (view.kind !== 'home') from.current = view.name;
    setTrail(t => t.slice(0, -1));
  };

  // Spotlight opens a skill's own page
  useEffect(() => {
    const take = () => {
      const name = consumeSkill();
      if (name) open({ kind: 'skill', name });
    };
    take();
    window.addEventListener('openSkill', take);
    return () => window.removeEventListener('openSkill', take);
  }, [open]);

  // A new page starts at its top, with focus on its name. Back returns to the row it was opened from.
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; if (view.kind === 'home') return; }
    const el = scroller.current;
    if (!el) return;
    el.scrollTop = view.kind === 'home' ? homeTop.current : 0;
    const row = from.current && el.querySelector<HTMLElement>(`[data-name="${CSS.escape(from.current)}"]`);
    (row || heading.current)?.focus({ preventScroll: true });
    if (row) row.scrollIntoView({ block: 'nearest' });
  }, [view]);

  const tops = () => [...scroller.current!.querySelectorAll<HTMLElement>('section[data-cat]')];
  const showCat = (next: string) => {
    setQuery('');
    setCat(next);
    if (view.kind !== 'home') { homeTop.current = 0; from.current = null; setTrail([HOME]); }
    // After the home page is back on screen
    requestAnimationFrame(() => {
      const el = scroller.current;
      if (!el) return;
      const section = tops().find(x => x.dataset.cat === next);
      el.scrollTop = section ? section.offsetTop - el.offsetTop + 10 : 0;
      jumpedTo.current = homeTop.current = el.scrollTop;
    });
  };
  const onScroll = () => {
    const el = scroller.current;
    if (!onHome || !el) return;
    homeTop.current = el.scrollTop;
    // The last group can't reach the top, so a jump keeps the group that was asked for
    if (Math.abs(el.scrollTop - jumpedTo.current) < 2) return;
    jumpedTo.current = -1;
    setCat(tops().filter(x => x.offsetTop - el.offsetTop < el.scrollTop + 60).pop()?.dataset.cat ?? '');
  };

  const openPlace = (p: Place) => {
    if (p.job) { requestExperienceSection('work', experiences.indexOf(p.job)); onOpen('experience'); }
    else { requestProjectDetail(p.name); onOpen('projects'); }
  };

  const shelf = (names: readonly SkillName[]) => (
    <div className={s.rows}>
      {names.map(name => (
        <button key={name} className={s.app} data-name={name} onClick={() => open({ kind: 'skill', name })}>
          <SkillBadge name={name} size={46} />
          {/* It can go on to a second line after its slash */}
          <span><b>{name.split('/').map((part, i) => i ? <Fragment key={part}>/<wbr />{part}</Fragment> : part)}</b><small>{usedLine(name)}</small></span>
          <span className={s.open}>Open</span>
        </button>
      ))}
    </div>
  );

  const skill = view.kind === 'skill' ? ALL.find(x => x.name === view.name) : undefined;
  const place = view.kind === 'place' ? PLACES.find(p => p.name === view.name) : undefined;
  const hits = q ? ALL.filter(x => x.name.toLowerCase().includes(q)).map(x => x.name) : [];

  let page: React.ReactNode;
  if (q) {
    page = hits.length ? shelf(hits) : <p className={s.empty}>No skills match “{query.trim()}”</p>;
  } else if (skill) {
    const used = usedAt(skill.name);
    const jobs = used.filter(p => p.job);
    const own = used.length - jobs.length;
    page = (
      <>
        <div className={s.top}>
          <SkillBadge name={skill.name} size={112} />
          <div>
            <h2 ref={heading} tabIndex={-1}>{skill.name}</h2>
            <p>{coreSkills.includes(skill.name) ? 'Core stack, ' : ''}{skill.cat}</p>
          </div>
        </div>
        {used.length > 0 && (
          <>
            <dl className={s.facts}>
              {jobs.length > 0 && <div><dt>At work</dt><dd>{jobs.map(p => p.name).join(', ')}</dd></div>}
              {own > 0 && <div><dt>My projects</dt><dd>{own}</dd></div>}
              <div><dt>Category</dt><dd>{skill.cat}</dd></div>
            </dl>
            <section className={s.shelf}>
              <h3>Where I used it</h3>
              <div className={s.cards}>
                {used.map(p => (
                  <button key={p.name} className={s.card} data-name={p.name} onClick={() => open({ kind: 'place', name: p.name })}>
                    <Cover place={p} dark={dark} size={{ height: 112, fontSize: 38 }} />
                    <b>{p.name}</b>
                    <small>{p.role}</small>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
        <section className={s.shelf}>
          <h3>More in {skill.cat}</h3>
          {shelf(skills[skill.cat].filter(name => name !== skill.name))}
        </section>
      </>
    );
  } else if (place) {
    const here = ALL.filter(x => skillsAt(place.name).includes(x.name)).map(x => x.name);
    page = (
      <>
        <div className={s.top}>
          <Cover place={place} dark={dark} size={{ width: place.job ? 92 : 148, height: 92, fontSize: 34, flexShrink: 0 }} />
          <div>
            <h2 ref={heading} tabIndex={-1}>{place.name}</h2>
            <p>{place.role}</p>
          </div>
          <button className={s.open} onClick={() => openPlace(place)}>{place.job ? 'See the job' : 'See the project'}</button>
        </div>
        <h3>{here.length} skills</h3>
        {shelf(here)}
      </>
    );
  } else {
    page = (
      <>
        <div className={s.hero}>
          <h3>{coreSkills.slice(0, -1).join(', ')} and {coreSkills[coreSkills.length - 1]}</h3>
          <p>My core stack, database to screen</p>
          {coreSkills.map((name, i) => (
            <button key={name} aria-label={name} onClick={() => open({ kind: 'skill', name })}><SkillBadge name={name} size={i === 1 ? 104 : 92} /></button>
          ))}
        </div>
        {Object.entries(skills).map(([name, names]) => (
          <section key={name} className={s.shelf} data-cat={name}>
            <h3>{name}</h3>
            {shelf(names)}
          </section>
        ))}
      </>
    );
  }

  const vars = {
    '--pane': tk.pane, '--line': tk.sep, '--soft': tk.label2, '--fill': tk.fill, '--accent': tk.accent,
  } as React.CSSProperties;

  return (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', color: tk.label, ...vars }}>
      <Sidebar dark={dark} width={196} label="Skills">
        <label className="focus-box" style={{
          margin: '0 2px 10px', display: 'flex', alignItems: 'center', gap: 6, height: 28, padding: '0 9px',
          borderRadius: 7, background: dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.06)', color: tk.label2,
        }}>
          <SearchLine />
          <input
            type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search skills" aria-label="Search skills"
            style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', outline: 'none', fontSize: 13, color: tk.label }}
          />
        </label>
        {['', ...Object.keys(skills)].map(c => (
          <SidebarItem
            key={c} dark={dark} label={c || 'Core stack'} selected={onHome && cat === c} onClick={() => showCat(c)}
            icon={
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke={tk.accent} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                {c ? CATS[c].icon : <Star />}
              </svg>
            }
          />
        ))}
        <SidebarHeading dark={dark}>Where I used them</SidebarHeading>
        {PLACES.map(p => (
          <SidebarItem
            key={p.name} dark={dark} label={p.name} selected={!q && place?.name === p.name} onClick={() => open({ kind: 'place', name: p.name })}
            icon={<span className={s.dot} style={{ background: p.color }} />}
          />
        ))}
      </Sidebar>

      <div className={s.pane}>
        <Toolbar style={{ padding: onHome || q ? '6px 24px 0' : '0 16px' }}>
          {onHome || q
            ? <h2 ref={heading} tabIndex={-1} className={s.title}>{q ? 'Results' : 'Skills'}</h2>
            : <ToolbarButton dark={dark} label="Back" onClick={back}><ChevronLeft s={17} /></ToolbarButton>}
        </Toolbar>
        <div ref={scroller} className={s.scroll} onScroll={onScroll}>
          <div key={q ? 'search' : trail.length} className={s.page} style={{ paddingTop: 8, animation: 'fadeIn .2s ease' }}>{page}</div>
        </div>
      </div>
    </div>
  );
}

import Image from 'next/image';
import {
  ME, together, certifications, contactHello, experiences, homeShots, job, profilePhoto, projects, resumeFile, skills, techLine, type Tint,
} from '@/constants';
import { TINTS } from '@/components/projectColors';
import { Link } from '@/components/nav';
import Device from './Device';
import { CopyAddress, OpenProject, Photos, ThemeToggle } from './HomeTools';
import { career } from './career';
import DeskTile from './DeskTile';
import ProjectPic from './ProjectPic';
import Icon, { type IconName } from './icons';
import { DESK_TILE, MAC_SCREEN, SECTIONS } from './shared';
import s from './home.module.css';

const away = { target: '_blank', rel: 'noopener noreferrer' } as const;

// One card per area, named after the skill used most in it
const AREAS: { name: string; area: string; icon: IconName; color: string; from: string[] }[] = [
  { name: 'C# / .NET',  area: 'Backend',        icon: 'server', color: 'linear-gradient(150deg, #b06bff, #7a35e8)', from: ['Backend'] },
  { name: 'React',      area: 'Frontend',       icon: 'window', color: 'linear-gradient(150deg, #ffb02e, #ef7a00)', from: ['Frontend', 'Languages'] },
  { name: 'SQL Server', area: 'Data and cloud', icon: 'data',   color: 'linear-gradient(150deg, #3fd0d6, #0b93a4)', from: ['Data and cloud'] },
  { name: 'Git',        area: 'Tools',          icon: 'branch', color: 'linear-gradient(150deg, #5b8def, #1f55c8)', from: ['Tools'] },
];
// A mark's colors in both themes, for the stylesheet to pick from
const markOf = (tint: Tint) => {
  const { bg, fg, bgDark, fgDark } = TINTS[tint];
  return { '--day-bg': bg, '--day': fg, '--night-bg': bgDark, '--night': fgDark } as React.CSSProperties;
};
const alsoIn = (a: (typeof AREAS)[number]) =>
  a.from.flatMap(k => skills[k] ?? []).filter(x => x !== a.name && !['C#', 'SQL'].includes(x));

function ProjectText({ p }: { p: (typeof projects)[number] }) {
  return (
    <>
      <p className={s.tech}>{techLine(p.techStack)}</p>
      <div className={s.row}>
        <OpenProject title={p.title} className={`${s.button} ${s.primary}`} />
        <a className={s.button} href={p.link} {...away} aria-label={`${p.title} code on GitHub`}>Code</a>
      </div>
    </>
  );
}

export default function HomePage() {
  const now = experiences[0];
  const [first, ...rest] = projects;
  return (
    <>
      <header className={`${s.bar} ${s.quiet}`}>
        <div className={s.wrap}>
          <a className={s.me} href="#top" aria-label={ME.name}><Image src={profilePhoto} alt="" width={34} height={34} /><span>{ME.name}</span></a>
          <nav aria-label="Sections">
            {SECTIONS.map(x => <a key={x.id} href={`#${x.id}`}>{x.label}</a>)}
          </nav>
          <ThemeToggle className={`${s.button} ${s.round}`} />
          <Link className={s.button} href="/mac"><Icon name="mac" s={18} w={2} className={s.onMac} /><Icon name="iphone" s={18} w={2} className={s.onPhone} /><Icon name="ipad" s={18} w={2} className={s.onTablet} /><Device /></Link>
          <a className={`${s.button} ${s.primary}`} href={resumeFile.href} {...away}>Resume</a>
        </div>
      </header>

      <div className={s.wrap} id="top">
        <div className={`${s.grid} ${s.first}`}>
          <section className={`${s.tile} ${s.intro}`} aria-label="Introduction">
            <div className={s.who}>
              <Image src={profilePhoto} alt="Tomy F. Romero" width={84} height={84} priority />
              <span><Icon name="pin" />{ME.location}</span>
            </div>
            <h1>Tomy F.<br /> Romero</h1>
            <p>{ME.line} <span>C#, React and SQL&nbsp;Server.</span></p>
            <div className={s.row}>
              <a className={`${s.button} ${s.primary}`} href={resumeFile.href} {...away}><Icon name="download" w={2.1} />Resume</a>
              <a className={s.button} href="#contact">Email</a>
              <a className={s.button} href={ME.github} {...away}>GitHub</a>
              <a className={s.button} href={ME.linkedin} {...away}>LinkedIn</a>
            </div>
          </section>

          <div className={`${s.tile} ${s.macTile}`}>
            {/* Its wallpaper, until the Mac itself has started */}
            <div id={MAC_SCREEN} className={s.screen}>
              {(['', '-dark'] as const).map(theme => (
                <span key={theme} className={theme ? s.darkOnly : s.lightOnly}>
                  <Image className={s.onMac} src={`/paint/paint${theme}.webp`} alt="" fill sizes="(max-width: 1080px) 95vw, 750px" />
                  <Image className={s.onTouch} src={`/paint/mist${theme}.webp`} alt="" fill sizes="(max-width: 640px) 160px, 95vw" />
                </span>
              ))}
            </div>
            <div className={s.caption}>
              <span className={s.onMac}>My Mac. It works: open windows, search, draw, ask in SQL.</span>
              <span className={s.onPhone}>My iPhone, with my work on it</span>
              <span className={s.onTablet}>My iPad, with my work on it</span>
              <span className={s.pill}><Icon name="grow" s={17} w={2.2} />Open it</span>
            </div>
            <Link href="/mac" className={s.cover}><span className="sr-only">Open <Device /></span></Link>
          </div>

          <section className={`${s.tile} ${s.job}`} aria-label="My job">
            <div className={s.jobHead}>
              <span className={s.mark} data-long={now.logo.length} style={markOf(now.tint)}>{now.logo}</span>
              <div>
                <h2>{now.title}</h2>
                <p>{now.company}, since {now.date.split(' - ')[0]}</p>
              </div>
            </div>
            <dl>{job.words.map(([word, text]) => <div key={word}><dt>{word}</dt><dd>{text}</dd></div>)}</dl>
          </section>

          <Photos />

          <div className={`${s.tile} ${s.number}`}><b>{job.count}</b><span>{job.countLabel}</span></div>
        </div>

        <section id="experience" className={s.section}>
          <h2 className={s.title}>Experience</h2>
          <div className={s.grid}>
            <ul className={`${s.tile} ${s.path}`}>
              {career.map(r => (
                <li key={r.place}>
                  <span className={s.mark} data-long={r.mark.length} style={markOf(r.tint)} aria-hidden="true">{r.mark}</span>
                  <div><h3>{r.title}</h3><span>{r.place}</span></div>
                  <span className={s.dates}>{r.dates}</span>
                  <p>{r.text}</p>
                </li>
              ))}
            </ul>
            <div className={s.side}>
              <div className={`${s.tile} ${s.bio}`}><p>{ME.across}</p><p>{ME.after}</p></div>
              <div className={`${s.tile} ${s.certificates}`}>
                <h3>Certificates</h3>
                {certifications.map(c => (
                  <a key={c.name} href={c.url} {...away}><span>{c.name}<small>{c.issuer}, {together(c.issued)}</small></span><Icon name="out" s={20} /></a>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="projects" className={s.section}>
          <h2 className={s.title}>Projects I built on my own time</h2>
          <div className={s.grid}>
            <article className={`${s.tile} ${s.feature}`}>
              <ProjectPic p={first} shots={homeShots(first.title)} big />
              <div className={s.featureText}>
                <h3>{first.title}</h3>
                <p className={s.line}>{first.tagline}</p>
                <p>{first.description}</p>
                <ProjectText p={first} />
              </div>
            </article>
            {rest.map(p => (
              <article key={p.title} className={`${s.tile} ${s.project} ${rest.length > 2 ? s.third : ''}`}>
                <ProjectPic p={p} shots={homeShots(p.title)} />
                <h3>{p.title}</h3>
                <p className={s.line}>{p.tagline}</p>
                <ProjectText p={p} />
              </article>
            ))}
          </div>
        </section>

        <section className={s.section} aria-label="My Desk">
          <div id={DESK_TILE} className={`${s.tile} ${s.deskTile}`}><DeskTile /></div>
        </section>

        <section id="skills" className={s.section}>
          <h2 className={s.title}>Skills</h2>
          <div className={s.grid}>
            {AREAS.map(a => (
              <div key={a.name} className={`${s.tile} ${s.skill}`}>
                <span className={s.skillIcon} style={{ background: a.color }}><Icon name={a.icon} s={25} /></span>
                <h3>{a.name}</h3>
                <p>{a.area}</p>
                <ul>{alsoIn(a).map(x => <li key={x}>{x}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        <section id="contact" className={s.section}>
          <div className={`${s.tile} ${s.contact}`}>
            <div className={s.painting}>
              {(['', '-dark'] as const).map(theme => (
                <span key={theme} className={theme ? s.darkOnly : s.lightOnly}>
                  <Image src={`/paint/paint${theme}.webp`} alt="" fill sizes="(max-width: 760px) 160vw, (max-width: 1280px) 137vw, 1760px" />
                </span>
              ))}
            </div>
            <h2>Write to me</h2>
            <p>{contactHello}</p>
            <a className={s.address} href={`mailto:${ME.email}`}>{ME.email}</a>
            <div className={s.row}>
              <CopyAddress className={`${s.button} ${s.primary}`} />
              <a className={s.button} href={ME.linkedin} {...away}>LinkedIn</a>
              <a className={s.button} href={ME.github} {...away}>GitHub</a>
            </div>
          </div>
        </section>

        <footer className={s.footer}><span>{ME.name}, {ME.location}</span><Link href="/mac">Open <Device /></Link></footer>
      </div>
    </>
  );
}

import Image from 'next/image';
import { ME, profilePhoto, projectDetails, projects, resumeFile } from '@/constants';
import { ThemeToggle } from '@/components/home/HomeTools';
import Icon from '@/components/home/icons';
import s from '@/components/home/home.module.css';
import Showcase, { PLATFORM } from '@/components/ProjectShowcase';
import { Link } from '@/components/nav';
import p from './project.module.css';

const away = { target: '_blank', rel: 'noopener noreferrer' } as const;

// A project's own page, and the same page as its app (MobileView), where the
// way back is the home screen
export default function ProjectPage({ title, dark, onBack, app }: {
  title: string; dark: boolean; onBack: () => void; app?: { scrollRef: (el: HTMLDivElement | null) => void; ready: () => void };
}) {
  const detail = projectDetails.find(x => x.title === title);
  const summary = projects.find(x => x.title === title);
  if (!detail || !summary) return null;
  const me = <><Image src={profilePhoto} alt="" width={34} height={34} /><span>{ME.name}</span></>;

  return (
    <div ref={app?.scrollRef} className={`${s.scroller} ${p.page} ${app ? p.app : ''}`}>
      <header className={s.bar}>
        <div className={s.wrap}>
          <button
            type="button" ref={el => { if (el) app?.ready(); }} data-home={app && ''} className={`${s.button} ${p.back}`} aria-label={app ? 'Home' : 'Back to the portfolio'}  onClick={onBack}
          >
            <Icon name="back" w={2.2} /><span className={s.wide}>{app ? 'Home' : 'Back'}</span>
          </button>
          {app ? <span className={s.me}>{me}</span> : <Link className={s.me} href="/" aria-label={ME.name}>{me}</Link>}
          <ThemeToggle className={`${s.button} ${s.round}`} />
          <a className={`${s.button} ${s.primary}`} href={resumeFile.href} {...away}>Resume</a>
        </div>
      </header>

      <div className={s.wrap}>
        <div className={p.head}>
          <div>
            <p>{PLATFORM[summary.platform]}, {detail.year}</p>
            {app ? <h2>{detail.title}</h2> : <h1>{detail.title}</h1>}
            <p>{summary.tagline}</p>
          </div>
          <div className={s.row}>
            {detail.githubrepo && <a className={s.button} href={detail.githubrepo} {...away}><Icon name="code" />View on GitHub</a>}
            {detail.isLive && detail.livelink && <a className={s.button} href={detail.livelink} {...away}>Live demo<Icon name="out" s={17} w={2.1} /></a>}
          </div>
        </div>
        <div className={p.body}><Showcase title={detail.title} dark={dark} page /></div>
      </div>
    </div>
  );
}

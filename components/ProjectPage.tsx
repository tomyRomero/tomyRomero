import Image from 'next/image';
import { ME, profilePhoto, projectDetails, projects, resumeFile } from '@/constants';
import { ThemeToggle } from '@/components/home/HomeTools';
import Icon from '@/components/home/icons';
import s from '@/components/home/home.module.css';
import Showcase, { kindOf } from '@/components/ProjectShowcase';
import { Link } from '@/components/nav';
import p from './project.module.css';

const away = { target: '_blank', rel: 'noopener noreferrer' } as const;

// A project's own page on the site
export default function ProjectPage({ title, dark, onBack }: { title: string; dark: boolean; onBack: () => void }) {
  return (
    <div className={`${s.scroller} ${p.page}`}>
      <header className={s.bar}>
        <div className={s.wrap}>
          <button type="button" className={`${s.button} ${p.back}`} aria-label="Back to Classic" onClick={onBack}>
            <Icon name="back" w={2.2} />Classic
          </button>
          <Link className={s.me} href="/" aria-label={ME.name}><Image src={profilePhoto} alt="" width={34} height={34} /><span>{ME.name}</span></Link>
          <ThemeToggle className={`${s.button} ${s.round}`} />
          <a className={`${s.button} ${s.primary}`} href={resumeFile.href} {...away}>Resume</a>
        </div>
      </header>
      <ProjectBody title={title} dark={dark} />
    </div>
  );
}

// app: on the phone, where the screen has a heading of its own (mobile/ProjectScreen)
export function ProjectBody({ title, dark, app = false }: { title: string; dark: boolean; app?: boolean }) {
  const detail = projectDetails.find(x => x.title === title);
  const summary = projects.find(x => x.title === title);
  if (!detail || !summary) return null;
  const Title = app ? 'h2' : 'h1';
  return (
    <div className={s.wrap}>
      <div className={p.head}>
        <div>
          <p>{kindOf(summary)}</p>
          <Title>{detail.title}</Title>
          <p>{summary.tagline}</p>
        </div>
        <div className={s.row}>
          {detail.githubrepo && <a className={s.button} href={detail.githubrepo} {...away}><Icon name="code" />View on GitHub</a>}
          {detail.isLive && detail.livelink && <a className={s.button} href={detail.livelink} {...away}>Live demo<Icon name="out" s={17} w={2.1} /></a>}
        </div>
      </div>
      <div className={p.body}><Showcase title={detail.title} dark={dark} page /></div>
    </div>
  );
}

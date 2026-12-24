'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ME, profilePhoto, projectDetails, projects, resumeFile } from '@/constants';
import { ThemeToggle } from '@/components/home/HomeTools';
import Icon from '@/components/home/icons';
import s from '@/components/home/home.module.css';
import Showcase, { PLATFORM } from '@/components/ProjectShowcase';
import { Link, cameFromPortfolio, useNavigate } from '@/components/nav';
import { useDark } from '@/components/theme';
import p from './project.module.css';

const away = { target: '_blank', rel: 'noopener noreferrer' } as const;

export default function ProjectPage({ params }: { params: { title: string } }) {
  const router = useRouter();
  const go = useNavigate();
  const dark = useDark();

  const name = decodeURIComponent(params.title);
  const detail = projectDetails.find(x => x.title === name);
  const summary = projects.find(x => x.title === name);
  if (!detail || !summary) return null;   // the layout answers with the 404 page

  return (
    <div className={`${s.scroller} ${p.page}`}>
      <header className={s.bar}>
        <div className={s.wrap}>
          <button
            type="button" className={`${s.button} ${p.back}`} aria-label="Back to the portfolio"
            onClick={() => { if (cameFromPortfolio()) router.back(); else go('/'); }}
          >
            <Icon name="back" w={2.2} /><span className={s.wide}>Back</span>
          </button>
          <Link className={s.me} href="/" aria-label={ME.name}><Image src={profilePhoto} alt="" width={34} height={34} /><span>{ME.name}</span></Link>
          <ThemeToggle className={`${s.button} ${s.round}`} />
          <a className={`${s.button} ${s.primary}`} href={resumeFile.href} {...away}>Resume</a>
        </div>
      </header>

      <div className={s.wrap}>
        <div className={p.head}>
          <div>
            <p>{PLATFORM[summary.platform]}, {detail.year}</p>
            <h1>{detail.title}</h1>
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

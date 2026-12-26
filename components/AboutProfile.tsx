'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { ME, aboutPhotos, education, experiences, job, profilePhoto, resumeFile } from '@/constants';
import { requestResume } from './mac/ResumeDialog';
import { Briefcase, CheckIcon, ChevronRight, Envelope, GradCap, PinLine, ShareIcon } from './mac/Native';
import { copyText } from './copyText';
import type { PhotoGallery } from './usePhotoGallery';
import styles from './about.module.css';

const paths = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  linkedin: 'M3 3h18v18H3zM7 11v6M7 7.5v.2M11 17v-6m0 3c0-4 6-4 6 0v3',
  github: 'M9 21c-5 1.5-4-2-6-2.5M15.5 22v-3.5c0-1-.3-1.7-.8-2 3.5-.4 6.3-1.8 6.3-6.2 0-1.3-.5-2.6-1.6-3.5.3-1.1.3-2.5-.1-3.7-1.5 0-3 1-4 1.5a14 14 0 0 0-6.6 0c-1-.5-2.5-1.5-4-1.5-.4 1.2-.4 2.6-.1 3.7A4.5 4.5 0 0 0 3 10.3c0 4.4 2.8 5.8 6.3 6.2-.5.3-.8 1-.8 2V22',
};

function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

type Props = {
  dark: boolean;
  openPhoto: PhotoGallery['show'];
  onContact: () => void;
  onExperience: (section: 'work' | 'education') => void;
  phone?: {
    bar: (tucked: boolean, share: React.ReactNode) => React.ReactNode;   // the bar every app there has
    scrollRef: React.RefCallback<HTMLDivElement>;
  };
  children?: React.ReactNode;
};

const role = experiences[0];
const school = education[0];
const historyRows = [
  { section: 'work', title: 'All experience', place: experiences.map(e => e.short).join(', '), dates: `${experiences[experiences.length - 1].start.slice(0, 4)} - Present` },
  { section: 'education', title: `${school.degree === 'Bachelor of Science' ? 'B.S.' : school.degree} ${school.field}`, place: school.institution, dates: school.years },
] as const;

export default function AboutProfile({ dark, openPhoto, onContact, onExperience, phone, children }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const [copied, setCopied] = useState(false);
  const Heading = phone ? 'h1' : 'h2';

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const share = (
    <>
      <span role="status" className={styles.said}>{copied && 'Link copied'}</span>
      <button
        className={styles.share} aria-label="Copy link to this portfolio" title="Copy link"
        onClick={async () => setCopied(await copyText(ME.portfolio))}
      >
        {copied ? <CheckIcon /> : <ShareIcon s={18} />}
      </button>
    </>
  );

  return (
    <div className={styles.profile} data-dark={dark} data-phone={!!phone}>
      {phone ? phone.bar(scrolled, share) : (
        <div className={styles.bar} data-drag="" data-scrolled={scrolled}><strong>About Me</strong>{share}</div>
      )}
      <div
        className={styles.scroll} ref={phone?.scrollRef}
        onScroll={e => setScrolled(e.currentTarget.scrollTop > (phone ? 30 : 0))}
      >
        <header className={styles.sidebar}>
          <div className={styles.contact}>
            <div className={styles.identity}>
              <Image src={profilePhoto} alt="" width={109} height={109} draggable={false} />
              <div>
                <Heading>{ME.name}</Heading>
                <p>{ME.title}</p>
                <small><PinLine s={14} />{ME.location}</small>
              </div>
              <a className={styles.resume} href={resumeFile.href} onClick={e => { e.preventDefault(); requestResume(); }}>
                <Icon name="download" />Resume
              </a>
            </div>
            <div className={styles.links}>
              <button onClick={onContact}><Envelope s={17} />Email</button>
              <a href={ME.github} target="_blank" rel="noopener noreferrer"><Icon name="github" />GitHub</a>
              <a href={ME.linkedin} target="_blank" rel="noopener noreferrer"><Icon name="linkedin" />LinkedIn</a>
            </div>
          </div>
        </header>
        <div className={styles.content}>
          <section className={styles.job} aria-label="My job">
            <h3>{role.title}</h3>
            <p className={styles.company}>{role.company}, since {role.date.split(' - ')[0]}</p>
            <p>{job.about}</p>
            <dl>{job.words.map(([word, text]) => <div key={word}><dt>{word}</dt><dd>{text}</dd></div>)}</dl>
            <p>{ME.after}</p>
          </section>
          <div className={styles.history}>
            {historyRows.map(({ section, title, place, dates }) => (
              <button key={section} onClick={() => onExperience(section)}>
                {section === 'work' ? <Briefcase s={20} /> : <GradCap s={20} />}
                <span className={styles.details}>
                  <strong>{title}</strong>
                  <span>{place}</span>
                </span>
                <span>{dates}</span>
                <span className="sr-only">{section === 'work' ? 'Experience' : 'Education'}</span>
                <ChevronRight s={13} />
              </button>
            ))}
          </div>
          <section className={styles.prints} aria-label="Photos">
            {aboutPhotos.slice(0, 3).map((photo, i) => (
              <button key={photo.title} aria-label={`Open photo: ${photo.title}`} onClick={e => openPhoto(i, e.currentTarget)}>
                <Image src={photo.img} alt="" sizes="140px" quality={90} />
                <span>{photo.caption ?? photo.title}</span>
              </button>
            ))}
          </section>
        </div>
        {phone && (
          <>
            {children}
            <a className={styles.credits} href="/icons/portfolio/credits.txt" target="_blank" rel="noopener noreferrer">Icon credits</a>
          </>
        )}
      </div>
    </div>
  );
}

'use client';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { ME, homePhotos, homeShots, isTallShot, projectDetails, projects, shotLabel } from '@/constants';
import { copyText } from '@/components/copyText';
import { still } from '@/components/effects';
import { Link, plainClick } from '@/components/nav';
import { setTheme, useDark } from '@/components/theme';
import ScrollThumbs from '@/components/mac/ScrollThumbs';
import Icon from './icons';
import { closeDialog } from './shared';
import s from './home.module.css';

export function ThemeToggle({ className }: { className: string }) {
  const dark = useDark();
  return (
    <button type="button" className={className} onClick={() => setTheme(!dark)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      <Icon name={dark ? 'sun' : 'moon'} w={2} />
    </button>
  );
}

export function CopyAddress({ className }: { className: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button type="button" className={className} onClick={async () => setCopied(await copyText(ME.email))}>
      <Icon name={copied ? 'check' : 'copy'} /><span role="status">{copied ? 'Copied' : 'Copy the address'}</span>
    </button>
  );
}

// Turns by itself, slowly, and only while someone could be looking
export function Photos() {
  const [at, setAt] = useState(0);
  const path = usePathname();
  const [first] = useState(path === '/');   // under the Mac or the desk it can wait
  const tile = useRef<HTMLButtonElement>(null);
  const next = () => setAt(i => (i + 1) % homePhotos.length);
  useEffect(() => {
    if (still()) return;
    const timer = setInterval(() => { if (!document.hidden && !tile.current?.closest('[inert]')) next(); }, 6000);
    return () => clearInterval(timer);
  }, []);
  const ahead = (at + 1) % homePhotos.length;
  return (
    <button ref={tile} type="button" className={`${s.tile} ${s.photos}`} onClick={next} aria-label={`${homePhotos[at].title}. Show the next photo`}>
      {homePhotos.map((p, i) => (i === at || i === ahead || i === (at + homePhotos.length - 1) % homePhotos.length) && (
        <Image key={p.title} src={p.img} alt="" fill sizes="(max-width: 1080px) 50vw, 320px" priority={first && i === 0} style={{ opacity: i === at ? 1 : 0 }} />
      ))}
      <span>{homePhotos[at].title}</span>
    </button>
  );
}

// A real link to the project's own page that opens a short version in place
export function OpenProject({ title, className }: { title: string; className: string }) {
  const [open, setOpen] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  // Back from the project's own page returns to its sheet
  useEffect(() => { if (window.history.state?.sheet === title) setOpen(true); }, [title]);
  return (
    <>
      <a
        ref={link} className={className} href={`/project/${encodeURIComponent(title)}`} aria-haspopup="dialog" aria-label={`How I built it: ${title}`}
        onClick={e => {
          if (!plainClick(e)) return;
          e.preventDefault();
          setOpen(true);
        }}
      >
        How I built it
      </a>
      {open && <ProjectSheet title={title} opener={link} onClose={() => setOpen(false)} />}
    </>
  );
}

function ProjectSheet({ title, opener, onClose }: { title: string; opener: RefObject<HTMLAnchorElement>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const p = projects.find(x => x.title === title)!;
  const detail = projectDetails.find(x => x.title === title)!;
  const shots = homeShots(title);
  const tall = isTallShot(shots[0]);
  const wide = shots.filter(x => !isTallShot(x));

  // Back closes the sheet, as people expect on a phone. A layout effect, since
  // the dialog has to close before it leaves the page to give the focus back.
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    scroller.current!.scrollTop = 0;
    if (window.history.state?.sheet !== title) window.history.pushState({ ...window.history.state, sheet: title }, '');
    const onPop = () => { if (window.history.state?.sheet !== title) onClose(); };
    addEventListener('popstate', onPop);
    return () => {
      removeEventListener('popstate', onPop);
      // eslint-disable-next-line react-hooks/exhaustive-deps
      closeDialog(el, opener.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = () => { if (window.history.state?.sheet === title) window.history.back(); else onClose(); };

  return (
    <dialog
      ref={dialog} className={s.sheet} aria-labelledby="sheet-title"
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}
    >
      <button type="button" className={s.shut} onClick={close} aria-label="Close"><Icon name="close" s={20} w={2.3} /></button>
      <ScrollThumbs host={dialog} ends={26} />
      <div ref={scroller} className={s.sheetScroll}>
        <div className={`${s.stage} ${tall ? s.stagePhones : ''}`} style={{ background: `linear-gradient(150deg, ${p.tint.join()})` }}>
          {(tall ? shots.slice(0, 4) : [wide[at]]).map(x => (
            <Image key={x.src} src={x.src} width={x.w} height={x.h} alt={`${title}: ${shotLabel(x)}`} sizes={tall ? '(max-width: 640px) 30vw, 210px' : '(max-width: 980px) 90vw, 860px'} className={x.framed ? s.framed : ''} />
          ))}
        </div>
        {!tall && wide.length > 1 && (
          <div className={s.thumbs}>
            {wide.map((x, i) => (
              <button key={x.src} type="button" onClick={() => setAt(i)} aria-current={i === at} aria-label={shotLabel(x)}><Image src={x.src} width={86} height={54} alt="" /></button>
            ))}
          </div>
        )}
        <div className={s.sheetText}>
          <div className={s.sheetHead}>
            <div><h2 id="sheet-title">{title}</h2><p>{p.tagline}</p></div>
            <a className={s.button} href={p.link} target="_blank" rel="noopener noreferrer"><Icon name="code" />Code</a>
          </div>
          <p className={s.about}>{detail.description}</p>
          <div className={s.choices}>
            {detail.decisions.map(d => <div key={d.title}><h3>{d.title}</h3><p>{d.body}</p></div>)}
          </div>
          <Link className={`${s.button} ${s.primary}`} href={`/project/${encodeURIComponent(title)}`}>See the whole project</Link>
        </div>
      </div>
    </dialog>
  );
}

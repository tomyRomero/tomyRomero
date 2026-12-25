import { useEffect, useRef, useState, type RefObject } from 'react';
import { ME, projects, resumeFile } from '@/constants';
import { copyText } from '@/components/copyText';
import { focusOn, useIsoLayoutEffect } from '@/components/effects';
import { FORECAST_URL } from '@/components/mac/weather';
import type { Over } from './HomeScreen';
import { AppArt, nameOf, projectApp, projectOf, type AppId, type IconId, type Open, type Part } from './Home';
import h from './home.module.css';
import f from './front.module.css';

type Item = { label: string; href?: string; download?: string; to?: [AppId, Part?]; copy?: string };

const ITEMS: Partial<Record<IconId, Item[]>> = {
  about:      [{ label: 'See my photos', to: ['photos'] }],
  work:       projects.map(p => ({ label: p.title, to: [projectApp(p.title)] })),
  experience: [{ label: 'Education', to: ['experience', 'education'] }],
  contact:    [{ label: 'Write an email', href: `mailto:${ME.email}` }, { label: 'Copy my address', copy: ME.email }],
  desk:       [{ label: 'Shoot hoops', to: ['desk', 'ball'] }, { label: 'Mess up the desk', to: ['desk', 'mess'] }],
  weather:    [{ label: 'The full forecast', href: FORECAST_URL }],
  resume:     [{ label: 'Open the PDF', href: resumeFile.href }, { label: 'Download it', href: resumeFile.href, download: resumeFile.filename }],
  github:     [{ label: 'All my repositories', href: `${ME.github}?tab=repositories` }],
};
const itemsOf = (id: IconId): Item[] => {
  const project = projects.find(p => p.title === projectOf(id));
  return project ? [{ label: 'See the code', href: project.link }] : ITEMS[id] ?? [];
};

// The menu of an icon that is held, beside a copy of it
export default function Shortcuts({ root, icon, open, put }: { root: RefObject<HTMLDivElement>; icon: HTMLElement; open: Open; put: (o: Over) => void }) {
  const id = icon.dataset.app as IconId, menu = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ x: number; y: number; w: number; right: boolean; low: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  useIsoLayoutEffect(() => {
    const all = root.current!.getBoundingClientRect(), r = icon.querySelector('[data-art]')!.getBoundingClientRect();
    const x = r.left - all.left, y = r.top - all.top;
    setPlace({ x, y, w: r.width, right: x > all.width / 2, low: y > all.height / 2 });
  }, [root, icon]);
  useEffect(() => { if (place) focusOn(menu.current); }, [place]);
  useEffect(() => () => { if (document.activeElement === document.body) focusOn(icon); }, [icon]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => put(null), 900);
    return () => clearTimeout(timer);
  }, [copied, put]);
  if (!place) return null;

  const { x, y, w, right, low } = place, movable = !!icon.closest('[data-grid]');
  const go = ({ to, copy }: Item) => {
    if (copy) { copyText(copy).then(ok => (ok ? setCopied(true) : put(null))); return; }
    put(null);
    if (to) open(to[0], icon, to[1]);
  };
  return (
    <div className={`${h.points} ${f.menu}`} role="dialog" aria-modal="true" aria-label={`${nameOf.get(id)} shortcuts`} onClick={() => put(null)}>
      <span className={f.raised} style={{ left: x, top: y, ['--ico' as string]: `${w}px` }}><AppArt id={id} /></span>
      <div
        ref={menu} tabIndex={-1} onClick={e => e.stopPropagation()}
        style={{
          [right ? 'right' : 'left']: right ? `calc(100% - ${x + w}px)` : x, [low ? 'bottom' : 'top']: low ? `calc(100% - ${y - 12}px)` : y + w + 12,
          transformOrigin: `${right ? 'right' : 'left'} ${low ? 'bottom' : 'top'}`,
        }}
      >
        {itemsOf(id).map(item => (item.href
          ? <a key={item.label} href={item.href} download={item.download} {...(/^mailto|^$/.test(item.href) || item.download ? {} : { target: '_blank', rel: 'noopener noreferrer' })} onClick={() => put(null)}>{item.label}</a>
          : <button key={item.label} type="button" onClick={() => go(item)}>{item.copy ? <span role="status">{copied ? 'Copied' : item.label}</span> : item.label}</button>
        ))}
        {movable && <button type="button" className={f.apart} onClick={() => put('moving')}>Move apps</button>}
      </div>
    </div>
  );
}

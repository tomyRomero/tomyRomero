'use client';
import Image from 'next/image';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { homeShots, isTallShot, projectDetails, projects, shotLabel, techLine } from '@/constants';
import { still } from '@/components/effects';
import ScrollThumbs from '@/components/mac/ScrollThumbs';
import Icon from '@/components/home/icons';
import { closeDialog } from '@/components/home/shared';
import { atTop, farEnough, watchPull } from '@/components/pull';
import Questions from './Questions';
import t from './table.module.css';

type Project = (typeof projects)[number];
const tint = (p: Project) => ({ background: `linear-gradient(150deg, ${p.tint.join()})` });

// Up to four cards sit in one row; more than that get smaller cards in rows
const count = projects.length, many = count > 4;
const columns = count <= 4 ? Math.max(3, count) : count <= 6 ? 3 : count <= 8 ? 4 : 5;
const TILTS = [-1.8, 1.2, -0.7, 1.9, -1.3, 0.8, -1.7, 1.4, -0.9, 1.6];

function CardFace({ p }: { p: Project }) {
  const shots = homeShots(p.title), tall = isTallShot(shots[0]);
  return (
    <span className={`${t.face} ${tall ? t.fan : ''}`} style={tint(p)}>
      {(tall ? shots.slice(0, 3) : shots.slice(0, 1)).map(x => (
        <Image key={x.src} src={x.src} width={x.w} height={x.h} alt="" sizes={tall ? '180px' : '(max-width: 760px) 90vw, 440px'} />
      ))}
    </span>
  );
}

// The cards that come out of the box. Three or thirty, it is the same box.
export default function Cards({ open, card, modal, from, onPick, onNext, onPutBack }: {
  open: boolean;
  card: number | undefined;                         // the one held up close
  modal: boolean;                                   // over the whole browser window, not only the desk
  from: (dealing: boolean) => { x: number; y: number };   // where the box is
  onPick: (card: number) => void;
  onNext: (card: number) => void;
  onPutBack: () => void;
}) {
  const root = useRef<HTMLDivElement | null>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const wasOpen = useRef(false);

  useLayoutEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    const el = root.current!, dealt = cards.current.flatMap(c => c ?? []);
    const done = () => { el.toggleAttribute('data-on', open); };
    el.getAnimations({ subtree: true }).forEach(a => a.cancel());
    if (open) { done(); el.scrollTop = 0; }
    if (still()) { done(); return; }

    const box = from(open), desk = el.getBoundingClientRect();
    const away = { opacity: 0, transform: open ? 'translateY(20px)' : 'none' }, shown = { opacity: 1, transform: 'none' };
    el.querySelector('h2')!.animate(open ? [away, shown] : [shown, away], { duration: open ? 460 : 180, delay: open ? 260 : 0, fill: 'both', easing: 'ease-out' });
    dealt.forEach((c, i) => {
      const r = c.getBoundingClientRect();
      const boxed = {
        transform: `translate3d(${desk.left + box.x - r.left - r.width / 2}px, ${desk.top + box.y - r.top - r.height / 2}px, 0)`
          + ` rotateZ(${(i % 2 ? 1 : -1) * (8 + i * 3 % 22)}deg) rotateY(${open ? -180 : 180}deg) scale(.62)`,
      };
      const flat = { transform: 'translate3d(0, 0, 0) rotateZ(0deg) rotateY(0deg) scale(1)' };
      const step = Math.min(i, 14);
      const a = open
        ? c.animate([boxed, flat], { duration: 760, delay: step * 70 + 90, fill: 'backwards', easing: 'cubic-bezier(.16,.86,.28,1)' })
        : c.animate([flat, boxed], { duration: 420, delay: step * 18, fill: 'both', easing: 'cubic-bezier(.5,0,.9,.5)' });
      if (!open && i === dealt.length - 1) a.onfinish = () => { done(); el.getAnimations({ subtree: true }).forEach(x => x.cancel()); };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <>
      <div ref={el => { root.current = el; if (el) el.inert = !open || (!modal && card !== undefined); }} className={t.cards}>
        <div>
          <h2>Projects<small>Built on nights and weekends, start to finish.</small></h2>
          <div className={`${t.deal} ${many ? t.many : ''}`} style={{ '--n': columns } as React.CSSProperties}>
            {projects.map((p, i) => (
              <button
                key={p.title} ref={el => { cards.current[i] = el; }} type="button" className={t.card}
                style={{ '--tilt': `${TILTS[i % TILTS.length]}deg` } as React.CSSProperties} aria-haspopup="dialog" onClick={() => onPick(i)}
              >
                <span className={t.front}><CardFace p={p} /><b>{p.title}</b><em>{p.tagline}</em></span>
                <span className={t.reverse} />
              </button>
            ))}
          </div>
        </div>
      </div>
      {!modal && <div className={t.dim} data-on={card !== undefined || undefined} onClick={onPutBack} />}
      <HeldCard card={card} modal={modal} home={i => cards.current[i]} onNext={onNext} onPutBack={onPutBack} />
    </>
  );
}

const FLAT = { transform: 'none', clipPath: 'inset(0 0 0% 0 round 32px)' };

// One card, held up close
function HeldCard({ card, modal, home, onNext, onPutBack }: {
  card: number | undefined; modal: boolean; home: (card: number) => HTMLButtonElement | null; onNext: (card: number) => void; onPutBack: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const title = useId();
  // Keeps its face while it is put back
  const [at, setAt] = useState(0);
  if (card !== undefined && card !== at) setAt(card);

  const p = projects[at], detail = projectDetails.find(d => d.title === p.title);
  const shots = homeShots(p.title), tall = isTallShot(shots[0]), phone = shots.find(x => isTallShot(x));
  const shown = tall ? shots.slice(0, 3) : [shots[0], phone].flatMap(x => x ?? []);

  const onDesk = () => {
    const a = home(at)!.getBoundingClientRect(), b = dialog.current!.getBoundingClientRect(), scale = a.width / b.width;
    return {
      transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${scale})`,
      clipPath: `inset(0 0 ${Math.max(0, 100 - a.height / (b.height * scale) * 100)}% 0 round 40px)`,
    };
  };

  useLayoutEffect(() => {
    const el = dialog.current!;
    if (card === undefined) {
      if (!el.open) return;
      const close = () => closeDialog(el, home(at));
      // From where a finger let go of it
      const from = { ...FLAT, transform: el.style.transform || 'none' };
      el.style.transform = '';
      if (still()) close(); else el.animate([from, onDesk()], { duration: 260, easing: 'cubic-bezier(.5,0,.8,.4)' }).onfinish = close;
      return;
    }
    const first = !el.open;
    if (!first) next.current?.focus(); else if (modal) el.showModal(); else el.show();
    scroller.current!.scrollTop = 0;
    if (still()) return;
    if (first) el.animate([onDesk(), FLAT], { duration: 440, easing: 'cubic-bezier(.16,.9,.3,1)' });
    else el.animate([{ transform: 'translateX(60cqw) rotate(9deg)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.16,.9,.3,1)' });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card]);

  // Pulled down it goes back to its place, or springs back up
  const putBack = useRef(onPutBack), held = useRef(false);
  putBack.current = onPutBack;
  held.current = card !== undefined;
  useEffect(() => {
    const el = dialog.current!;
    let x0 = 0, y0 = 0, dy = 0;
    return watchPull(el, null, {
      // On its way back it can't be caught: the end of that closes it
      ready: (_, y, on) => held.current && atTop(on, y, el) && 'down',
      take: (x, y) => { el.getAnimations().forEach(a => a.cancel()); [x0, y0, dy] = [x, y, 0]; },
      drag: (x, y) => {
        dy = y - y0;
        el.style.transform = `translate(${x - x0}px, ${dy}px) scale(${1 - 0.3 * Math.max(0, Math.min(1, dy / innerHeight))})`;
      },
      letGo: vy => {
        if (farEnough(dy, vy, innerHeight)) { putBack.current(); return; }
        el.animate([{ transform: el.style.transform }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' });
        el.style.transform = '';
      },
    });
  }, []);

  const turn = () => {
    const to = (at + 1) % projects.length;
    if (still()) { onNext(to); return; }
    dialog.current!.animate([{ transform: 'none' }, { transform: 'translateX(-110cqw) rotate(-12deg)' }], { duration: 230, easing: 'cubic-bezier(.5,0,1,.6)' })
      .onfinish = () => onNext(to);
  };

  return (
    <dialog
      ref={dialog} className={t.held} aria-labelledby={title}
      onCancel={e => { e.preventDefault(); onPutBack(); }}
      onClick={e => { if (e.target === e.currentTarget) onPutBack(); }}
    >
      <button type="button" className={`${t.button} ${t.putBack}`} onClick={onPutBack} aria-label="Put the card back"><Icon name="close" s={22} w={2.4} /></button>
      <ScrollThumbs host={dialog} ends={24} />
      <div ref={scroller} className={t.heldScroll}>
        <div className={`${t.pictures} ${tall ? t.phones : ''}`} style={tint(p)}>
          {shown.map(x => <Image key={x.src} src={x.src} width={x.w} height={x.h} alt={`${p.title}: ${shotLabel(x)}`} sizes={tall ? '240px' : '(max-width: 760px) 66vw, 720px'} />)}
        </div>
        <div className={t.about}>
          <div className={t.aboutHead}>
            <div><h2 id={title}>{p.title}</h2><p>{p.tagline}</p></div>
            <div className={t.row}>
              <a className={t.button} href={p.link} target="_blank" rel="noopener noreferrer"><Icon name="code" s={20} />Code</a>
              {projects.length > 1 && <button ref={next} type="button" className={`${t.button} ${t.yellow}`} onClick={turn}>Next card<Icon name="next" s={20} w={2.2} /></button>}
            </div>
          </div>
          <div className={t.columns}>
            <div><p>{detail?.description ?? p.description}</p><p className={t.tech}>{techLine(p.techStack)}</p></div>
            {detail && <Questions key={p.title} items={detail.decisions} />}
          </div>
        </div>
      </div>
    </dialog>
  );
}

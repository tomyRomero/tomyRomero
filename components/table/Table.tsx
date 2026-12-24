'use client';
import Image from 'next/image';
import { Gabarito } from 'next/font/google';
import { useRouter } from 'next/navigation';
import { flushSync } from 'react-dom';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { ME, certifications, contactHello, job, projectDetails, projects, resumeFile, skills } from '@/constants';
import { still } from '@/components/effects';
import { career } from '@/components/home/career';
import { CopyAddress } from '@/components/home/HomeTools';
import Icon from '@/components/home/icons';
import { useLeave } from '@/components/nav';
import Cards from './Cards';
import Keys, { pressKey } from './Keys';
import { Laptop, RIG } from './laptop';
import Questions from './Questions';
import { Springs, pictureSize } from './springs';
import { CM, MARGIN, SIZES, WIDE, WIDE_LAYOUT, narrowLayout, type ThingName } from './things';
import t from './table.module.css';

const gabarito = Gabarito({ subsets: ['latin'], preload: false, variable: '--font-desk' });

export type DeskHandle = {
  shut: () => void;    // coming back from the Mac: the laptop closes
  halt: (home: boolean) => void;   // leaving: a laptop part way stops, and going home gives the Mac back
  reset: () => void;   // back on the page: everything returns to its place
};
type Props = {
  active: boolean;
  // Filling the browser window: the laptop on it opens Stage's real Mac, which
  // it borrows to draw in its screen
  stage?: { handle: MutableRefObject<DeskHandle | null>; lend: () => HTMLElement; takeBack: () => void };
  // An app on the Mac or the phone: the laptop or phone on it puts the app away
  onMac?: { isFront: () => boolean; putAway: () => void };
};

// What is open, kept in the history entry so Back puts it away
type Open = { thing?: ThingName; card?: number };

const isNarrow = (width: number, height: number) => width <= 760 || width / height <= 1.1 || height <= 480;
const away = { target: '_blank', rel: 'noopener noreferrer' } as const;

const LABELS: Record<ThingName, string> = {
  badge: 'My job', keyboard: 'Skills', lid: 'My Mac', myphone: 'My apps', resume: 'Resume',
  box: `${projects.length} projects`, ball: 'How I think', envelope: 'Contact',
};

// One question from each project, a real question where it has one
const NUMBERS = ['One thing', 'Two things', 'Three things', 'Four things'];
const asked = projectOrder().slice(0, NUMBERS.length);
function projectOrder() {
  return projects.flatMap(p => {
    const all = projectDetails.find(d => d.title === p.title)?.decisions ?? [];
    const one = all.find(d => d.title.endsWith('?')) ?? all[0];
    return one ? [{ ...one, from: p.title }] : [];
  });
}

// Everything on the desk is measured against this frame, whatever holds it
export default function Table(props: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState<boolean | null>(null);
  useLayoutEffect(() => {
    const el = frame.current!;
    // It has no size while the desk is hidden; it opens as large as the window
    const look = () => setNarrow(isNarrow(el.clientWidth || innerWidth, el.clientHeight || innerHeight));
    look();
    const watch = new ResizeObserver(look);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <div ref={frame} className={t.frame}>{narrow !== null && <Desk key={String(narrow)} narrow={narrow} {...props} />}</div>;
}

function Desk({ narrow, active, stage, onMac }: Props & { narrow: boolean }) {
  const router = useRouter();
  const leave = useLeave();
  const root = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const springs = useRef<Springs>(null!);
  const laptop = useRef<Laptop>(null!);
  const now = useRef<Open>({});
  const scrolled = useRef(0);
  const [open, setOpen] = useState<Open>({});
  const [messy, setMessy] = useState(false);
  const [macOpen, setMacOpen] = useState(false);
  const macRef = useRef(false);

  const mac: ThingName = narrow ? 'myphone' : 'lid';
  const names: ThingName[] = narrow
    ? ['badge', 'box', 'myphone', 'ball', 'keyboard', 'resume', 'envelope']
    : ['badge', 'keyboard', 'lid', 'resume', 'box', 'ball', 'envelope'];

  const measure = () => {
    if (!narrow) { springs.current.arrange(WIDE_LAYOUT, WIDE); return; }
    const { clientWidth: W, clientHeight: H } = root.current!;
    const width = H <= 480 && W > H ? 860 : W > 760 ? 520 : 390;
    const f = desk.current!.clientWidth / width, beside = W > 760, name = heading.current!;
    name.toggleAttribute('data-beside', beside);
    name.style.top = `${beside ? Math.max(24, 205 * f - name.offsetHeight / 2) : 400 * f}px`;
    const { places, height } = narrowLayout(width, beside ? 390 : 400 + name.offsetHeight / f, beside);
    desk.current!.style.height = `${height * f}px`;
    springs.current.arrange(places, { width, height });
  };

  // Brings a thing up close, or its box of cards to the edge of the desk
  const hold = (name: ThingName) => {
    const s = springs.current, b = s.get(name), W = s.width, H = s.view, k = b.scale.to;
    scrolled.current = root.current!.scrollTop;
    root.current!.scrollTop = 0;
    if (name === 'box') {
      b.stiff = 90; b.damp = 17;
      s.pose(b, narrow ? { x: W / 2, y: H + 230 * k, scale: k } : { x: W / 2, y: H * 1.07, scale: k * 1.25 });
    } else {
      const across = name === 'keyboard';
      const tall = H * (narrow ? 0.27 : across ? 0.4 : 0.74), wide = W * (narrow ? 0.8 : across ? 0.66 : 0.38);
      const room = { badge: narrow ? 1.37 : 1.18, ball: narrow ? 0.9 : 1, envelope: narrow ? 1 : 0.92 }[name as string] ?? 1;
      const at = narrow
        ? { badge: [0.5 * W, 0.219 * H], ball: [0.45 * W, 0.225 * H], keyboard: [0.5 * W, 0.1 * H + 0.155 * W] }[name as string] ?? [0.5 * W, 0.236 * H]
        : { badge: [0.235 * W, 0.41 * H], keyboard: [0.5 * W, 0.27 * H] }[name as string] ?? [0.235 * W, 0.5 * H];
      b.stiff = 120; b.damp = 18;
      s.pose(b, { x: at[0], y: at[1], scale: Math.min(tall / (b.h * CM), wide / (b.w * CM)) * room, turn: narrow || across ? 0 : -4, lift: 1 });
    }
    s.raise(b);
    s.sendAway(name, 0, narrow ? 1.25 : 0.9);
  };

  const show = (next: Open, quiet = false) => {
    const was = now.current;
    if (next.thing === was.thing && next.card === was.card) return;
    now.current = next;
    // Drawn at once, so what it shows can take the focus
    if (quiet) setOpen(next); else flushSync(() => setOpen(next));
    if (next.thing === was.thing) return;
    if (next.thing) {
      hold(next.thing);
      if (!quiet) back.current!.focus({ preventScroll: true });
    } else {
      springs.current.bringBack();
      root.current!.scrollTop = scrolled.current;
      if (!quiet) springs.current.get(was.thing!).el.focus({ preventScroll: true });
    }
  };
  // On the Mac, Back belongs to the Mac and not to one of its windows
  const go = (next: Open) => { if (!onMac) history.pushState({ ...history.state, desk: next }, ''); show(next); };
  const goBack = () => {
    if (!onMac && history.state?.desk) history.back();
    else show(now.current.card === undefined ? {} : { thing: 'box' });
  };

  const openMac = async () => {
    if (!stage) { onMac?.putAway(); return; }
    if (macRef.current) return;
    if (still()) { router.push('/mac', { scroll: false }); return; }
    macRef.current = true;
    setMacOpen(true);
    const s = springs.current, b = s.get(mac), top = root.current!.scrollTop;
    b.el.style.visibility = b.shadow.style.visibility = 'hidden';
    laptop.current.aim({ x: b.x.at, y: b.y.at - top, scale: b.scale.at, turn: b.turn.at });
    s.pose(b, { x: b.x.at, y: b.y.at, scale: b.scale.at, turn: b.turn.at });
    s.sendAway(mac, top, narrow ? 1.25 : 0.9);
    // Back may have left the desk while it opened
    if (await laptop.current.play(true, stage.lend()) && location.pathname === '/desk') router.push('/mac', { scroll: false });
  };
  const macClosed = () => {
    const b = springs.current.get(mac);
    macRef.current = false;
    b.el.style.visibility = b.shadow.style.visibility = '';
    setMacOpen(false);
    springs.current.bringBack();
    return b;
  };

  useImperativeHandle(stage?.handle, () => ({
    shut: async () => {
      const { lend, takeBack } = stage!;
      if (!macRef.current) { takeBack(); return; }
      const screen = lend(), s = springs.current;
      const [x, y, scale] = s.home(mac);
      laptop.current.aim({ x, y: y - root.current!.scrollTop, scale, turn: 0 });
      if (!(await laptop.current.play(false, screen))) return;
      takeBack();
      const thing = macClosed();
      s.jump(mac);
      thing.el.focus({ preventScroll: true });
    },
    halt: home => {
      laptop.current.stop();
      if (home && macRef.current) { macClosed(); stage!.takeBack(); }
    },
    reset: () => {
      if (macRef.current) macClosed();
      show({}, true);
    },
  }));

  useLayoutEffect(() => {
    const find = (kind: string, name: ThingName) => desk.current!.querySelector<HTMLElement>(`[data-${kind}="${name}"]`)!;
    const s = new Springs(desk.current!, names.map(name => {
      const el = find('thing', name);
      return { name, el, shadow: find('shadow', name), label: find('label', name), grip: el.querySelector<HTMLElement>('[data-grip]')! };
    }), { narrow, clear: [0.03, 0.31, 0.45, 0.56], onMessy: setMessy });
    springs.current = s;
    now.current = {};
    if (rig.current) laptop.current = new Laptop(rig.current, narrow);
    return () => {
      s.dispose();
      laptop.current?.stop();
      if (macRef.current) stage!.takeBack();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!active) return;
    measure();
    const saved: Open | undefined = onMac ? undefined : history.state?.desk;
    if (macRef.current) { /* shut() takes it from here */ }
    else if (saved?.thing && names.includes(saved.thing)) { springs.current.jump(); show(saved, true); springs.current.jump(); }
    else springs.current.arrive();

    const el = root.current!;
    let size = `${el.clientWidth} ${el.clientHeight}`;
    const onResize = () => {
      const was = size;
      size = `${el.clientWidth} ${el.clientHeight}`;
      if (size === was || !el.clientWidth) return;
      const { thing, card } = now.current;
      if (thing) show({}, true);
      measure();
      if (thing) show({ thing, card }, true);
    };
    const onPop = () => { if (stage && location.pathname === '/desk') show(history.state?.desk ?? {}); };
    let on = true;
    document.fonts.ready.then(() => { if (on && !now.current.thing) measure(); });
    const watch = new ResizeObserver(onResize);
    watch.observe(el);
    addEventListener('popstate', onPop);
    return () => { on = false; watch.disconnect(); removeEventListener('popstate', onPop); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const at = e.target as Node;
      if (onMac && !(onMac.isFront() && (at === document.body || root.current!.contains(at)))) return;
      // A card held up on the full desk is a modal dialog, which hears Escape itself
      if (macRef.current || (stage && now.current.card !== undefined)) return;
      if (e.key === 'Escape') { if (e.repeat) return; if (now.current.thing) goBack(); else if (stage) leave(); return; }
      if (now.current.thing === 'keyboard') pressKey(desk.current!, e);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const tap = (name: ThingName) => { if (name === mac) openMac(); else go({ thing: name }); };
  const panel = (name: ThingName, children: ReactNode, className = '') => (
    <section
      ref={el => { if (el) el.inert = open.thing !== name; }} aria-label={LABELS[name]}
      className={`${t.panel} ${open.thing === name ? t.on : ''} ${className}`}
    >
      {children}
    </section>
  );

  return (
    <div
      ref={root} className={`${t.root} ${gabarito.variable}`} data-narrow={narrow || undefined}
      data-messy={messy || undefined} data-held={open.thing || macOpen || undefined} data-window={!!onMac || undefined}
    >
      <div ref={desk} className={t.desk}>
        {names.map(name => (
          <div key={name} data-shadow={name} className={t.shadow} style={box(name)}><Picture name={name} shadow /></div>
        ))}
        <div ref={el => { (heading as MutableRefObject<HTMLDivElement | null>).current = el; if (el) el.inert = !!open.thing || macOpen; }} className={t.heading}>
          <h1>{ME.name}</h1>
          <p>{ME.line}</p>
          <div className={t.row}>
            {stage && <button type="button" className={t.button} onClick={leave} aria-label="Back to the page"><Icon name="back" w={2.2} />Back</button>}
            <button type="button" className={t.button} onClick={() => go({ thing: 'envelope' })}><Icon name="mail" />Email</button>
            {stage && <button type="button" className={t.button} onClick={openMac}><Icon name="mac" w={2} />{LABELS[mac]}</button>}
            <button type="button" className={t.button} onClick={() => (messy ? springs.current.tidy() : springs.current.mess())}>{messy ? 'Tidy up' : 'Mess it up'}</button>
          </div>
        </div>
        {names.map(name => {
          const props = { 'data-thing': name, className: t.thing, style: box(name), 'aria-label': LABELS[name] };
          const inside = <><Picture name={name} /><b data-grip="" style={gripOf(name)} />{name === 'keyboard' && <Keys />}</>;
          return name === 'resume'
            ? <a key={name} {...props} href={resumeFile.href} {...away} draggable={false}>{inside}</a>
            : <button key={name} type="button" {...props} onClick={() => tap(name)}>{inside}</button>;
        })}
        {names.map(name => <div key={name} data-label={name} className={t.label} aria-hidden="true">{LABELS[name]}</div>)}
      </div>

      <Cards
        open={open.thing === 'box'} card={open.card} modal={!onMac} onPutBack={goBack}
        from={dealing => {
          const b = springs.current.get('box');
          return dealing ? { x: b.x.at, y: b.y.at } : { x: springs.current.width / 2, y: springs.current.view + 140 };
        }}
        onPick={card => go({ thing: 'box', card })}
        onNext={card => {
          if (now.current.card === undefined) return;   // put back while it was turning
          const next: Open = { thing: 'box', card };
          if (!onMac) history.replaceState({ ...history.state, desk: next }, '');
          show(next);
        }}
      />

      {panel('badge', <>
        <h2>{career[0].title}</h2>
        <p className={t.lead}>{career[0].place}, since {career[0].dates.split(' to ')[0]}. {job.about}</p>
        <dl className={t.words}>{job.words.map(([word, text]) => <div key={word}><dt>{word}</dt><dd>{text}</dd></div>)}</dl>
        <ul className={t.before}>{career.slice(1).map(r => <li key={r.place}><b>{r.title}</b><span>{r.place}</span><span>{r.dates}</span></li>)}</ul>
        <h3>Certificates</h3>
        <div className={t.certificates}>
          {certifications.map(c => <a key={c.name} href={c.url} {...away}><span>{c.name}</span><small>{c.issuer}, {c.issued}</small></a>)}
        </div>
      </>)}
      {panel('keyboard', <>
        <h2>Skills</h2>
        <p className={`${t.lead} ${t.type}`}>Go on, type something.</p>
        <div className={t.skills}>
          {Object.entries(skills).map(([area, list]) => <div key={area}><h3>{area}</h3><ul>{list.map(x => <li key={x}>{x}</li>)}</ul></div>)}
        </div>
      </>, t.below)}
      {panel('ball', <>
        <h2>How I think</h2>
        <p className={t.lead}>{NUMBERS[asked.length - 1]} I had to work out before I could build.</p>
        <Questions items={asked} onOpen={() => springs.current.nudge('ball')} />
      </>)}
      {panel('envelope', <>
        <h2>Write to me</h2>
        <p className={t.lead}>{contactHello}</p>
        <p className={t.address}>{ME.email}</p>
        <div className={t.row}>
          <a className={`${t.button} ${t.orange}`} href={`mailto:${ME.email}`}><Icon name="mail" />Email</a>
          <CopyAddress className={t.button} />
          <a className={t.button} href={ME.linkedin} {...away}>LinkedIn</a>
          <a className={t.button} href={ME.github} {...away}>GitHub</a>
        </div>
      </>)}

      <button
        ref={el => { (back as MutableRefObject<HTMLButtonElement | null>).current = el; if (el) el.inert = !open.thing; }}
        type="button" className={`${t.button} ${t.back}`} onClick={goBack} aria-label="Back to my desk"
      >
        <Icon name="back" w={2.2} />{narrow ? 'Back' : 'Back to my desk'}
      </button>

      {stage && (
        <div ref={rig} className={t.laptop} aria-hidden="true">
          <LaptopRig phone={narrow} />
        </div>
      )}
    </div>
  );
}

const box = (name: ThingName) => {
  const { width, height } = pictureSize(name);
  return { width, height, margin: `${-height / 2}px 0 0 ${-width / 2}px` };
};

// The part of a picture that can be picked up, in from its margins
const TRIM: Partial<Record<ThingName, number>> = { badge: 1 };
const gripOf = (name: ThingName) => {
  const side = (MARGIN + (TRIM[name] ?? 0.5)) * CM;
  // The badge hangs from a strap, which can't be held
  return { left: side, right: side, bottom: side, top: name === 'badge' ? (MARGIN + 7.6) * CM : side };
};

// Drawn at one size and scaled by the springs, so the files are used as they are
function Picture({ name, shadow = false }: { name: ThingName | 'deck'; shadow?: boolean }) {
  const { width, height } = pictureSize(name === 'deck' ? 'lid' : name);
  return <Image src={`/desk/${name}${shadow ? '-shadow' : ''}.webp`} alt="" width={width} height={height} unoptimized loading="eager" draggable={false} />;
}

function LaptopRig({ phone }: { phone: boolean }) {
  const { width, height } = phone ? RIG.phone : RIG.laptop;
  const [w, h] = SIZES[phone ? 'myphone' : 'lid'].map(cm => (cm + 2 * MARGIN) * CM);
  const over = { left: (width - w) / 2, top: (height - h) / 2 };
  return (
    <div data-part="rig" className={t.rig} style={{ width, height, margin: `${-height / 2}px 0 0 ${-width / 2}px` }}>
      {phone ? (
        <>
          <div style={over}><Picture name="myphone" /></div>
          <i data-part="screen" className={t.phoneScreen} />
        </>
      ) : (
        <>
          <div style={over}><Picture name="deck" /></div>
          <div data-part="hinge" className={t.hinge} />
          <div className={t.edge} />
          <div data-part="lid" className={t.lid}>
            <div className={t.outside} style={over}><Picture name="lid" /></div>
            <div className={t.inside}><i data-part="screen" className={t.screen} /></div>
          </div>
        </>
      )}
    </div>
  );
}

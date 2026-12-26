'use client';
import { Gabarito } from 'next/font/google';
import { useRouter } from 'next/navigation';
import { flushSync } from 'react-dom';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, useSyncExternalStore, type MutableRefObject, type ReactNode } from 'react';
import { ME, certifications, contactHello, job, projects, resumeFile, skills } from '@/constants';
import { focusOn, still } from '@/components/effects';
import { career } from '@/components/home/career';
import { deviceName, watchMedia } from '@/components/home/Device';
import { CopyAddress, ThemeToggle } from '@/components/home/HomeTools';
import Icon from '@/components/home/icons';
import { useLeave } from '@/components/nav';
import { useDark } from '@/components/theme';
import { visit } from '@/components/visit';
import type { Way } from '@/components/pull';
import Cards from './Cards';
import { Hoop, loadHoop } from './hoop';
import Keys, { pressKey } from './Keys';
import { IPhone } from './iphone';
import { Laptop, RIG } from './laptop';
import { settle, watchPullBack } from './pullBack';
import { Springs, pictureSize } from './springs';
import { CM, LAYOUTS, MARGIN, ON_PHONE, shapeOf, upClose, type Shape, type ThingName } from './things';
import t from './table.module.css';

const gabarito = Gabarito({ subsets: ['latin'], preload: false, variable: '--font-desk' });

export type DeskHandle = {
  shut: () => void;    // coming back from the Mac: the laptop closes, or the iPhone is put down
  halt: (home: boolean) => void;   // leaving: what is part way stops, and going home gives the Mac back
  reset: () => void;   // back on the page: everything returns to its place
  // A finger on the iPhone's home screen. take: whether it was picked up here.
  // letGo: whether it is on its way down.
  take: (x: number, y: number, way: Way) => boolean;
  drag: (x: number, y: number, dt: number) => void;
  letGo: (speed: number) => boolean;
};
type Props = {
  active: boolean;
  // Filling the browser window: the laptop on it opens Stage's real Mac, which
  // it borrows to draw in its screen
  stage?: { handle: MutableRefObject<DeskHandle | null>; lend: (to: 'laptop' | 'iphone') => HTMLElement; takeBack: () => void };
  // An app on the Mac or the phone: the laptop or phone on it puts the app away.
  // The phone's has no window around it, so it shows a way home, and says when it does.
  onMac?: { isFront: () => boolean; putAway: () => void; ready?: () => void };
  // How it is opened from the iPhone's shortcuts and notifications
  start?: 'ball';
};

// What is open, kept in the history entry so Back puts it away
type Open = { thing?: ThingName; card?: number };

const away = { target: '_blank', rel: 'noopener noreferrer' } as const;

const LABELS: Record<ThingName, string> = {
  badge: 'My job', keyboard: 'Skills', lid: 'My Mac', iphone: 'My iPhone', ipad: 'My iPad', resume: 'Resume',
  box: `${projects.length} projects`, ball: 'Shoot hoops', envelope: 'Contact',
};

// Everything on the desk is measured against this frame, whatever holds it
export default function Table(props: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState<Look | null>(null);
  const turned = useRef<Open>(props.start === 'ball' ? { thing: 'ball' } : {});
  useLayoutEffect(() => {
    const el = frame.current!;
    // It has no size while the desk is hidden; it opens as large as the window
    const measure = () => {
      const shape = shapeOf(el.clientWidth || innerWidth, el.clientHeight || innerHeight), touch = matchMedia('(pointer: coarse)').matches;
      // On a phone or a tablet the laptop's place is the iPhone's or the iPad's
      const mac = !touch && shape === 'wide' ? 'lid' : deviceName() === 'My iPad' && LAYOUTS[shape].places.ipad ? 'ipad' : 'iphone';
      setLook(was => (was?.shape === shape && was.touch === touch && was.mac === mac ? was : { shape, touch, mac }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <div ref={frame} className={t.frame}>{look && <Desk key={`${look.shape} ${look.touch} ${look.mac}`} {...look} turned={turned} active={props.active} stage={props.stage} onMac={props.onMac} />}</div>;
}

let taught = false;   // the hint about dragging down shows once

type Look = { shape: Shape; touch: boolean; mac: 'lid' | 'iphone' | 'ipad' };

// turned: what the last desk held, when the phone is turned and this one takes its place
function Desk({ shape, touch, mac, turned, active, stage, onMac }: Omit<Props, 'start'> & Look & { turned: MutableRefObject<Open> }) {
  const router = useRouter();
  const leave = useLeave();
  const root = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const springs = useRef<Springs>(null!);
  const device = useRef<Laptop | IPhone>(null!);
  const court = useRef<HTMLElement>(null);
  const hoop = useRef<Hoop>(null!);
  const now = useRef<Open>({});
  const [open, setOpen] = useState<Open>({});
  const [messy, setMessy] = useState(false);
  const [macOpen, setMacOpen] = useState(false);
  const macRef = useRef(false);
  const [teach, setTeach] = useState(false);

  // Pulled down by a finger, the ball goes back to the desk. A mouse can flick it too.
  const flicks = matchMedia('(any-pointer: coarse)').matches;
  const wide = shape === 'wide', phone = mac !== 'lid';
  const names: ThingName[] = wide
    ? ['badge', 'keyboard', mac, 'resume', 'box', 'ball', 'envelope']
    : ['badge', 'box', 'ball', 'keyboard', mac, 'resume', 'envelope'];

  // Where a thing is looked at. The box goes to the edge of the desk, for its cards.
  const close = (name: ThingName) => {
    const s = springs.current, { width, height } = s, k = s.home(name)[2];
    if (name === 'ball') return hoop.current.spot(width, height);
    if (name !== 'box') return upClose(name, shape, width, height);
    return { x: width / 2, y: wide ? height * 1.07 : height + 230 * k, scale: wide ? k * 1.25 : k, turn: 0 };
  };
  // The desk's ball goes on from where the game's is
  const takeBall = (from: ReturnType<Hoop['lend']>) => {
    const { x, y, scale, turn } = springs.current.get('ball');
    if (from) [x.at, y.at, scale.at, turn.at] = [from.x, from.y, from.scale, 0];
  };
  const hold = (name: ThingName) => {
    if (name === 'ball') hoop.current.keep();
    const s = springs.current, b = s.get(name), box = name === 'box';
    b.stiff = box ? 90 : 120;
    b.damp = box ? 17 : 18;
    s.pose(b, { ...close(name), lift: box || name === 'ball' ? 0 : 1 });
    s.raise(b);
    s.sendAway(name);
  };

  const focusHeld = () => focusOn(now.current.thing === 'ball' ? court.current!.querySelector('canvas') : back.current);

  const show = (next: Open, quiet = false) => {
    const was = now.current;
    if (next.thing === was.thing && next.card === was.card) return;
    now.current = next;
    if (next.thing !== was.thing && next.thing) settle(root.current!);
    // Drawn at once, so what it shows can take the focus
    if (quiet) setOpen(next); else flushSync(() => setOpen(next));
    if (next.thing === was.thing) return;
    if (next.thing) {
      const game = next.thing === 'ball';
      if (game) hoop.current.enter(quiet);
      hold(next.thing);
      if (quiet) return;
      focusHeld();
      if (touch && !game && !taught && !still()) { taught = true; setTeach(true); }
    } else {
      setTeach(false);
      if (was.thing === 'ball') takeBall(hoop.current.leave());
      springs.current.bringBack();
      if (!quiet) focusOn(springs.current.get(was.thing!).el);
    }
  };
  // On the Mac, Back belongs to the Mac and not to one of its windows
  const go = (next: Open) => { if (macRef.current) return; if (!onMac) history.pushState({ ...history.state, desk: next }, ''); show(next); };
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
    visit.messy = springs.current.leftMessy;
    const s = springs.current, b = s.get(mac), from = { x: b.x.at, y: b.y.at, scale: b.scale.at, turn: b.turn.at };
    b.el.style.visibility = b.shadow.style.visibility = 'hidden';
    device.current.aim(from);
    s.pose(b, from);
    s.sendAway(mac);
    // Back may have left the desk while it opened
    if (!(await device.current.play(true, lend())) || location.pathname !== '/desk') return;
    device.current.stop();
    router.push('/mac', { scroll: false });
  };
  const lend = () => stage!.lend(phone ? 'iphone' : 'laptop');
  const aimHome = () => {
    const [x, y, scale] = springs.current.home(mac);
    device.current.aim({ x, y, scale, turn: 0 });
  };
  const macClosed = () => {
    const b = springs.current.get(mac);
    macRef.current = false;
    visit.messy = false;   // it tidies itself
    b.el.style.visibility = b.shadow.style.visibility = b.label.style.visibility = '';
    setMacOpen(false);
    if (springs.current.held) springs.current.bringBack();
    return b;
  };

  // The rest of the desk comes back around the iPhone as it is put down
  const putDown = () => {
    if (!phone || !springs.current.held) return;
    springs.current.get(mac).label.style.visibility = 'hidden';
    springs.current.bringBack();
    setMacOpen(false);
  };
  useImperativeHandle(stage?.handle, () => ({
    shut: async () => {
      const { takeBack } = stage!;
      if (!macRef.current) { takeBack(); return; }
      const screen = lend();
      aimHome();
      putDown();
      if (!(await device.current.play(false, screen))) return;
      device.current.stop();
      takeBack();
      const thing = macClosed();
      springs.current.jump(mac);
      focusOn(thing.el);
    },
    halt: home => {
      device.current.stop();
      if (home && macRef.current) { macClosed(); stage!.takeBack(); }
    },
    reset: () => {
      if (macRef.current) macClosed();
      show({}, true);
    },
    take: (x, y, way) => {
      const iphone = device.current;
      if (!macRef.current || !(iphone instanceof IPhone)) return false;
      aimHome();
      iphone.take(x, y, way, lend());
      return true;
    },
    drag: (x, y, dt) => (device.current as IPhone).drag(x, y, dt),
    letGo: speed => {
      const iphone = device.current as IPhone, down = iphone.letGo(speed);
      if (down) { putDown(); iphone.play(false); }   // shut() sees to the rest
      else iphone.play(true).then(there => { if (there) { iphone.stop(); stage!.takeBack(); } });
      return down;
    },
  }));

  const goBackRef = useRef(goBack);
  goBackRef.current = goBack;

  useLayoutEffect(() => {
    const find = (kind: string, name: ThingName) => desk.current!.querySelector<HTMLElement>(`[data-${kind}="${name}"]`)!;
    const s = new Springs(desk.current!, names.map(name => {
      const el = find('thing', name);
      return { name, el, shadow: find('shadow', name), label: find('label', name), grip: el.querySelector<HTMLElement>('[data-grip]')! };
    }), LAYOUTS[shape], setMessy);
    springs.current = s;
    now.current = {};
    if (rig.current) device.current = phone ? new IPhone(rig.current, mac) : new Laptop(rig.current);
    const [game, told, how] = ['canvas', '[role=status]', '[data-how]'].map(part => court.current!.querySelector<HTMLElement>(part)!);
    hoop.current = new Hoop(game as HTMLCanvasElement, {
      show: whose => { if (whose) root.current!.dataset.game = whose; else delete root.current!.dataset.game; },
      hint: on => { how.toggleAttribute('data-on', on); },
      say: text => { told.textContent = text; },
      failed: () => goBackRef.current(),
      desk: () => { const { x, y, scale } = s.get('ball'); return { x: x.at, y: y.at, scale: scale.at }; },
      gone: () => Number(root.current!.style.getPropertyValue('--p')),
    });
    const unwatch = watchPullBack(root.current!, s, {
      held: () => (now.current.card === undefined && !macRef.current ? now.current.thing : undefined),
      close, take: name => { if (name === 'ball') takeBall(hoop.current.lend()); }, keep: hold, putBack: () => goBackRef.current(),
    });
    return () => {
      turned.current = now.current;
      if (onMac) visit.messy = s.leftMessy;
      unwatch();
      s.dispose();
      hoop.current.dispose();
      device.current?.stop();
      if (macRef.current) stage!.takeBack();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!active) return;
    springs.current.arrange();
    const saved: Open | undefined = onMac ? turned.current : history.state?.desk;
    turned.current = {};
    if (macRef.current) { /* shut() takes it from here */ }
    else if (saved?.thing && names.includes(saved.thing)) {
      springs.current.jump(); show(saved, true); springs.current.jump();
      if (onMac && document.activeElement === document.body) focusHeld();
    }
    else springs.current.arrive(!!onMac && visit.messy);

    const el = root.current!;
    let size = `${el.clientWidth} ${el.clientHeight}`;
    const onResize = () => {
      const was = size;
      size = `${el.clientWidth} ${el.clientHeight}`;
      if (size === was || !el.clientWidth) return;
      const { thing, card } = now.current;
      if (thing) show({}, true);
      springs.current.arrange();
      if (thing) show({ thing, card }, true);
    };
    const onPop = () => { if (stage && location.pathname === '/desk') show(history.state?.desk ?? {}); };
    let on = true;
    document.fonts.ready.then(() => { if (on && !now.current.thing) springs.current.arrange(); });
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
      // Enter and Space still press the button in focus
      const pressing = (e.key === 'Enter' || e.key === ' ') && (e.target as Element).closest?.('a, button');
      if (now.current.thing === 'ball' && !pressing && hoop.current.key(e)) e.preventDefault();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  // The hoop's pictures come once the desk's own are in, so that it opens at once
  useEffect(() => {
    if (!active) return;
    let on = true;
    Promise.allSettled([...root.current!.querySelectorAll<HTMLImageElement>('[data-thing] img')].map(img => img.decode())).then(() => { if (on) loadHoop().catch(() => {}); });
    return () => { on = false; };
  }, [active]);

  const home = !!onMac?.ready;
  useLayoutEffect(() => { onMac?.ready?.(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!teach) return;
    const timer = setTimeout(() => setTeach(false), 3200);
    return () => clearTimeout(timer);
  }, [teach]);

  const putBy = (el: HTMLElement | null) => { if (el) el.inert = !!open.thing || macOpen; };
  // The Mac has one in its menu bar. A phone's row of buttons is full, so there it has a corner.
  const light = (!onMac || home) && <ThemeToggle className={`${t.button} ${t.light}`} />;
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
      ref={root} className={`${t.root} ${gabarito.variable} ${teach ? t.teach : ''}`} data-shape={shape} data-own-pull={open.thing && ''}
      data-messy={messy || undefined} data-held={open.thing || macOpen || undefined} data-window={onMac && (home ? 'app' : 'mac')}
    >
      <div ref={desk} className={t.desk}>
        {names.map(name => (
          <div key={name} data-shadow={name} className={t.shadow} style={box(name)}><Picture name={name} shadow /></div>
        ))}
        <div ref={putBy} className={t.heading}>
          <h1>{ME.name}</h1>
          <p>{ME.line}</p>
          <div className={t.row}>
            {stage && <button type="button" className={t.button} onClick={leave} aria-label="Back to Classic"><Icon name="back" w={2.2} />Classic</button>}
            {home && <button type="button" className={t.button} data-home="" onClick={onMac!.putAway}><Icon name="back" w={2.2} />Home</button>}
            {/* On a phone they stay on one row: the envelope and the phone under them do the same */}
            {shape !== 'tall' && <button type="button" className={t.button} onClick={() => go({ thing: 'envelope' })}><Icon name="mail" />Email</button>}
            {stage && !phone && <button type="button" className={t.button} onClick={openMac}><Icon name="mac" w={2} />{LABELS.lid}</button>}
            <button type="button" className={t.button} onClick={() => (messy ? springs.current.tidy() : springs.current.mess())}>{messy ? 'Tidy up' : 'Mess it up'}</button>
            {wide && light}
          </div>
        </div>
        {!wide && <div ref={putBy} className={t.lamp}>{light}</div>}
        {names.map(name => {
          const props = { 'data-thing': name, className: t.thing, style: box(name), 'aria-label': LABELS[name] };
          const inside = <><Picture name={name} /><b data-grip="" data-own-pull="" style={gripOf(name)} />{name === 'keyboard' && <Keys />}</>;
          return name === 'resume'
            ? <a key={name} {...props} href={resumeFile.href} {...away} draggable={false}>{inside}</a>
            : <button key={name} type="button" {...props} onClick={() => tap(name)} onPointerEnter={name === 'ball' ? () => { loadHoop().catch(() => {}); } : undefined}>{inside}</button>;
        })}
        {names.map(name => <div key={name} data-label={name} className={t.label} aria-hidden="true">{LABELS[name]}</div>)}
      </div>

      <Cards
        open={open.thing === 'box'} card={open.card} modal={!onMac} onPutBack={goBack}
        from={dealing => {
          const b = springs.current.get('box');
          return dealing ? { x: b.x.at, y: b.y.at } : { x: springs.current.width / 2, y: springs.current.height + 140 };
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
        <Words of={job.words} />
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
      <section ref={el => { (court as MutableRefObject<HTMLElement | null>).current = el; if (el) el.inert = open.thing !== 'ball'; }} aria-label={LABELS.ball} className={t.court}>
        <h2 className="sr-only">{LABELS.ball}</h2>
        <canvas tabIndex={0} role="application" aria-roledescription="game" aria-label={`A basketball and a hoop. ${touch ? 'Flick the ball up to shoot.' : 'Left and right arrows aim. Hold Space for strength, and let go to shoot.'}`} />
        <p data-how="" className={`${t.how} ${wide && !touch ? t.corner : ''}`} aria-hidden="true">
          {touch || flicks ? 'Flick the ball at the hoop' : 'Pull the ball back and let go'}
          {!touch && <span>Or aim with <kbd><Icon name="back" w={3} /></kbd><kbd><Icon name="back" w={3} /></kbd> then hold <kbd>Space</kbd> and let go</span>}
        </p>
        <p role="status" className="sr-only" />
      </section>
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
        type="button" className={`${t.button} ${t.back}`} onClick={goBack} aria-label="Back to My Desk"
      >
        <Icon name="back" w={2.2} />My Desk
      </button>
      {touch && <button ref={el => { if (el) el.inert = !open.thing; }} type="button" tabIndex={-1} aria-hidden="true" className={t.grab} data-grab="" onClick={goBack}><i /></button>}
      {touch && <span className={t.hint} aria-hidden="true"><b>Drag down to put it back</b></span>}

      {stage && (
        <div ref={rig} className={phone ? t.iphone : t.laptop} aria-hidden="true">
          {phone ? <><div className={t.under} style={box(mac)}><Picture name={mac} shadow /></div><div style={box(mac)}><Picture name={mac} /></div></> : <LaptopRig />}
        </div>
      )}
    </div>
  );
}

const Words = ({ of }: { of: [string, string][] }) => (
  <dl className={t.words}>{of.map(([word, text]) => <div key={word}><dt>{word}</dt><dd>{text}</dd></div>)}</dl>
);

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

const watchPhone = watchMedia(ON_PHONE);

// Drawn at one size and scaled by the springs, so the files are used as they are.
// Not a <picture>: Safari asks for the large file too when one is made by code.
function Picture({ name, shadow = false }: { name: ThingName | 'deck'; shadow?: boolean }) {
  const { width, height } = pictureSize(name === 'deck' ? 'lid' : name), dark = useDark();
  const phone = useSyncExternalStore(watchPhone, () => window.matchMedia(ON_PHONE).matches, () => false);
  const file = `${name}${shadow ? '-shadow' : dark && (name === 'iphone' || name === 'ipad') ? '-dark' : ''}.webp`, laptop = name === 'lid' || name === 'deck';
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/desk/${phone && !shadow && !laptop ? 'small/' : ''}${file}`} alt="" width={width} height={height} draggable={false} />;
}

function LaptopRig() {
  const { width, height } = RIG, picture = pictureSize('lid');
  const over = { left: (width - picture.width) / 2, top: (height - picture.height) / 2 };
  return (
    <div data-part="rig" className={t.rig} style={{ width, height, margin: `${-height / 2}px 0 0 ${-width / 2}px` }}>
      <div style={over}><Picture name="deck" /></div>
      <div data-part="hinge" className={t.hinge} />
      <div className={t.edge} />
      <div data-part="lid" className={t.lid}>
        <div className={t.outside} style={over}><Picture name="lid" /></div>
        <div className={t.inside}><i data-part="screen" className={t.screen} /></div>
      </div>
    </div>
  );
}

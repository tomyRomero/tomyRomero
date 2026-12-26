'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { T } from '../tokens';
import { Sidebar, SidebarHeading, Toolbar, ToolbarButton, CheckIcon, Download, ArrowUpRight } from '../Native';
import { requestProjectDetail } from './windowBus';

// Fixed 16:10 high-DPI backing surface (matches wallpaper aspect ratio, survives window resizes)
const CW = 1440;
const CH = 900;
const MAX_HIST = 25;
const TILE_W = 180;
const TILE_H = 150;
const COLS = CW / TILE_W;
const MAX_BRUSH = 44;
// The widest spray radius including its dots is below twice the brush size.
const MARGIN = MAX_BRUSH * 2 + 2;
type Frame = (ImageData | undefined)[];

type Tool = 'pen' | 'marker' | 'spray' | 'eraser';
type Pt = { x: number; y: number; p: number };

const COLORS = [
  { hex: '#1d1d1f', name: 'Ink' },
  { hex: '#ffffff', name: 'White' },
  { hex: '#0A84FF', name: 'Blue' },
  { hex: '#5E5CE6', name: 'Indigo' },
  { hex: '#BF5AF2', name: 'Violet' },
  { hex: '#FF375F', name: 'Coral' },
  { hex: '#FF9F0A', name: 'Orange' },
  { hex: '#FFD60A', name: 'Yellow' },
  { hex: '#30D158', name: 'Green' },
];

const TOOLS: { id: Tool; label: string; key: string; icon: React.ReactNode }[] = [
  {
    id: 'pen', label: 'Pen', key: '1',
    icon: <path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L8 19l-4.5 1.2L4.7 15.7 17.5 3.5Z" />,
  },
  {
    id: 'marker', label: 'Marker', key: '2',
    icon: <><path d="m14.5 4.5 5 5-9.5 9.5H5v-5l9.5-9.5Z" /><path d="M3.5 21h17" /></>,
  },
  {
    id: 'spray', label: 'Spray', key: '3',
    icon: <><circle cx="7" cy="7" r="1" fill="currentColor" /><circle cx="11" cy="5.5" r="1" fill="currentColor" /><circle cx="5.5" cy="11" r="1" fill="currentColor" /><rect x="11" y="10" width="8" height="10.5" rx="2" /><path d="M13 10V7.5h4V10" /></>,
  },
  {
    id: 'eraser', label: 'Eraser', key: '4',
    icon: <><path d="m7 20 12-12a2 2 0 0 0 0-2.8l-2.2-2.2a2 2 0 0 0-2.8 0L4 13a2 2 0 0 0 0 2.8L8.2 20H19" /><path d="m11 6 7 7" /></>,
  },
];

const UndoIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);
const RedoIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </svg>
);
const TrashIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16M9.5 7V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5" />
  </svg>
);
const WallIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" />
  </svg>
);

function drawSmoothPath(ctx: CanvasRenderingContext2D, pts: Pt[], color: string, width: number) {
  if (!pts.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

export default function SketchWindow({
  dark,
  onOpen,
  onSetWallpaper,
  hasCustomWallpaper,
}: {
  dark: boolean;
  onOpen: (id: string) => void;
  onSetWallpaper: (dataUrl: string | null) => void;
  hasCustomWallpaper: boolean;
}) {
  const tk = T(dark);
  const mainRef = useRef<HTMLCanvasElement>(null);
  const prevRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState('#0A84FF');
  const [brushSize, setBrushSize] = useState(12);
  const [darkPaper, setDarkPaper] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [histLen, setHistLen] = useState(1);
  const [histAt, setHistAt] = useState(0);
  const [applied, setApplied] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [cursor, setCursor] = useState<{ x: number; y: number; d: number } | null>(null);

  const histRef = useRef<Frame[]>([[]]);
  const atRef = useRef(0);
  const drawingRef = useRef(false);
  const ptsRef = useRef<Pt[]>([]);
  const appliedTimer = useRef(0);

  const paperBg = darkPaper ? '#18181c' : '#fcfbf8';
  // On paper of its own, so the dot grid does not run through the words
  const hint: React.CSSProperties = { padding: '2px 10px', borderRadius: 8, background: paperBg, color: darkPaper ? 'rgba(255,255,255,.66)' : 'rgba(29,29,31,.68)' };

  useEffect(() => () => clearTimeout(appliedTimer.current), []);

  // Immutable tiles outside the stroke bounds are shared across undo steps.
  // An empty frame means transparent paper, including after Clear.
  useEffect(() => {
    mainRef.current?.getContext('2d', { willReadFrequently: true });
  }, []);

  const snapshot = useCallback((isBlank = false) => {
    const ctx = mainRef.current?.getContext('2d');
    if (!ctx) return;
    const next = histRef.current.slice(0, atRef.current + 1);
    const frame: Frame = isBlank ? [] : next[atRef.current].slice();
    if (!isBlank) {
      let left = CW, top = CH, right = 0, bottom = 0;
      for (const p of ptsRef.current) {
        left = Math.min(left, p.x - MARGIN);
        right = Math.max(right, p.x + MARGIN);
        top = Math.min(top, p.y - MARGIN);
        bottom = Math.max(bottom, p.y + MARGIN);
      }
      for (let y = Math.max(0, Math.floor(top / TILE_H)); y * TILE_H < Math.min(CH, bottom); y++) {
        for (let x = Math.max(0, Math.floor(left / TILE_W)); x * TILE_W < Math.min(CW, right); x++) {
          frame[y * COLS + x] = ctx.getImageData(x * TILE_W, y * TILE_H, TILE_W, TILE_H);
        }
      }
    }
    next.push(frame);
    if (next.length > MAX_HIST) next.shift();
    histRef.current = next;
    atRef.current = next.length - 1;
    setHistLen(next.length);
    setHistAt(atRef.current);
    setHasInk(!isBlank);
  }, []);

  const restore = useCallback((target: number) => {
    const c = mainRef.current;
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    const snap = histRef.current[target];
    if (!c || !ctx || !snap) return;
    ctx.clearRect(0, 0, CW, CH);
    snap.forEach((tile, i) => {
      if (tile) ctx.putImageData(tile, i % COLS * TILE_W, Math.floor(i / COLS) * TILE_H);
    });
    atRef.current = target;
    setHistAt(target);
    setHasInk(snap.length > 0);
  }, []);

  const undo = useCallback(() => { if (atRef.current > 0) restore(atRef.current - 1); }, [restore]);
  const redo = useCallback(() => { if (atRef.current < histRef.current.length - 1) restore(atRef.current + 1); }, [restore]);

  const clearCanvas = () => {
    if (!hasInk) return;
    const c = mainRef.current;
    const ctx = c?.getContext('2d', { willReadFrequently: true });
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, CW, CH);
    snapshot(true);
  };

  const effectiveWidth = tool === 'marker' ? brushSize * 2.1 : tool === 'eraser' ? brushSize * 2.2 : tool === 'spray' ? brushSize * 3.2 : brushSize;

  const updateCursor = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = rect.width / CW;
    setCursor({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      d: Math.max(6, Math.round(effectiveWidth * scale)),
    });
  };

  const toCanvasPt = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const rect = e.currentTarget.getBoundingClientRect();
    const p = e.pointerType === 'pen' && e.pressure > 0 ? Math.max(0.35, Math.min(1.5, e.pressure * 1.4)) : 1;
    return {
      x: ((e.clientX - rect.left) / rect.width) * CW,
      y: ((e.clientY - rect.top) / rect.height) * CH,
      p,
    };
  };

  const sprayAt = (ctx: CanvasRenderingContext2D, pt: Pt) => {
    const radius = brushSize * 1.65;
    const count = Math.max(12, Math.round(brushSize * 1.1));
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      const dot = 0.8 + Math.random() * (brushSize * 0.14);
      ctx.globalAlpha = 0.25 + Math.random() * 0.65;
      ctx.beginPath();
      ctx.arc(pt.x + Math.cos(a) * r, pt.y + Math.sin(a) * r, dot, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const eraseSegment = (ctx: CanvasRenderingContext2D, a: Pt, b: Pt) => {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize * 2.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    wrapRef.current?.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    updateCursor(e);
    drawingRef.current = true;
    const pt = toCanvasPt(e);
    ptsRef.current = [pt];

    const mainCtx = mainRef.current?.getContext('2d');
    const prevCtx = prevRef.current?.getContext('2d');
    if (!mainCtx || !prevCtx) return;

    if (tool === 'spray') {
      sprayAt(mainCtx, pt);
    } else if (tool === 'eraser') {
      eraseSegment(mainCtx, pt, pt);
    } else {
      prevCtx.clearRect(0, 0, CW, CH);
      const w = (tool === 'marker' ? brushSize * 2.1 : brushSize) * pt.p;
      drawSmoothPath(prevCtx, ptsRef.current, color, w);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    updateCursor(e);
    if (!drawingRef.current) return;
    const pt = toCanvasPt(e);
    const pts = ptsRef.current;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.5) return;
    pts.push(pt);

    const mainCtx = mainRef.current?.getContext('2d');
    const prevCtx = prevRef.current?.getContext('2d');
    if (!mainCtx || !prevCtx) return;

    if (tool === 'spray') {
      sprayAt(mainCtx, pt);
    } else if (tool === 'eraser') {
      eraseSegment(mainCtx, last ?? pt, pt);
    } else {
      prevCtx.clearRect(0, 0, CW, CH);
      const w = (tool === 'marker' ? brushSize * 2.1 : brushSize) * pt.p;
      drawSmoothPath(prevCtx, pts, color, w);
    }
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const mainCtx = mainRef.current?.getContext('2d');
    const prev = prevRef.current;
    const prevCtx = prev?.getContext('2d');

    if (mainCtx && prev && prevCtx && (tool === 'pen' || tool === 'marker')) {
      mainCtx.save();
      mainCtx.globalAlpha = tool === 'marker' ? 0.34 : 1;
      mainCtx.drawImage(prev, 0, 0);
      mainCtx.restore();
      prevCtx.clearRect(0, 0, CW, CH);
    }
    snapshot();
    ptsRef.current = [];
  };

  const compositeDataUrl = () => {
    const main = mainRef.current;
    if (!main) return null;
    const out = document.createElement('canvas');
    out.width = CW;
    out.height = CH;
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = paperBg;
    ctx.fillRect(0, 0, CW, CH);
    ctx.drawImage(main, 0, 0);
    return out.toDataURL('image/png');
  };

  const savePng = () => {
    const url = compositeDataUrl();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sketch.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const applyWallpaper = () => {
    const url = compositeDataUrl();
    if (!url) return;
    onSetWallpaper(url);
    setApplied(true);
    clearTimeout(appliedTimer.current);
    appliedTimer.current = window.setTimeout(() => setApplied(false), 1800);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
    } else if (e.key === '[') {
      setBrushSize(s => Math.max(2, s - 4));
    } else if (e.key === ']') {
      setBrushSize(s => Math.min(MAX_BRUSH, s + 4));
    } else if (!mod && ['1', '2', '3', '4'].includes(e.key)) {
      const hit = TOOLS.find(t => t.key === e.key);
      if (hit) setTool(hit.id);
    }
  };

  const segWrap: React.CSSProperties = {
    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, padding: 2,
    borderRadius: 8, background: dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.06)',
  };

  const cardSurface: React.CSSProperties = {
    borderRadius: 10, padding: '10px 10px',
    background: dark ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.65)',
    border: `1px solid ${tk.sep}`,
  };

  const chipStyle: React.CSSProperties = {
    height: 28, padding: '0 13px', borderRadius: 14, fontSize: 12.5, fontWeight: 500,
    display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0,
    background: tk.fill, color: tk.label, transition: 'filter .14s, background .14s',
  };

  const previewDot = Math.min(34, Math.max(5, Math.round(brushSize * 0.78)));

  return (
    <div
      ref={wrapRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={{ flex: 1, minWidth: 0, display: 'flex', color: tk.label, outline: 'none' }}
    >
      {/* Native macOS vibrancy inspector sidebar */}
      <Sidebar
        dark={dark}
        width={196}
        label="Sketch tools"
        footer={
          <button
            type="button"
            onClick={() => { requestProjectDetail('ArtifyMe'); onOpen('projects'); }}
            style={{
              width: '100%', padding: '9px 10px', borderRadius: 10, textAlign: 'left',
              background: dark ? 'rgba(175,82,222,.14)' : 'rgba(175,82,222,.09)',
              border: `1px solid ${dark ? 'rgba(191,90,242,.26)' : 'rgba(175,82,222,.18)'}`,
              display: 'flex', flexDirection: 'column', gap: 2, transition: 'filter .14s',
            }}
            onMouseEnter={e => (e.currentTarget.style.filter = 'brightness(1.06)')}
            onMouseLeave={e => (e.currentTarget.style.filter = 'none')}
          >
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, color: dark ? '#d8b4fe' : '#7e22ce' }}>
              ArtifyMe
              <ArrowUpRight s={11} />
            </span>
            <span style={{ fontSize: 11, color: tk.label2, lineHeight: 1.35 }}>
              See the AI sketch-to-painting mobile app
            </span>
          </button>
        }
      >
        <SidebarHeading dark={dark}>Tools</SidebarHeading>
        <div role="group" aria-label="Drawing tools" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
          {TOOLS.map(t => {
            const on = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-label={t.label}
                aria-pressed={on}
                title={`${t.label} (${t.key})`}
                onClick={() => setTool(t.id)}
                style={{
                  padding: '8px 6px', borderRadius: 9,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                  fontSize: 11.5, fontWeight: on ? 600 : 500,
                  background: on ? tk.select : (dark ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.72)'),
                  color: on ? '#fff' : tk.label,
                  border: `1px solid ${on ? 'transparent' : tk.sep}`,
                  boxShadow: on ? '0 3px 10px rgba(10,132,255,.32)' : 'none',
                  transition: 'background .12s, color .12s',
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {t.icon}
                </svg>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <SidebarHeading dark={dark}>Brush Size</SidebarHeading>
        <div style={{ ...cardSurface, display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{
              width: 38, height: 38, borderRadius: 9,
              background: paperBg, border: `1px solid ${tk.sep}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{
                width: previewDot, height: previewDot, borderRadius: '50%',
                background: tool === 'eraser' ? 'transparent' : color,
                opacity: tool === 'marker' ? 0.42 : 1,
                border: tool === 'eraser'
                  ? `1.5px dashed ${darkPaper ? '#fff' : '#1d1d1f'}`
                  : color.toLowerCase() === '#ffffff' && !darkPaper ? '1px solid rgba(0,0,0,.22)' : 'none',
              }} />
            </div>
            <span style={{ fontSize: 12.5, fontWeight: 600, fontFamily: 'var(--font-mono), monospace', color: tk.label2 }}>
              {brushSize}px
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={MAX_BRUSH}
            value={brushSize}
            aria-label="Brush size"
            onChange={e => setBrushSize(Number(e.target.value))}
            style={{ width: '100%', accentColor: tk.select, cursor: 'pointer' }}
          />
        </div>

        <SidebarHeading dark={dark}>Color</SidebarHeading>
        <div role="group" aria-label="Color palette" style={{ ...cardSurface, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 7, justifyItems: 'center', marginBottom: 10 }}>
          {COLORS.map(c => {
            const on = color.toLowerCase() === c.hex.toLowerCase() && tool !== 'eraser';
            return (
              <button
                key={c.hex}
                type="button"
                aria-label={c.name}
                aria-pressed={on}
                title={c.name}
                onClick={() => { setColor(c.hex); if (tool === 'eraser') setTool('pen'); }}
                style={{
                  width: 22, height: 22, borderRadius: '50%', background: c.hex,
                  boxShadow: on
                    ? `0 0 0 2px ${dark ? '#232327' : '#fff'}, 0 0 0 4px ${tk.select}`
                    : `inset 0 0 0 1px ${dark ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.16)'}`,
                  transition: 'transform .12s',
                  transform: on ? 'scale(1.1)' : 'none',
                }}
              />
            );
          })}
          <label
            title="Custom color"
            style={{
              width: 22, height: 22, borderRadius: '50%', overflow: 'hidden', cursor: 'pointer',
              background: 'conic-gradient(#ff375f, #ff9f0a, #ffd60a, #30d158, #0a84ff, #bf5af2, #ff375f)',
              boxShadow: `inset 0 0 0 1px ${dark ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.15)'}`,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <input
              type="color"
              aria-label="Custom color"
              value={color}
              onChange={e => { setColor(e.target.value); if (tool === 'eraser') setTool('pen'); }}
              style={{ opacity: 0, width: 22, height: 22, cursor: 'pointer' }}
            />
          </label>
        </div>

        <SidebarHeading dark={dark}>Paper</SidebarHeading>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={segWrap}>
            {(['Light', 'Dark'] as const).map(mode => {
              const on = mode === 'Dark' ? darkPaper : !darkPaper;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDarkPaper(mode === 'Dark')}
                  style={{
                    height: 24, borderRadius: 6, fontSize: 12, fontWeight: on ? 600 : 500,
                    background: on ? (dark ? 'rgba(255,255,255,.16)' : '#fff') : 'transparent',
                    color: on ? tk.label : tk.label2,
                    boxShadow: on ? '0 1px 2px rgba(0,0,0,.12)' : 'none',
                  }}
                >
                  {mode}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={showGrid}
            onClick={() => setShowGrid(g => !g)}
            style={{
              height: 28, padding: '0 10px', borderRadius: 8, fontSize: 12, fontWeight: 500,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              background: dark ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.65)',
              border: `1px solid ${tk.sep}`, color: tk.label,
            }}
          >
            <span>Dot grid</span>
            <span style={{
              width: 26, height: 15, borderRadius: 10, padding: 2,
              background: showGrid ? tk.select : (dark ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)'),
              display: 'inline-flex', alignItems: 'center', justifyContent: showGrid ? 'flex-end' : 'flex-start',
              transition: 'background .15s',
            }}>
              <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.22)' }} />
            </span>
          </button>
        </div>
      </Sidebar>

      {/* Main canvas pane */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', background: tk.pane }}>
        <Toolbar style={{ padding: '0 14px', borderBottom: `1px solid ${tk.sep}`, gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <ToolbarButton dark={dark} label="Undo (Cmd+Z)" disabled={histAt === 0} onClick={undo}><UndoIcon /></ToolbarButton>
            <ToolbarButton dark={dark} label="Redo (Cmd+Shift+Z)" disabled={histAt >= histLen - 1} onClick={redo}><RedoIcon /></ToolbarButton>
            <ToolbarButton dark={dark} label="Clear canvas" disabled={!hasInk} onClick={clearCanvas}><TrashIcon /></ToolbarButton>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginLeft: 4 }}>
            <h2 style={{ fontSize: 14.5, fontWeight: 600 }}>Sketch</h2>
            <span style={{ fontSize: 11.5, color: tk.label2 }}>1440 × 900</span>
          </div>

          <span style={{ flex: 1 }} />

          <button
            type="button"
            onClick={applyWallpaper}
            style={{
              ...chipStyle,
              background: applied ? (dark ? '#166534' : '#dcfce7') : tk.fill,
              color: applied ? (dark ? '#bbf7d0' : '#166534') : tk.label,
            }}
          >
            {applied ? <><CheckIcon s={13} />Applied</> : <><WallIcon />Set Wallpaper</>}
          </button>

          {hasCustomWallpaper && (
            <button type="button" onClick={() => onSetWallpaper(null)} style={chipStyle}>
              Reset
            </button>
          )}

          <button
            type="button"
            onClick={savePng}
            style={{ ...chipStyle, background: tk.select, color: '#fff', fontWeight: 600 }}
          >
            <Download s={13} />Export PNG
          </button>
        </Toolbar>

        {/* Studio canvas stage */}
        <div style={{
          flex: 1, minHeight: 0, padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: dark
            ? 'radial-gradient(circle at 50% 45%, #1d1e24 0%, #121216 100%)'
            : 'radial-gradient(circle at 50% 45%, #f2f2f6 0%, #e4e5eb 100%)',
          overflow: 'hidden', containerType: 'size',
        }}>
          <div style={{
            position: 'relative',
            width: 'min(100cqw, calc(100cqh * 1.6))',
            height: 'min(100cqh, calc(100cqw / 1.6))',
            backgroundColor: paperBg,
            backgroundImage: showGrid
              ? `radial-gradient(${darkPaper ? 'rgba(255,255,255,.10)' : 'rgba(29,29,31,.11)'} 1px, transparent 1px)`
              : 'none',
            backgroundSize: '20px 20px',
            borderRadius: 12,
            overflow: 'hidden',
            boxShadow: dark
              ? '0 20px 50px rgba(0,0,0,.62), 0 0 0 1px rgba(255,255,255,.09)'
              : '0 18px 46px rgba(0,0,0,.13), 0 0 0 1px rgba(0,0,0,.07)',
          }}>
            <canvas
              ref={mainRef}
              width={CW}
              height={CH}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
            />
            <canvas
              ref={prevRef}
              width={CW}
              height={CH}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              onPointerLeave={() => setCursor(null)}
              style={{
                position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block',
                opacity: tool === 'marker' ? 0.34 : 1,
                cursor: cursor ? 'none' : 'crosshair',
                touchAction: 'none',
              }}
            />

            {cursor && (
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: cursor.x,
                  top: cursor.y,
                  width: cursor.d,
                  height: cursor.d,
                  transform: 'translate(-50%, -50%)',
                  borderRadius: '50%',
                  border: tool === 'eraser'
                    ? `1.5px dashed ${darkPaper ? 'rgba(255,255,255,.85)' : 'rgba(29,29,31,.75)'}`
                    : `1.5px solid ${color}`,
                  boxShadow: darkPaper ? '0 0 0 1px rgba(0,0,0,.55)' : '0 0 0 1px rgba(255,255,255,.75)',
                  pointerEvents: 'none',
                }}
              />
            )}

            {!hasInk && (
              <div style={{
                position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: 4, pointerEvents: 'none',
              }}>
                <span style={{ ...hint, fontSize: 14, fontWeight: 500 }}>
                  Click and drag to sketch
                </span>
                <span style={{ ...hint, fontSize: 12.5 }}>
                  Keys 1-4 tools · [ ] brush size · ⌘Z undo
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

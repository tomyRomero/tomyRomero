'use client';
import Image from 'next/image';
import { onDemand } from '@/components/onDemand';
import type { WallpaperVariant } from './wallpaperList';

const BASES: Record<WallpaperVariant, { dark: string; light: string }> = {
  paint: { dark: '#050507', light: '#eceae5' },
  splash: {
    dark:  'linear-gradient(165deg, #141416 0%, #0e0e10 100%)',
    light: 'linear-gradient(165deg, #f8f8f6 0%, #f1f1ee 100%)',
  },
  // Shown until the shader fades in
  bubbles: {
    dark:  'linear-gradient(180deg, #0f4f6e 0%, #0a2f4a 45%, #030e1b 100%)',
    light: 'linear-gradient(180deg, #b8eef5 0%, #4fb8d0 45%, #13628a 100%)',
  },
  mesh: {
    dark:  'linear-gradient(160deg, #070a1e 0%, #0d1130 50%, #0a0d26 100%)',
    light: 'linear-gradient(160deg, #e3ecfa 0%, #eef2fb 50%, #e6eefa 100%)',
  },
  // The scene paints its own sky; this only shows for a frame on load
  dynamic: {
    dark:  'linear-gradient(180deg, #0f1838 0%, #1d2a55 100%)',
    light: 'linear-gradient(180deg, #7fb5ea 0%, #cfe6f7 100%)',
  },
};

// Soft radial color spot used by the Mesh wallpaper
function Wash({ w, pos, color, blur, anim }: {
  w: string; pos: React.CSSProperties; color: string; blur: number; anim: string;
}) {
  return (
    <div style={{
      position: 'absolute', width: w, height: w, borderRadius: '50%',
      ...pos,
      background: `radial-gradient(circle, ${color} 0%, transparent 68%)`,
      filter: `blur(${blur}px)`,
      animation: anim,
    }} />
  );
}

// Mesh
function Mesh({ dark }: { dark: boolean }) {
  return (
    <>
      <Wash w="62vw" pos={{ left: '-16vw', top: '-18vw' }} blur={95} anim="washA 46s ease-in-out infinite"
        color={dark ? 'rgba(64,110,255,.36)' : 'rgba(120,160,240,.45)'} />
      <Wash w="56vw" pos={{ right: '-14vw', top: '10vh' }} blur={100} anim="washB 58s ease-in-out infinite"
        color={dark ? 'rgba(120,80,255,.28)' : 'rgba(160,150,245,.36)'} />
      <Wash w="48vw" pos={{ left: '16vw', bottom: '-14vh' }} blur={95} anim="washA 64s ease-in-out infinite reverse"
        color={dark ? 'rgba(0,190,230,.22)' : 'rgba(120,200,235,.32)'} />
      <Wash w="34vw" pos={{ left: '36vw', top: '26vh' }} blur={85} anim="washB 52s ease-in-out infinite reverse"
        color={dark ? 'rgba(255,120,190,.10)' : 'rgba(250,180,210,.22)'} />
    </>
  );
}

// Broad strokes of thick paint, modelled and lit in Blender
const Paint = ({ dark }: { dark: boolean }) => (
  <Image key={String(dark)} src={`/paint/paint${dark ? '-dark' : ''}.webp`} alt="" fill sizes="100vw" quality={85} style={{ objectFit: 'cover' }} />
);

// Paint is a picture and Mesh is CSS. The WebGL ones load when they are picked.
const SCENES: Record<WallpaperVariant, React.ComponentType<{ dark: boolean }>> = {
  paint: Paint,
  mesh: Mesh,
  splash: onDemand(() => import('./wallpapers/SplashPaint').then(m => m.default)),
  bubbles: onDemand(() => import('./wallpapers/BubbleSea').then(m => m.default)),
  dynamic: onDemand(() => import('./DynamicScene').then(m => m.default)),
};

export default function Wallpaper({ dark, variant, customBg }: { dark: boolean; variant: WallpaperVariant; customBg?: string | null }) {
  const Scene = SCENES[variant];
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 0, overflow: 'hidden',
      background: BASES[variant][dark ? 'dark' : 'light'],
      animation: 'introFade .6s ease both',
    }}>
      {customBg
        ? <div style={{ position: 'absolute', inset: 0, backgroundImage: `url(${customBg})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
        : <Scene dark={dark} />}

      <div style={{
        position: 'absolute', inset: 0,
        opacity: dark ? 0.035 : 0.025,
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
        backgroundSize: '180px 180px',
        pointerEvents: 'none',
        mixBlendMode: 'overlay',
      }} />

      <div style={{
        position: 'absolute', inset: 0,
        background: `radial-gradient(ellipse at center, transparent 55%, ${dark ? 'rgba(0,0,0,.42)' : 'rgba(20,30,50,.06)'} 100%)`,
        pointerEvents: 'none',
      }} />
    </div>
  );
}

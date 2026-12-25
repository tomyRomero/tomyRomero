'use client';
import { useEffect } from 'react';
import type { PhotoGallery } from '@/components/usePhotoGallery';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { aboutPhotos as images } from '@/constants';
import AboutProfile from '@/components/AboutProfile';
import { requestExperienceSection } from './windowBus';

// Lightbox
export function Lightbox({ gallery, index: idx }: { gallery: PhotoGallery; index: number }) {
  const cur = images[idx];

  useEffect(() => {
    document.body.classList.add('lb-open');
    return () => document.body.classList.remove('lb-open');
  }, []);

  return createPortal(
    <div
      ref={gallery.dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Photo viewer: ${cur.title || cur.alt}`}
      onClick={e => { if (e.target === e.currentTarget) gallery.dismiss(); }}
      onMouseDown={e => e.stopPropagation()}
      style={{
        position: 'fixed', inset: 0, zIndex: 99999,
        background: 'rgba(0,0,0,.92)', backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        animation: 'fadeSlideIn .18s ease',
      }}
    >
      <div
        style={{ position: 'relative', width: '82vw', height: '78vh' }}
        onClick={e => e.stopPropagation()}
      >
        <Image
          src={cur.img} alt={cur.alt}
          fill style={{ objectFit: 'contain', borderRadius: 12 }} sizes="82vw"
        />
        {cur.title && (
          <div style={{
            position: 'absolute', bottom: 14, left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,.58)', backdropFilter: 'blur(8px)',
            color: 'rgba(255,255,255,.88)', fontSize: 13, padding: '5px 16px',
            borderRadius: 20, fontFamily: 'var(--font-sans),sans-serif',
            border: '1px solid rgba(255,255,255,.12)', whiteSpace: 'nowrap',
          }}>
            {cur.title}
          </div>
        )}
      </div>

      <div style={{
        position: 'absolute', bottom: 22, left: '50%', transform: 'translateX(-50%)',
        background: 'rgba(0,0,0,.50)', color: 'rgba(255,255,255,.70)',
        fontSize: 12, padding: '3px 12px', borderRadius: 20,
        fontFamily: 'var(--font-mono),monospace',
        border: '1px solid rgba(255,255,255,.10)',
      }}>
        {idx + 1} / {images.length}
      </div>

      <div style={{
        position: 'absolute', bottom: 22, right: 24,
        color: 'rgba(255,255,255,.74)', fontSize: 11,
        fontFamily: 'var(--font-mono),monospace',
      }}>
        ← → esc
      </div>

      <button
        ref={gallery.closeButton}
        type="button"
        aria-label="Close photo viewer"
        className="round-tool"
        onClick={gallery.dismiss}
        style={{
          position: 'absolute', top: 20, right: 24,
          width: 36, height: 36, borderRadius: '50%',
          background: 'rgba(255,255,255,.14)', border: '1px solid rgba(255,255,255,.22)',
          color: '#fff', cursor: 'pointer', fontSize: 18,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'background .15s',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,.28)')}
        onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,.14)')}
      >
        ✕
      </button>

      {images.length > 1 && (
        <>
          {([
            { label: '‹', aria: 'Previous photo', side: 'left',  step: -1 },
            { label: '›', aria: 'Next photo',     side: 'right', step: 1 },
          ] as const).map(({ label, aria, side, step }) => (
            <button
              key={label}
              type="button"
              aria-label={aria}
              onClick={e => { e.stopPropagation(); gallery.select(idx + step, e.currentTarget); }}
              style={{
                position: 'absolute', top: '50%', transform: 'translateY(-50%)',
                [side]: 20,
                width: 48, height: 48, borderRadius: '50%',
                background: 'rgba(255,255,255,.14)', border: '1px solid rgba(255,255,255,.22)',
                color: '#fff', cursor: 'pointer', fontSize: 26,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'background .15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,.28)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,.14)')}
            >
              {label}
            </button>
          ))}
        </>
      )}
    </div>,
    document.body
  );
}

export default function AboutWindow({ dark, onOpen, openPhoto }: {
  dark: boolean; onOpen: (id: string) => void; openPhoto: PhotoGallery['show'];
}) {
  return (
    <AboutProfile
      dark={dark} openPhoto={openPhoto}
      onContact={() => onOpen('contact')}
      onExperience={section => { requestExperienceSection(section); onOpen('experience'); }}
    />
  );
}

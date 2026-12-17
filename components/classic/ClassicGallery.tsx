'use client';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { usePhotoGallery } from '@/components/usePhotoGallery';
import { images } from '@/constants';
import s from './classic.module.css';

const PHOTO_BACK = images[0];
const PHOTO_FRONT = images[3];

export default function ClassicGallery() {
  const { index: idx, show, select, dismiss, dialog, closeButton } = usePhotoGallery(images.length);
  const stripRef = useRef<HTMLDivElement>(null);
  const current = idx === null ? null : images[idx];

  useEffect(() => {
    if (idx === null || !stripRef.current) return;
    const active = stripRef.current.querySelector<HTMLButtonElement>(`[data-gal-thumb="${idx}"]`);
    active?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', inline: 'center', block: 'nearest' });
  }, [idx]);

  return (
    <>
      <button
        type="button"
        onClick={e => show(3, e.currentTarget)}
        className={`${s.tile} ${s.photoTile} ${s.photoTileBtn}`}
        aria-label={`Open photo gallery (${images.length} photos)`}
      >
        <div className={s.polaroidStack} aria-hidden="true">
          <figure className={`${s.polaroid} ${s.polaroidBack}`}>
            <span className={s.polaroidImg}>
              <Image src={PHOTO_BACK.img} alt="" fill sizes="(max-width: 760px) 84px, 114px" style={{ objectFit: 'cover' }} />
            </span>
          </figure>
          <figure className={`${s.polaroid} ${s.polaroidFront}`}>
            <span className={s.polaroidImg}>
              <Image src={PHOTO_FRONT.img} alt="" fill sizes="(max-width: 760px) 84px, 114px" priority style={{ objectFit: 'cover' }} />
            </span>
          </figure>
        </div>
      </button>

      {current && idx !== null && createPortal(
        <div
          className={`${s.vars} ${s.modalBackdrop}`}
          ref={dialog}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Photo gallery"
          onClick={e => { if (e.target === e.currentTarget) dismiss(); }}
        >
          <div className={s.galDialog}>
            <div className={s.galHead}>
              <span className={s.galCount}>
                Photos <span>{idx + 1} / {images.length}</span>
              </span>
              <button
                ref={closeButton}
                type="button"
                className={s.modalClose}
                onClick={dismiss}
                aria-label="Close photo gallery"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <div className={s.galStage}>
              <Image
                key={current.title}
                src={current.img}
                alt={current.alt}
                fill
                sizes="(max-width: 760px) 92vw, 760px"
                style={{ objectFit: 'contain' }}
                priority
              />
            </div>

            <div className={s.galBar}>
              <button
                type="button"
                className={s.galNavBtn}
                onClick={e => select(idx - 1, e.currentTarget)}
                aria-label="Previous photo"
              >
                ← Prev
              </button>
              <span className={s.galTitle}>{current.title}</span>
              <button
                type="button"
                className={s.galNavBtn}
                onClick={e => select(idx + 1, e.currentTarget)}
                aria-label="Next photo"
              >
                Next →
              </button>
            </div>

            <div ref={stripRef} className={s.galStrip} role="listbox" aria-label="Select photo">
              {images.map((item, i) => (
                <button
                  key={item.title}
                  type="button"
                  data-gal-thumb={i}
                  role="option"
                  aria-selected={i === idx}
                  aria-label={item.title}
                  onClick={e => select(i, e.currentTarget)}
                  className={`${s.galThumb} ${i === idx ? s.galThumbOn : ''}`}
                >
                  <Image src={item.img} alt="" fill sizes="54px" style={{ objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

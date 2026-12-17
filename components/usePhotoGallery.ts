'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { images } from '@/constants';

// Reuse one history entry so Back closes the gallery and Forward reopens the last photo.
export type PhotoGallery = ReturnType<typeof usePhotoGallery>;

export function usePhotoGallery(phone = false) {
  const [index, setIndex] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const open = index !== null;

  const show = useCallback((i: number, trigger: HTMLElement) => {
    opener.current = trigger;
    history.pushState({ ...history.state, photoIndex: i }, '');
    setIndex(i);
  }, []);

  const select = (i: number, control?: HTMLButtonElement) => {
    // Safari can leave focus on the body after a click, outside the dialog's arrow-key handler.
    control?.focus({ preventScroll: true });
    const next = (i + images.length) % images.length;
    history.replaceState({ ...history.state, photoIndex: next }, '');
    setIndex(next);
  };

  const dismiss = () => {
    if (history.state?.photoIndex != null) history.back();
    else setIndex(null);
  };

  useEffect(() => {
    const page = location.pathname;
    const sync = () => {
      const i = history.state?.photoIndex;
      setIndex(location.pathname === page && Number.isInteger(i) && images[i] ? i : null);
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const trigger = opener.current;
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dismiss();
      } else if (e.key === 'Tab' && dialog.current) {
        const buttons = Array.from(dialog.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
        const i = buttons.findIndex(b => b === document.activeElement);
        e.preventDefault();
        const next = (i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      trigger?.focus({ preventScroll: true });
    };
  }, [open, phone]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (index === null || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    e.preventDefault();
    select(index + (e.key === 'ArrowRight' ? 1 : -1));
  };

  return { index, show, select, dismiss, dialog, closeButton, onKeyDown };
}

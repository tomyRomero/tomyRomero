'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

// Reuse one history entry so Back closes the gallery and Forward reopens the last photo.
export type PhotoGallery = ReturnType<typeof usePhotoGallery>;

export function usePhotoGallery(count: number, phone = false) {
  const [index, setIndex] = useState<number | null>(null);
  const closing = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const open = index !== null;

  const show = useCallback((i: number, trigger: HTMLElement) => {
    closing.current = false;
    opener.current = trigger;
    history.pushState({ ...history.state, photoIndex: i }, '');
    setIndex(i);
  }, []);

  const select = useCallback((i: number, control?: HTMLButtonElement) => {
    if (closing.current) return;
    // Safari does not focus buttons on click.
    control?.focus({ preventScroll: true });
    const next = (i + count) % count;
    history.replaceState({ ...history.state, photoIndex: next }, '');
    setIndex(next);
  }, [count]);

  const dismiss = useCallback(() => {
    if (closing.current) return;
    if (history.state?.photoIndex == null) return setIndex(null);
    // Back is asynchronous. Ignore clicks and keystrokes until popstate.
    closing.current = true;
    history.back();
  }, []);

  useEffect(() => {
    const page = location.pathname;
    const sync = () => {
      closing.current = false;
      const i = history.state?.photoIndex;
      setIndex(location.pathname === page && Number.isInteger(i) && i >= 0 && i < count ? i : null);
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [count]);

  useEffect(() => {
    if (!open) return;
    const trigger = opener.current;
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dismiss();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const i = history.state?.photoIndex;
        if (Number.isInteger(i)) select(i + (e.key === 'ArrowRight' ? 1 : -1));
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
  }, [open, phone, dismiss, select]);

  return { index, show, select, dismiss, dialog, closeButton };
}

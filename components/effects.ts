import { useEffect, useLayoutEffect } from 'react';

// Whether the visitor asked for less motion
const lessMotion = typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => !!lessMotion?.matches;

// Safari ignores the focus of something shown in the same breath, unless its
// layout is read first
export const focusOn = (el?: HTMLElement | null) => { void el?.offsetWidth; el?.focus({ preventScroll: true }); };

// A layout effect that stays quiet while the page is made on the server
export const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// Safari colors its bars, and the strips beside a notch, like what is fixed along
// the window's edges, but looks again only when something new is there, a few
// pixels deep. An element whose top and bottom differ says so in --top and --bottom.
export function colorBars(like: HTMLElement) {
  const { backgroundColor } = getComputedStyle(like), own = (name: string) => like.style.getPropertyValue(name) || backgroundColor;
  const sides = innerWidth > innerHeight ? [['0 auto 0 0', backgroundColor], ['0 0 0 auto', backgroundColor]] : [];
  const edges = [...sides, ['0 0 auto', own('--top')], ['auto 0 0', own('--bottom')]].map(([inset, color]) => {
    const edge = document.createElement('i');
    edge.style.cssText = `position:fixed;inset:${inset};min-width:6px;min-height:6px;z-index:99;pointer-events:none;background:${color}`;
    document.body.append(edge);
    return edge;
  });
  setTimeout(() => edges.forEach(edge => edge.remove()), 100);
}

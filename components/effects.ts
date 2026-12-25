import { useEffect, useLayoutEffect } from 'react';

// Whether the visitor asked for less motion
const lessMotion = typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => !!lessMotion?.matches;

// Safari ignores the focus of something shown in the same breath, unless its
// layout is read first
export const focusOn = (el?: HTMLElement | null) => { void el?.offsetWidth; el?.focus({ preventScroll: true }); };

// A layout effect that stays quiet while the page is made on the server
export const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

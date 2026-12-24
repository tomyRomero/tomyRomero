import { useEffect, useLayoutEffect } from 'react';

// Whether the visitor asked for less motion
const lessMotion = typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => !!lessMotion?.matches;

// A layout effect that stays quiet while the page is made on the server
export const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

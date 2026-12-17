'use client';
import { useSyncExternalStore, type ReactNode } from 'react';
import ClassicGallery from './ClassicGallery';
import ClassicWeather from './ClassicWeather';

const phoneLayout = () => matchMedia('(max-width: 760px)');
const subscribe = (update: () => void) => {
  const query = phoneLayout();
  query.addEventListener('change', update);
  return () => query.removeEventListener('change', update);
};

// The role moves above the two buttons on phones. Keep tab order in step with the grid.
export default function ClassicHighlights({ children }: { children: ReactNode }) {
  const phone = useSyncExternalStore(subscribe, () => phoneLayout().matches, () => false);
  return (
    <>
      {phone && children}
      <ClassicGallery />
      <ClassicWeather />
      {!phone && children}
    </>
  );
}

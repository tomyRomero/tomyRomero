import { useEffect, useReducer, type ComponentType } from 'react';

// Code that loads as its window or app first opens, or before with ahead().
// What can't be fetched stays empty, where next/dynamic would take the whole page
// down. It would also show it 300ms late even when it is already here: React
// holds back whatever a Suspense fallback stood in for.
export function onDemand<P extends object>(load: () => Promise<ComponentType<P>>) {
  let Loaded: ComponentType<P> | null = null;
  let loading: Promise<void> | null = null;
  // A failed load is tried again the next time it opens
  const ahead = () => (loading ??= load().then(c => { Loaded = c; }, () => { loading = null; }));

  function OnDemand(props: P) {
    const [, redraw] = useReducer((n: number) => n + 1, 0);
    useEffect(() => {
      if (Loaded) return;
      let on = true;
      ahead().then(() => { if (on && Loaded) redraw(); });
      return () => { on = false; };
    });
    return Loaded && <Loaded {...props} />;
  }
  return Object.assign(OnDemand, { ahead });
}

// Once the view has settled, the rest of its code is fetched
export function useAhead(on: boolean, parts: readonly { ahead: () => void }[]) {
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => parts.forEach(p => p.ahead()), 1500);
    return () => clearTimeout(id);
  }, [on, parts]);
}

'use client';
import NextLink from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, type ComponentProps, type MouseEvent } from 'react';
import { still, useIsoLayoutEffect } from '@/components/effects';

// Route changes run inside a view transition where the browser has them: the
// old page is held while Next renders the new one, then they crossfade.

type Router = ReturnType<typeof useRouter>;
type VTDocument = Document & { startViewTransition?: (update: () => Promise<void>) => unknown };
type NextState = { __NA?: boolean; __PRIVATE_NEXTJS_INTERNALS_TREE?: unknown } | null;

let shown = '';                         // pathname on screen
let arrive: (() => void) | null = null;
let traversal = false;                  // the route change came from Back/Forward
let replaying = false;
let known: NextState = null;

// The page, the Mac and the desk stay mounted together (home/Stage.tsx), which
// animates between them itself
const onStage = (path: string) => path === '/' || path === '/mac' || path === '/desk';

const canAnimate = () =>
  typeof (document as VTDocument).startViewTransition === 'function' && !still();

function transition(update: () => void) {
  (document as VTDocument).startViewTransition!(() => new Promise<void>(resolve => {
    arrive?.();
    arrive = resolve;
    // Don't hold the old page forever on a slow network
    setTimeout(resolve, 3000);
    update();
  }));
}

// Every page scrolls inside its own fixed container and places itself, so
// Next's window scrolling has nothing to do
function navigate(router: Router, href: string) {
  const go = () => router.push(href, { scroll: false });
  const to = new URL(href, location.href).pathname;
  if (to === location.pathname || (onStage(to) && onStage(location.pathname)) || !canAnimate()) go();
  else transition(go);
}

export const useNavigate = () => {
  const router = useRouter();
  return (href: string) => navigate(router, href);
};

export const isTraversal = () => traversal;
export const cameFromPortfolio = () => history.state?.fromPortfolio === true;
// Which of the three views opened this one
export const openedFrom = (): string | undefined => history.state?.openedFrom;

// Back to the page, wherever this view was opened from
export const useLeave = () => {
  const router = useRouter();
  return () => (openedFrom() === '/' ? router.back() : navigate(router, '/'));
};

// The Mac stays mounted when Back leaves it, so whatever covers the whole
// window has to close itself
export function useCloseOnBack(close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const onPop = () => latest.current();
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);
}

// Not a click that asks for a new tab or window
export const plainClick = (e: MouseEvent) => e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

// Whether the browser has already shown the change itself, as Safari does under a swipe
export const shownAlready = (e: PopStateEvent & { hasUAVisualTransition?: boolean }) => !!e.hasUAVisualTransition;

type LinkProps = Omit<ComponentProps<typeof NextLink>, 'href'> & { href: string };

// Same-page #links stay native anchors
export function Link({ href, onClick, ...rest }: LinkProps) {
  const router = useRouter();
  if (href.startsWith('#')) return <a href={href} onClick={onClick} {...rest} />;
  return (
    <NextLink
      href={href}
      onClick={e => {
        onClick?.(e);
        if (e.defaultPrevented || !plainClick(e) || rest.target) return;
        e.preventDefault();
        navigate(router, href);
      }}
      {...rest}
    />
  );
}

export function NavEvents() {
  const path = usePathname();

  // Before any other effect of the new route, which may ask where it came from
  useIsoLayoutEffect(() => {
    // Track the source per entry so Back can still return to a shared link.
    if (!traversal && onStage(shown) && path !== shown) {
      if (path.startsWith('/project/')) history.replaceState({ ...history.state, fromPortfolio: true }, '');
      else if (onStage(path)) history.replaceState({ ...history.state, openedFrom: shown }, '');
    }
  }, [path]);

  useEffect(() => {
    shown = path;
    traversal = false;
    known = history.state ?? known;
    arrive?.();
    arrive = null;
  }, [path]);

  useEffect(() => {
    // Every view scrolls inside its own container, so there's nothing for the
    // browser to restore, and on iPhones a restored offset left the layout
    // under the toolbar after a reload
    history.scrollRestoration = 'manual';

    // Capture runs before Next's own listener, so Back/Forward to another
    // route can be held until the old page has been snapshotted
    const onPop = (e: PopStateEvent) => {
      if (replaying || location.pathname === shown) return;
      traversal = true;
      if (onStage(location.pathname) && onStage(shown)) return;
      if (!e.state?.__NA || !canAnimate() || shownAlready(e)) return;
      e.stopImmediatePropagation();
      const state = e.state;
      transition(() => {
        replaying = true;
        dispatchEvent(new PopStateEvent('popstate', { state }));
        replaying = false;
      });
    };
    // Next ignores Back/Forward onto entries with no state, which plain #links
    // create, so give them this page's
    const onHash = () => {
      if (history.state) { known = history.state; return; }
      if (known?.__NA) history.replaceState({ __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: known.__PRIVATE_NEXTJS_INTERNALS_TREE }, '');
    };
    addEventListener('popstate', onPop, true);
    addEventListener('hashchange', onHash);
    return () => {
      removeEventListener('popstate', onPop, true);
      removeEventListener('hashchange', onHash);
    };
  }, []);

  return null;
}

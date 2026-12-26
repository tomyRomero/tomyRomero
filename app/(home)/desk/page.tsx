import { Fragment } from 'react';
import type { Metadata } from 'next';
import { ELSEWHERE, ON_PHONE } from '@/components/table/things';

// The same content as the page, so search engines keep the page
export const metadata: Metadata = {
  title: 'My Desk',
  description: 'The playful way into my portfolio. Drag things, throw them, open them.',
  alternates: { canonical: '/' },
};

// What lies on the desk on every screen size, the largest first. The laptop and
// the iPhone wait for its code, which knows which of them it is.
const THINGS = ['badge', 'box', 'ball', 'keyboard', 'envelope', 'resume'];

// Drawn by Stage, in the layout. Its code arrives after the page, so the
// pictures start loading here.
export default function Desk() {
  return THINGS.map(name => (
    <Fragment key={name}>
      <link rel="preload" as="image" href={`/desk/small/${name}.webp`} media={ON_PHONE} fetchPriority="high" />
      <link rel="preload" as="image" href={`/desk/${name}.webp`} media={ELSEWHERE} fetchPriority="high" />
      <link rel="preload" as="image" href={`/desk/${name}-shadow.webp`} fetchPriority="high" />
    </Fragment>
  ));
}

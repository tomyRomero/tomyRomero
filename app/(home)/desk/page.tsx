import type { Metadata } from 'next';
import { preload } from 'react-dom';

// The same content as the page, so search engines keep the page
export const metadata: Metadata = {
  title: 'My desk',
  description: 'The playful way into my portfolio. Drag things, throw them, open them.',
  alternates: { canonical: '/' },
};

// What lies on the desk on every screen size
const THINGS = ['resume', 'myphone', 'keyboard', 'box', 'badge', 'ball', 'envelope'];

// Drawn by Stage, in the layout. Its code arrives after the page, so the
// pictures start loading here.
export default function Desk() {
  THINGS.forEach(name => {
    preload(`/desk/${name}.webp`, { as: 'image' });
    preload(`/desk/${name}-shadow.webp`, { as: 'image' });
  });
  return null;
}

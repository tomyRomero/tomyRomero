import type { Metadata } from 'next';

// The same content as the page, so search engines keep the page
export const metadata: Metadata = {
  title: 'Mac view',
  description: 'My portfolio as a working Mac: open windows, search, draw, and ask in SQL.',
  alternates: { canonical: '/' },
};

// Drawn by Stage, in the layout
export default function Mac() {
  return null;
}

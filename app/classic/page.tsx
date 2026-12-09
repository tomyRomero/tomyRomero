import type { Metadata } from 'next';
import ClassicPage from '@/components/classic/ClassicPage';

const BASE = 'https://tomyromero.vercel.app';
const DESC = 'Full-stack software engineer working in ASP.NET Core, React, and SQL Server. Based in Ocala, Florida.';

export const metadata: Metadata = {
  title: 'Classic View',
  description: DESC,
  alternates: { canonical: `${BASE}/classic` },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: `${BASE}/classic`,
    siteName: 'Tomy F. Romero · Portfolio',
    title: 'Classic View · Tomy F. Romero',
    description: DESC,
    images: [{
      url: '/opengraph-image',
      width: 1200,
      height: 630,
      alt: 'Tomy F. Romero · Software Engineer Portfolio',
    }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Classic View · Tomy F. Romero',
    description: DESC,
    images: ['/opengraph-image'],
  },
};

export default function Classic() {
  return <ClassicPage />;
}

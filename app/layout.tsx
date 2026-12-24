import type { Metadata, Viewport } from 'next';
import { DM_Sans, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';
import { Analytics } from '@vercel/analytics/react';
import { NavEvents } from '@/components/nav';
import { THEME } from '@/components/home/shared';
import { ME, experiences } from '@/constants';
import { alt as LINK_PICTURE_ALT } from './opengraph-image';

const BASE = ME.portfolio;
const TITLE = `${ME.name} · Software Engineer`;
const DESCRIPTION = 'Full-stack software engineer working in ASP.NET Core, React, and SQL Server. Based in Ocala, Florida.';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f4ee' },
    { media: '(prefers-color-scheme: dark)',  color: '#0e0f12' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(BASE),

  title: {
    default:  TITLE,
    template: `%s · ${ME.name}`,
  },

  description: DESCRIPTION,

  authors:   [{ name: ME.name, url: BASE }],
  creator:   ME.name,
  publisher: ME.name,

  robots: {
    index:  true,
    follow: true,
    googleBot: {
      index:               true,
      follow:              true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet':       -1,
    },
  },

  alternates: { canonical: BASE },

  openGraph: {
    type:        'website',
    locale:      'en_US',
    url:         BASE,
    siteName:    `${ME.name} · Portfolio`,
    title:       TITLE,
    description: DESCRIPTION,
    images: [{
      url:    '/opengraph-image',
      width:  1200,
      height: 630,
      alt:    LINK_PICTURE_ALT,
    }],
  },

  twitter: {
    card:        'summary_large_image',
    title:       TITLE,
    description: DESCRIPTION,
    images:      ['/opengraph-image'],
  },

  category: 'technology',
};

// JSON-LD
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type':    'Person',
      '@id':      `${BASE}/#person`,
      name:       ME.name,
      url:        BASE,
      image:      `${BASE}/assets/headshot.jpg`,
      jobTitle:   ME.title,
      description: DESCRIPTION,
      worksFor:   { '@type': 'Organization', name: experiences[0].company },
      knowsLanguage: ['English', 'Spanish'],
      alumniOf: {
        '@type':  'CollegeOrUniversity',
        name:     'University of the Virgin Islands',
        sameAs:   'https://www.uvi.edu',
      },
      address: {
        '@type':         'PostalAddress',
        addressLocality: 'Ocala',
        addressRegion:   'FL',
        addressCountry:  'US',
      },
      email:   ME.email,
      sameAs:  [ME.github, ME.linkedin],
      knowsAbout: [
        'ASP.NET Core', 'C#', 'React', 'React Native', 'Next.js', 'TypeScript',
        'SQL Server', 'AWS', 'Azure', 'Docker',
      ],
    },
    {
      '@type':     'WebSite',
      '@id':       `${BASE}/#website`,
      url:         BASE,
      name:        `${ME.name} · Portfolio`,
      publisher:   { '@id': `${BASE}/#person` },
    },
  ],
};

// Variable font, so no weight list
const dmSans = DM_Sans({
  subsets:  ['latin'],
  variable: '--font-sans',
  display:  'swap',
});

// Only used for small labels, so not preloaded
const ibmPlexMono = IBM_Plex_Mono({
  subsets:  ['latin'],
  weight:   ['400', '500'],
  variable: '--font-mono',
  display:  'swap',
  preload:  false,
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-theme is set by an inline script before hydration
    <html
      lang="en"
      className={`${dmSans.variable} ${ibmPlexMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
        <a href="#main-content" className="skip-to-content">Skip to content</a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <NavEvents />
        <Analytics />
      </body>
    </html>
  );
}

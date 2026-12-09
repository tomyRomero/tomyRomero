import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { projectDetails, projects } from '@/constants';

const BASE = 'https://tomyromero.vercel.app';

export async function generateStaticParams() {
  return projectDetails.map(p => ({ title: encodeURIComponent(p.title) }));
}

function metaSnippet(text: string, max = 155): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentenceEnd = cut.lastIndexOf('. ');
  if (sentenceEnd >= 90) return cut.slice(0, sentenceEnd + 1);
  const wordEnd = cut.lastIndexOf(' ');
  return `${(wordEnd > 80 ? cut.slice(0, wordEnd) : cut).trimEnd()}...`;
}

export async function generateMetadata(
  { params }: { params: { title: string } },
): Promise<Metadata> {
  const name   = decodeURIComponent(params.title);
  const detail = projectDetails.find(p => p.title === name);
  const proj   = projects.find(p => p.title === name);

  // Unknown project: keep it out of search
  if (!detail && !proj) return { title: 'Project not found', robots: { index: false, follow: true } };

  const description = metaSnippet(detail?.description || proj?.description || '');
  const cover       = proj?.cover;
  const heroImg     = cover ? `${BASE}${cover.src}` : undefined;
  const pageUrl     = `${BASE}/project/${encodeURIComponent(name)}`;

  return {
    // The layout's title template adds the site name
    title: name,
    description,
    alternates: { canonical: pageUrl },
    openGraph: {
      title:       `${name} · Tomy F. Romero`,
      description,
      type:        'article',
      url:         pageUrl,
      siteName:    'Tomy F. Romero · Portfolio',
      locale:      'en_US',
      ...(heroImg ? {
        images: [{ url: heroImg, width: cover!.w, height: cover!.h, alt: `${name} screenshot` }],
      } : {}),
    },
    twitter: {
      card:        'summary_large_image',
      title:       `${name} · Tomy F. Romero`,
      description,
      ...(heroImg ? { images: [heroImg] } : {}),
    },
  };
}

function projectJsonLd(name: string) {
  const detail = projectDetails.find(p => p.title === name);
  const proj   = projects.find(p => p.title === name);
  if (!detail || !proj) return null;
  const url = `${BASE}/project/${encodeURIComponent(name)}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type':          'SoftwareSourceCode',
        name,
        description:      detail.description,
        url,
        codeRepository:   detail.githubrepo,
        dateCreated:      detail.year,
        keywords:         proj.techStack,
        ...(proj.cover ? { image: `${BASE}${proj.cover.src}` } : {}),
        author:           { '@id': `${BASE}/#person` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Portfolio', item: BASE },
          { '@type': 'ListItem', position: 2, name, item: url },
        ],
      },
    ],
  };
}

export default function ProjectLayout(
  { children, params }: { children: React.ReactNode; params: { title: string } },
) {
  const name = decodeURIComponent(params.title);
  const ld = projectJsonLd(name);
  if (!ld) notFound();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }}
      />
      {children}
    </>
  );
}

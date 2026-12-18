import type { Metadata } from 'next';
import { ME, projectDetails, projects } from '@/constants';

const BASE = ME.portfolio;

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

  if (!detail && !proj) return { title: 'Project not found', robots: { index: false, follow: true } };

  const description = metaSnippet(detail?.description || proj?.description || '');
  const cover       = proj?.cover;
  const heroImg     = cover ? `${BASE}${cover.src}` : undefined;
  const pageUrl     = `${BASE}/project/${encodeURIComponent(name)}`;

  return {
    // The layout's title template adds the site name.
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

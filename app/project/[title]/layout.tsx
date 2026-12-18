import { notFound } from 'next/navigation';
import { ME, projectDetails, projects } from '@/constants';

const BASE = ME.portfolio;

export async function generateStaticParams() {
  return projectDetails.map(p => ({ title: encodeURIComponent(p.title) }));
}

export { generateMetadata } from '@/app/project/metadata';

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

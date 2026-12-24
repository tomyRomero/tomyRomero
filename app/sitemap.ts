import type { MetadataRoute } from 'next';
import { ME, projectDetails } from '@/constants';

const BASE = ME.portfolio;

export default function sitemap(): MetadataRoute.Sitemap {
  const projects = projectDetails.map(p => ({
    url: `${BASE}/project/${encodeURIComponent(p.title)}`,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  return [
    {
      url: BASE,
      changeFrequency: 'monthly',
      priority: 1,
    },
    ...projects,
  ];
}

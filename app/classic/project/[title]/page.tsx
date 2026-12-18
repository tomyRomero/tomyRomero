import { notFound } from 'next/navigation';
import { projects, projectDetails } from '@/constants';
import ClassicProject from '@/components/classic/ClassicProject';

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map(p => ({ title: encodeURIComponent(p.title) }));
}

const find = (param: string) => {
  const name = decodeURIComponent(param);
  return projects.some(p => p.title === name) && projectDetails.some(p => p.title === name) ? name : null;
};

export { generateMetadata } from '@/app/project/metadata';

export default function ClassicProjectPage({ params }: { params: { title: string } }) {
  const name = find(params.title);
  if (!name) notFound();
  return <ClassicProject title={name} />;
}

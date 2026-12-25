'use client';
import { useRouter } from 'next/navigation';
import ProjectPage from '@/components/ProjectPage';
import { cameFromPortfolio, useNavigate } from '@/components/nav';
import { useDark } from '@/components/theme';

// An unknown title gets the 404 page from the layout
export default function Page({ params }: { params: { title: string } }) {
  const router = useRouter();
  const go = useNavigate();
  return (
    <ProjectPage
      title={decodeURIComponent(params.title)} dark={useDark()}
      onBack={() => { if (cameFromPortfolio()) router.back(); else go('/'); }}
    />
  );
}

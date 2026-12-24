import HomePage from '@/components/home/HomePage';
import Stage from '@/components/home/Stage';
import { ME } from '@/constants';

// Tells search engines this page is about a person, described in the root layout
const profilePage = {
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  url: ME.portfolio,
  mainEntity: { '@id': `${ME.portfolio}/#person` },
};

// Shared by /, /mac and /desk, so none of the three unmounts between them
export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(profilePage) }} />
      <Stage page={<HomePage />}>{children}</Stage>
    </>
  );
}

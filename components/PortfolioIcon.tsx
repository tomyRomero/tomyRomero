import Image from 'next/image';

const artwork = {
  about: 'about.svg',
  projects: 'projects.svg',
  experience: 'experience.png',
  skills: 'skills.svg',
  contact: 'contact.svg',
  resume: 'resume.svg',
  apps: 'apps.svg',
  trash: 'trash.svg',
};

export type PortfolioIconId = keyof typeof artwork;

export default function PortfolioIcon({ id, shake }: { id: PortfolioIconId; shake?: boolean }) {
  return (
    <Image
      src={`/icons/portfolio/${artwork[id]}`} unoptimized alt="" draggable={false}
      width={64} height={64} loading="eager"
      style={{
        width: '100%', height: '100%', pointerEvents: 'none',
        filter: id === 'trash' ? 'drop-shadow(0 1px 1px #0007) drop-shadow(0 2px 3px #0002)' : 'drop-shadow(0 2px 2px #0002)',
        transform: id === 'experience' ? 'translateY(-3.125%) scale(1.06)' : undefined,
        animation: shake ? 'trashShake .55s ease' : undefined,
      }}
    />
  );
}

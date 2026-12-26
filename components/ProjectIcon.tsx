import s from './ProjectIcon.module.css';

const PICTURES: Record<string, string> = { ArtifyMe: '/icons/apps/artifyme.webp', Sparks: '/icons/apps/sparks.svg' };

// A project's icon as an app, wherever it is listed. One without a picture has its first letter.
export default function ProjectIcon({ title, size, className = '' }: { title: string; size?: number; className?: string }) {
  return (
    <span className={`${s.tile} ${title === 'Sparks' ? s.sparks : ''} ${className}`} style={size ? { width: size, height: size, flexShrink: 0 } : undefined} aria-hidden="true">
      {title === 'StoreOperations' ? <span className={s.ring} />
        // eslint-disable-next-line @next/next/no-img-element
        : PICTURES[title] ? <img src={PICTURES[title]} alt="" draggable={false} />
        : <b>{title[0]}</b>}
    </span>
  );
}

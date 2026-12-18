import Image from 'next/image';
import { Link } from './nav';
import { experiences, shotsFor } from '@/constants';
import styles from './featured.module.css';

const selected = [
  { title: 'StoreOperations', photo: '17-phone-home.jpg', tone: styles.store },
  { title: 'ArtifyMe', photo: '01-gallery.png', darkPhoto: '11-gallery-dark.png', tone: styles.art },
  { title: 'Sparks', photo: '10-spark-mobile-dark.png', tone: styles.sparks },
];

export function SelectedWork({ dark, onAll }: {
  dark: boolean;
  onAll: React.MouseEventHandler<HTMLButtonElement>;
}) {
  return (
    <section aria-label="Selected work" className={styles.mobileGallery}>
      <div className={styles.heading}>
        <h2>Selected work</h2>
        <button onClick={onAll}>All projects →</button>
      </div>
      <div className={styles.cards}>
        {selected.map(({ title, photo, darkPhoto, tone }) => {
          const file = dark && darkPhoto ? darkPhoto : photo;
          const shots = shotsFor(title);
          const shot = shots.find(s => s.src.endsWith('/' + file)) ?? shots[0];
          return (
            <Link key={title} href={`/project/${title}`}>
              <span className={`${styles.photo} ${tone}`}>
                <Image src={shot.src} alt="" width={shot.w} height={shot.h} sizes="104px" priority />
              </span>
              <span className={styles.caption}>
                <strong>{title === 'StoreOperations' ? <>Store<wbr />Operations</> : title}</strong>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function CurrentRole({ onClick }: { onClick: React.MouseEventHandler<HTMLButtonElement> }) {
  const role = experiences[0];
  return (
    <button className={styles.mobileRole} onClick={onClick}>
      <span aria-hidden="true" className={styles.initial}>{role.logo}</span>
      <span><strong>{role.title}</strong><small>{role.company}</small></span>
      <span aria-hidden="true" className={styles.more}>›</span>
    </button>
  );
}

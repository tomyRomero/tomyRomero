import Image from 'next/image';
import { Link } from './nav';
import { experiences, job, shotsFor } from '@/constants';
import styles from './featured.module.css';

const selected = [
  { title: 'StoreOperations', photo: '18-phone-home.png', darkPhoto: '19-phone-home-dark.png', tone: styles.store },
  { title: 'ArtifyMe', photo: '01-my-drawings.png', darkPhoto: '12-my-drawings-dark.png', tone: styles.art },
  { title: 'Sparks', photo: '09-phone-home.png', darkPhoto: '08-phone-film-dark.png', tone: styles.sparks },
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

export function MyJob({ onClick }: { onClick: React.MouseEventHandler<HTMLButtonElement> }) {
  const role = experiences[0];
  return (
    <section aria-label="My job" className={`${styles.mobileJob} m-press`} data-app="experience">
      <div className={styles.heading}>
        <h2>{role.title}</h2>
        <button onClick={onClick}>Experience →</button>
      </div>
      <p>{role.company}</p>
      <dl>{job.words.map(([word, text]) => <div key={word}><dt>{word}</dt><dd>{text}</dd></div>)}</dl>
    </section>
  );
}

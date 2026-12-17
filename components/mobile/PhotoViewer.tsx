import Image from 'next/image';
import { aboutPhotos } from '@/constants';
import type { PhotoGallery } from '@/components/usePhotoGallery';
import styles from './mobile.module.css';

export default function PhotoViewer({ gallery }: { gallery: PhotoGallery }) {
  const { index } = gallery;
  if (index === null) return null;
  const photo = aboutPhotos[index];
  return (
    <div
      ref={gallery.dialog}
      onKeyDown={gallery.onKeyDown}
      onClick={e => { if (e.target === e.currentTarget) gallery.dismiss(); }}
      role="dialog"
      aria-modal="true"
      aria-label={photo.title ? `Photo: ${photo.title}` : 'Photo viewer'}
      style={{
        position: 'fixed', inset: 0, zIndex: 99999,
        background: 'rgba(0,0,0,.92)', backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'fadeIn .18s ease',
      }}
    >
      <div style={{ position: 'relative', width: '90vw', height: '72vh' }} onClick={e => e.stopPropagation()}>
        <Image src={photo.img} alt={photo.alt} fill style={{ objectFit: 'contain', borderRadius: 10 }} sizes="90vw" />
      </div>
      <div style={{
        position: 'absolute', bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))', left: 0, right: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14,
      }} onClick={e => e.stopPropagation()}>
        {(['‹', '›'] as const).map((l, k) => (
          <button
            key={l}
            aria-label={k ? 'Next photo' : 'Previous photo'}
            onClick={e => gallery.select(index + (k ? 1 : -1), e.currentTarget)}
            className={styles.photoButton}
          >{l}</button>
        ))}
      </div>
      <div className={styles.photoTitle}>{photo.title}</div>
      <button
        ref={gallery.closeButton}
        onClick={gallery.dismiss}
        aria-label="Close"
        className={styles.photoButton + ' ' + styles.closePhoto}
      >✕</button>
    </div>
  );
}

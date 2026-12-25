import Image from 'next/image';
import { resumeFile } from '@/constants';
import picture from '@/constants/resumePicture.json';
import { T } from '@/components/mac/tokens';
import { HomeButton } from './Screen';
import h from './home.module.css';

// The resume itself, as a page. The words are in the PDF, one tap away.
export default function ResumeScreen({ dark, onHome, scrollRef }: {
  dark: boolean; onHome: () => void; scrollRef: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div className={h.resume}>
      <div className={h.resumeBar}><HomeButton onClick={onHome} color={T(dark).accent} /></div>
      <div ref={scrollRef}>
        <Image src={picture.src} width={picture.w} height={picture.h} sizes="(max-width: 860px) 100vw, 860px" quality={90} priority alt="Tomy F. Romero's resume. Open the PDF to read it as text." />
      </div>
      <div>
        <a href={resumeFile.href} download={resumeFile.filename}>Download</a>
        <a href={resumeFile.href} target="_blank" rel="noopener noreferrer">Open the PDF</a>
      </div>
    </div>
  );
}

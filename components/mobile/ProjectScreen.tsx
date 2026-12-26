import { ProjectBody } from '@/components/ProjectPage';
import { T } from '@/components/mac/tokens';
import home from '@/components/home/home.module.css';
import p from '@/components/project.module.css';
import { Bar, BarEnd, HomeButton, ThemeButton, useTuck } from './Screen';

// A project as an app: its own page, under the phone's bar. to: the app it was
// opened from, which its way back then names.
export default function ProjectScreen({ title, dark, setDark, to, onBack, scrollRef, onReady }: {
  title: string; dark: boolean; setDark: (v: boolean) => void; to?: string; onBack: () => void;
  scrollRef: (el: HTMLDivElement | null) => void; onReady: () => void;
}) {
  const { tucked, onScroll } = useTuck(96);
  return (
    <>
      <Bar title={title} tucked={tucked} dark={dark}>
        <HomeButton onReady={onReady} onClick={onBack} color={T(dark).accent} to={to} />
        <BarEnd><ThemeButton dark={dark} setDark={setDark} small /></BarEnd>
      </Bar>
      <div ref={scrollRef} onScroll={onScroll} className={`${home.scroller} ${p.page} ${p.app}`}><ProjectBody title={title} dark={dark} app /></div>
    </>
  );
}

import { Download, ChevronRight } from '@/components/mac/Native';
import { requestResume } from '@/components/mac/ResumeDialog';
import { T } from '@/components/mac/tokens';
import styles from './mobile.module.css';

export function GroupLabel({ children, dark }: { children: React.ReactNode; dark: boolean }) {
  const tk = T(dark);
  return (
    <div style={{
      padding: '24px 32px 7px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
      fontSize: 13, color: tk.label2, textTransform: 'uppercase', letterSpacing: '.3px',
    }}>
      <h3 style={{ fontSize: 13, fontWeight: 400 }}>{children}</h3>
    </div>
  );
}

export function ResumeButton({ dark }: { dark: boolean }) {
  const tk = T(dark);
  return (
    <button className={styles.resume} onClick={requestResume} style={{ color: tk.accent }}>
      <Download s={20} />
      <span style={{ flex: 1, textAlign: 'left' }}>Download resume</span>
      <span style={{ color: tk.label3, display: 'inline-flex' }}><ChevronRight s={14} /></span>
    </button>
  );
}

import { Fragment } from 'react';
import { coreStack, skills } from '@/constants';
import { CatIcon } from '@/components/SkillIcon';
import { T } from '@/components/mac/tokens';
import styles from './mobile.module.css';

export default function SkillsScreen({ dark }: { dark: boolean }) {
  const tk = T(dark);
  return (
    <>
      <div className={styles.summary} style={{ color: tk.label2 }}>Core stack: {coreStack.map(c => c.name).join(', ')}</div>
      {Object.entries(skills).map(([cat, items]) => (
        <Fragment key={cat}>
          <div style={{
            padding: '24px 20px 8px', display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <CatIcon cat={cat} size={28} />
            <h3 style={{ fontSize: 17, fontWeight: 600 }}>{cat}</h3>
            <span style={{ marginLeft: 'auto', fontSize: 14, color: tk.label2 }}>{items.length}</span>
          </div>
          <div className={styles.group}>
            {items.map((s, i) => (
              <div key={s} style={{
                minHeight: 46, marginLeft: 16, display: 'flex', alignItems: 'center', fontSize: 15,
                borderBottom: i < items.length - 1 ? `1px solid ${tk.sep}` : 'none',
              }}>{s}</div>
            ))}
          </div>
        </Fragment>
      ))}
    </>
  );
}

import { Fragment } from 'react';
import { coreStack, skills } from '@/constants';
import SkillBadge from '@/components/SkillBadge';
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
          {/* In line with the skills under it, icon over icon and name over name */}
          <div style={{ padding: '30px 32px 12px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ width: 30, display: 'grid', placeItems: 'center' }}><CatIcon cat={cat} size={22} /></span>
            <h3 style={{ fontSize: 17, fontWeight: 600 }}>{cat}</h3>
            <span style={{ marginLeft: 'auto', fontSize: 14, color: tk.label2 }}>{items.length}</span>
          </div>
          <div className={styles.group}>
            {items.map((s, i) => (
              <div key={s} style={{
                minHeight: 50, marginLeft: 16, display: 'flex', alignItems: 'center', gap: 12, fontSize: 15,
                borderBottom: i < items.length - 1 ? `1px solid ${tk.sep}` : 'none',
              }}><SkillBadge name={s} size={30} />{s}</div>
            ))}
          </div>
        </Fragment>
      ))}
    </>
  );
}

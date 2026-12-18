import { useState } from 'react';
import { experiences, education, certifications } from '@/constants';
import { Monogram, tint, ChevronDown, ArrowUpRight } from '@/components/mac/Native';
import RoleTimeline, { shortSpan } from '@/components/RoleTimeline';
import { GroupLabel, ResumeButton } from './Group';
import { T } from '@/components/mac/tokens';
import styles from './mobile.module.css';

export default function ExperienceScreen({ dark }: { dark: boolean }) {
  const tk = T(dark);
  const [open, setOpen] = useState<string | null>(null);
  const firstYear = Math.min(...experiences.map(e => Number(e.start.slice(0, 4))));
  return (
    <>
      <div className={styles.summary} style={{ color: tk.label2 }}>{experiences.length} roles · {firstYear} - today</div>
      <div className={styles.group} style={{ marginTop: 14, padding: '12px 16px 10px' }}>
        <RoleTimeline
          dark={dark} selected={open ?? undefined}
          onSelect={c => setOpen(o => (o === c ? null : c))}
          muted={{ text: tk.label2, track: dark ? 'rgba(255,255,255,.12)' : '#e8e8ed', tick: 'transparent', knob: dark ? '#1c1c1e' : '#fff' }}
        />
      </div>

      <GroupLabel dark={dark}>Work</GroupLabel>
      <div className={styles.group}>
        {experiences.map((e, i) => {
          const on = open === e.company;
          const c = tint(e.tint, dark);
          return (
            <div key={e.company}>
              <button
                onClick={() => setOpen(on ? null : e.company)}
                aria-expanded={on}
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px 0', textAlign: 'left', color: tk.label }}
              >
                <Monogram text={e.logo} t={e.tint} dark={dark} size={42} />
                <span style={{
                  flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1, paddingBottom: 12,
                  borderBottom: i < experiences.length - 1 || on ? `1px solid ${tk.sep}` : 'none',
                }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ fontSize: 16, fontWeight: 600 }}>{e.short}</span>
                    {!e.end && <span style={{ padding: '1px 7px', borderRadius: 10, background: tk.accentBg, color: tk.accent, fontSize: 11.5, fontWeight: 600 }}>Current</span>}
                  </span>
                  <span style={{ fontSize: 14, color: dark ? '#d1d1d6' : '#3a3a3c' }}>{e.title}</span>
                  <span style={{ fontSize: 13, color: tk.label2 }}>{shortSpan(e.start, e.end).replace('now', 'Present')} · {e.location}</span>
                </span>
                <span style={{ color: tk.label3, display: 'inline-flex', transform: on ? 'rotate(180deg)' : 'none', transition: 'transform .2s', marginBottom: 12 }}>
                  <ChevronDown s={14} />
                </span>
              </button>
              {on && (
                <div style={{ padding: '12px 16px 14px 68px', borderBottom: i < experiences.length - 1 ? `1px solid ${tk.sep}` : 'none', animation: 'fadeIn .2s ease' }}>
                  <div style={{ fontSize: 13, color: tk.label2 }}>{e.company}</div>
                  <ul style={{ marginTop: 8, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {e.description.map(d => (
                      <li key={d} style={{ display: 'flex', gap: 9, fontSize: 14, lineHeight: 1.5 }}>
                        <span aria-hidden="true" style={{ width: 5, height: 5, marginTop: 8, flexShrink: 0, borderRadius: '50%', background: c.bar }} />{d}
                      </li>
                    ))}
                  </ul>
                  <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {e.tech.map(t => <span key={t} style={{ padding: '3px 9px', borderRadius: 7, fontSize: 12.5, fontWeight: 500, background: dark ? '#2c2c2e' : '#f2f2f5' }}>{t}</span>)}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div id="m-education" style={{ scrollMarginTop: 'calc(44px + env(safe-area-inset-top, 0px))' }}>
        <GroupLabel dark={dark}>Education</GroupLabel>
      </div>
      <div className={styles.group}>
        {education.map(e => (
          <div key={e.institution} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 14px' }}>
            <Monogram text={e.logo} t={e.tint} dark={dark} size={42} />
            <span className={styles.stack}>
              <span style={{ fontSize: 16, fontWeight: 600 }}>{e.institution}</span>
              <span style={{ fontSize: 14, color: dark ? '#d1d1d6' : '#3a3a3c' }}>{e.degree} in {e.field}</span>
              <span style={{ fontSize: 13, color: tk.label2 }}>{e.years} · {e.location}</span>
              <span style={{ marginTop: 6, fontSize: 13.5, lineHeight: 1.45, color: tk.label2 }}>{e.bullets.join(' · ')}</span>
            </span>
          </div>
        ))}
      </div>

      <GroupLabel dark={dark}>Certifications</GroupLabel>
      <div className={styles.group}>
        {certifications.map((c, i) => (
          <a key={c.name} href={c.url} target="_blank" rel="noopener noreferrer" className={styles.row} style={{ color: tk.label }}>
            <Monogram text={c.logo} t={c.tint} dark={dark} size={30} round={false} />
            <span style={{
              flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px 11px 0',
              borderBottom: i < certifications.length - 1 ? `1px solid ${tk.sep}` : 'none',
            }}>
              <span className={styles.stack}>
                <span style={{ fontSize: 15, fontWeight: 500 }}>{c.name}</span>
                <span style={{ fontSize: 13, color: tk.label2 }}>{c.issuer.replace(/ \(AWS\)$/, '')} · {c.issued}</span>
              </span>
              <span style={{ color: tk.label3, display: 'inline-flex' }}><ArrowUpRight s={12} /></span>
            </span>
          </a>
        ))}
      </div>

      <div className={styles.group} style={{ marginTop: 24 }}>
        <ResumeButton dark={dark} />
      </div>
    </>
  );
}

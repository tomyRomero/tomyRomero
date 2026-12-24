import Image from 'next/image';
import { T } from './tokens';
import type { Win } from './winTypes';
import { DOCK_ITEMS, EXTRA_APPS } from './dockItems';
import PortfolioIcon from '../PortfolioIcon';
import { APP_BG, appGlyph } from './appIcons';
import styles from './dock.module.css';

interface Props {
  wins: Win[];
  dark: boolean;
  recentExtra: (typeof EXTRA_APPS)[number][];
  onClearRecent: () => void;
  onRemoveRecent: (id: string) => void;
  onOpen: (id: string) => void;
  onMenu: (e: React.MouseEvent, id: string) => void;
}

export default function DockApplications({
  wins, dark, recentExtra, onClearRecent, onRemoveRecent, onOpen, onMenu,
}: Props) {
  const tk = T(dark);
  return (
    <div
      role="dialog"
      aria-label="Applications"
      onPointerMove={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
      className={styles.applications}
      style={{
        ['--app-hover' as string]: tk.fill,
        ['--app-text' as string]: tk.text,
        background: tk.dropBg,
        border: `1px solid ${tk.borderFoc}`,
        boxShadow: dark
          ? '0 24px 64px rgba(0,0,0,.64), inset 0 1px 0 rgba(255,255,255,.08)'
          : '0 22px 58px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.78)',
        animation: 'menuIn .16s ease',
      }}
    >
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 6px 10px',
      }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: tk.text, letterSpacing: '-.1px' }}>
          Applications
        </span>
        {recentExtra.length > 0 && (
          <button
            type="button"
            onClick={onClearRecent}
            style={{ fontSize: 11.5, fontWeight: 500, color: tk.accent }}
          >
            Clear Recent
          </button>
        )}
      </div>

      <div className={styles.appGrid}>
        {EXTRA_APPS.map(a => {
          const active = wins.some(w => w.id === a.id && (w.isOpen || w.isMin));
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => onOpen(a.id)}
              onContextMenu={e => onMenu(e, a.id)}
              className={styles.appButton}
            >
              {a.id === 'desk' ? (
                <span className={`${styles.appTile} ${styles.artTile}`}>
                  <Image src="/icons/desk.webp" alt="" width={48} height={48} unoptimized draggable={false} />
                </span>
              ) : (
                <span className={styles.appTile} style={{ background: APP_BG[a.id] }}>
                  {appGlyph(a.id, 'ap', .78)}
                </span>
              )}
              <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, fontWeight: 600 }}>
                  {a.label}
                  {active && <span style={{ width: 4.5, height: 4.5, borderRadius: '50%', background: tk.accent }} />}
                </span>
                <span style={{ fontSize: 11, color: tk.textMuted }}>{a.sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      {recentExtra.length > 0 && (
        <>
          <div style={{ height: 1, background: tk.divider, margin: '10px 6px 9px' }} />
          <div style={{
            fontSize: 12.5, fontWeight: 600,
            color: tk.textMuted, padding: '0 6px 6px',
          }}>
            Recent in Dock
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '0 4px' }}>
            {recentExtra.slice(0, 3).map(a => (
              <div
                key={a.id}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  padding: '3px 4px 3px 8px', borderRadius: 9,
                  background: tk.pillBg, border: `1px solid ${tk.pillBorder}`,
                }}
              >
                <button
                  type="button"
                  onClick={() => onOpen(a.id)}
                  style={{ fontSize: 12, fontWeight: 500, color: tk.text, padding: '1px 2px' }}
                >
                  {a.label}
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${a.label} from Dock`}
                  title="Remove from Dock"
                  onClick={() => onRemoveRecent(a.id)}
                  style={{
                    width: 24, height: 24, borderRadius: 5,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    color: tk.textMuted, fontSize: 11,
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = tk.fill; e.currentTarget.style.color = tk.text; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = tk.textMuted; }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{ height: 1, background: tk.divider, margin: '10px 6px 8px' }} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: tk.textMuted }}>Portfolio</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {DOCK_ITEMS.map(item => (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              onClick={() => onOpen(item.id)}
              className={styles.shortcut}
            >
              <span><PortfolioIcon id={item.id} /></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

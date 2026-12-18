import { T } from './tokens';
import type { Win, WinAction } from './winTypes';
import { requestResume } from './ResumeDialog';
import styles from './dock.module.css';
import { DOCK_ITEMS, EXTRA_APPS } from './dockItems';

type CtxEntry =
  | { sep: true }
  | { header: string }
  | { label: string; action: () => void; danger?: boolean; disabled?: boolean };

export type DockTarget = { id: string; anchorX: number; isExtra: boolean };

interface Props {
  target: DockTarget;
  menuRef: React.RefObject<HTMLDivElement>;
  dark: boolean;
  slot: number;
  vw: number;
  wins: Win[];
  dispatch: React.Dispatch<WinAction>;
  hasRecent: boolean;
  onRemoveRecent: (id: string) => void;
  onClearRecent: () => void;
  onClose: () => void;
  onOpenApps: () => void;
  onOpen: (id: string) => void;
}

export default function DockMenu({
  target: { id, anchorX, isExtra }, menuRef, dark, slot, vw, wins, dispatch,
  hasRecent, onRemoveRecent, onClearRecent, onClose, onOpenApps, onOpen,
}: Props) {
  const tk = T(dark);
  const width = 204;
  const left = Math.max(12, Math.min(vw - width - 12, Math.round(anchorX - width / 2)));
  const items: CtxEntry[] = [];

  if (id === 'resume') {
    items.push({ header: 'Resume' });
    items.push({ label: 'Open Resume Dialog', action: requestResume });
  } else if (id === 'apps') {
    items.push({ header: 'Applications' });
    items.push({ label: 'Open Applications', action: onOpenApps });
    items.push({ sep: true });
    for (const a of EXTRA_APPS) {
      items.push({ label: `Open ${a.label}`, action: () => onOpen(a.id) });
    }
    if (hasRecent) {
      items.push({ sep: true });
      items.push({ label: 'Clear Recent Apps', danger: true, action: onClearRecent });
    }
  } else if (id === 'trash') {
    const openCount = wins.filter(w => w.isOpen).length;
    const visibleCount = wins.filter(w => w.isOpen && !w.isMin).length;
    items.push({ header: 'Trash & Windows' });
    items.push({ label: 'Arrange Open Windows', disabled: visibleCount < 2, action: () => dispatch({ type: 'ARRANGE' }) });
    items.push({ label: 'Minimize All Windows', disabled: visibleCount === 0, action: () => dispatch({ type: 'MIN_ALL' }) });
    items.push({ sep: true });
    items.push({ label: 'Close All Windows', danger: true, disabled: openCount === 0, action: () => dispatch({ type: 'CLOSE_ALL' }) });
  } else {
    const meta = [...DOCK_ITEMS, ...EXTRA_APPS].find(x => x.id === id);
    const w = wins.find(x => x.id === id);
    const isOpen = !!w?.isOpen;
    const isMin = !!w?.isMin;

    items.push({ header: meta?.label ?? id });
    if (isMin) {
      items.push({ label: 'Show', action: () => dispatch({ type: 'RESTORE', id }) });
      items.push({ label: 'Quit', action: () => dispatch({ type: 'CLOSE', id }) });
    } else if (isOpen) {
      items.push({ label: 'Bring to Front', action: () => dispatch({ type: 'FOCUS', id }) });
      items.push({ label: 'Minimize', action: () => dispatch({ type: 'MIN_DONE', id }) });
      items.push({ label: 'Quit', action: () => dispatch({ type: 'CLOSE', id }) });
    } else {
      items.push({ label: 'Open', action: () => dispatch({ type: 'OPEN', id }) });
    }

    if (isExtra) {
      items.push({ sep: true });
      items.push({ label: 'Remove from Dock', danger: true, action: () => onRemoveRecent(id) });
    }
  }

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Dock options"
      onContextMenu={e => e.preventDefault()}
      className={styles.menu}
      style={{
        left, bottom: slot + 48, width,
        ['--menu-text' as string]: tk.text,
        ['--menu-muted' as string]: tk.textMuted,
        ['--menu-danger' as string]: dark ? '#ff6961' : '#d92d20',
        ['--menu-select' as string]: tk.select,
        background: tk.dropBg,
        border: `1px solid ${tk.borderFoc}`,
        boxShadow: dark
          ? '0 18px 48px rgba(0,0,0,.62), inset 0 1px 0 rgba(255,255,255,.08)'
          : '0 14px 40px rgba(0,0,0,.20), inset 0 1px 0 rgba(255,255,255,.7)',
        animation: 'menuIn .13s ease',
      }}
    >
      {items.map((entry, i) => {
        if ('sep' in entry) {
          return <div key={`sep-${i}`} style={{ height: 1, background: tk.divider, margin: '4px 8px' }} />;
        }
        if ('header' in entry) {
          return (
            <div key={`hdr-${i}`} style={{
              fontSize: 11, fontWeight: 600, color: tk.textMuted,
              padding: '4px 10px 3px', letterSpacing: '.15px',
            }}>
              {entry.header}
            </div>
          );
        }
        return (
          <button
            key={entry.label}
            type="button"
            role="menuitem"
            disabled={entry.disabled}
            className={styles.menuItem}
            data-danger={entry.danger || undefined}
            onClick={() => {
              if (entry.disabled) return;
              onClose();
              entry.action();
            }}
          >
            {entry.label}
          </button>
        );
      })}
    </div>
  );
}

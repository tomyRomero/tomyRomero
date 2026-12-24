import { useRef } from 'react';
import { influence, type DockId } from './dockItems';
import { APP_BG, appGlyph } from './appIcons';
import styles from './dock.module.css';
import PortfolioIcon, { type PortfolioIconId } from '../PortfolioIcon';

// The apps drawn here rather than from a file. They stay mounted while the
// pointer moves across the Dock.
const DRAWN_ICONS = new Map<string, React.ReactNode>(Object.keys(APP_BG).map(id => [id, appGlyph(id, 'dk')]));

function isPortfolioIcon(id: DockId): id is PortfolioIconId {
  return !DRAWN_ICONS.has(id);
}

function magnify(mx: number | null, el: HTMLElement | null) {
  if (mx === null || !el) return 0;
  const { left, width } = el.getBoundingClientRect();
  return influence(Math.abs(mx - (left + width / 2)));
}

export default function DockButton({
  id, label, glow, zoom, mx, menuOpen, active, onClick, onContextMenu, dropTarget, shake,
}: {
  id: DockId;
  label: string;
  glow?: string;
  zoom: number;
  mx: number | null;
  menuOpen: boolean;
  active: boolean;
  onClick: () => void;
  onContextMenu: (e: React.MouseEvent, el: HTMLElement | null) => void;
  dropTarget?: boolean;
  shake?: boolean;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const strength = dropTarget ? 1 : magnify(menuOpen ? null : mx, anchor.current);
  const scale = 1 + strength * zoom;
  const name = id === 'resume' ? 'Download Resume'
    : id === 'apps' ? 'Apps (Applications)'
    : id === 'trash' ? 'Trash. Drag a window here to close it.'
    : `Open ${label}`;

  return (
    <div className={styles.slot} ref={anchor} onContextMenu={e => onContextMenu(e, anchor.current)}>
      <button
        type="button"
        id={`dock-${id}`}
        data-dock-id={id}
        data-dock-trash={id === 'trash' || undefined}
        data-drop={dropTarget || undefined}
        aria-label={name}
        aria-expanded={id === 'apps' ? active : undefined}
        aria-haspopup={id === 'apps' ? 'dialog' : undefined}
        className={styles.button}
        onClick={onClick}
        style={{
          transform: `scale(${scale})`,
          ['--lift' as string]: `${-11 * strength}px`,
          ['--glow' as string]: glow,
          transition: mx !== null && !menuOpen && !dropTarget
            ? 'transform .08s linear, box-shadow .18s ease'
            : 'transform .30s cubic-bezier(.22,1,.36,1), box-shadow .18s ease',
        }}
      >
        {isPortfolioIcon(id) ? (
          <span className={styles.artwork}>
            <PortfolioIcon id={id} shake={shake} />
          </span>
        ) : (
          <span className={styles.tile} style={{ background: APP_BG[id] }}>{DRAWN_ICONS.get(id)}</span>
        )}
      </button>
      {!menuOpen && (
        <span aria-hidden="true" className={styles.tip} data-drop={dropTarget || undefined}>
          {dropTarget ? 'Release to Close' : label}
        </span>
      )}
      <span className={styles.dot} data-active={active || undefined} />
    </div>
  );
}

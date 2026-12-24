import { memo } from 'react';
import { CM, MARGIN } from './things';
import t from './table.module.css';

// The keys of the keyboard on the desk, over its picture: type on your own and
// the same key lights up. Widths are in keys of 1.9 cm.
type Key = string | [name: string, width: number];
const ROWS: Key[][] = [
  ['Escape', ...'1234567890-=', ['Backspace', 2]],
  [['Tab', 1.5], ...'qwertyuiop[]', ['\\', 1.5]],
  [['CapsLock', 1.75], ...'asdfghjkl;', "'", ['Enter', 2.25]],
  [['ShiftLeft', 2.25], ...'zxcvbnm,./', ['ShiftRight', 2.75]],
  [['Control', 1.25], ['Alt', 1.25], ['Meta', 1.25], [' ', 6.25]],
];
const PITCH = 1.9;

const keys = ROWS.flatMap((row, r) => {
  let x = 16.5 + MARGIN - 14.25;
  return row.map(key => {
    const [name, width] = typeof key === 'string' ? [key, 1] : key;
    const at = { left: (x + 0.12) * CM, top: (7 + MARGIN - 3.8 + r * PITCH - 0.93) * CM, width: (width * PITCH - 0.24) * CM };
    x += width * PITCH;
    return { name, at };
  });
});

export default memo(function Keys() {
  return <>{keys.map(k => <i key={k.name} data-key={k.name} className={t.key} style={k.at} />)}</>;
});

export function pressKey(desk: HTMLElement, e: KeyboardEvent) {
  const name = e.key === 'Shift' ? e.code : e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const key = Array.from(desk.querySelectorAll<HTMLElement>('[data-key]')).find(k => k.dataset.key === name);
  if (!key || e.metaKey || e.ctrlKey) return;
  // Tab still moves, and Enter and Space still press the button in focus
  const pressing = (e.key === 'Enter' || e.key === ' ') && (e.target as Element).closest('a, button');
  if (e.key !== 'Tab' && !pressing) e.preventDefault();
  key.toggleAttribute('data-down', true);
  setTimeout(() => key.toggleAttribute('data-down', false), 110);
}

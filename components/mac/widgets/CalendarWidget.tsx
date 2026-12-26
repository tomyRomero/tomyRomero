'use client';
import { useState, useEffect } from 'react';
import { T } from '../tokens';
import { WidgetFrame } from './WidgetFrame';
import { S } from '../winTypes';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// Today's date, rolling over at midnight
function useToday() {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
    const t = setTimeout(() => setToday(new Date()), midnight + 500);
    return () => clearTimeout(t);
  }, [today]);
  return today;
}

// Without a calendar to open, pressing it turns to the next month.
// day: this month shows as today alone.
export default function CalendarWidget({ dark, onPress, day = false }: { dark: boolean; onPress?: () => void; day?: boolean }) {
  const tk = T(dark);
  const today = useToday();
  const [ahead, setAhead] = useState(0);
  const shown = new Date(today.getFullYear(), today.getMonth() + ahead, 1);
  const y = shown.getFullYear(), m = shown.getMonth(), d = ahead ? 0 : today.getDate();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  // Apple's red, a shade deeper where white text sits on it or it sits on light glass
  const red  = dark ? '#ff453a' : '#d70015';
  const ring = dark ? '#e0241b' : '#d70015';
  const month = shown.toLocaleDateString('en-US', { month: 'long' });
  const full = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const rows = cells.length / 7;

  return (
    <WidgetFrame dark={dark} w={S} h={S} onPress={onPress ?? (() => setAhead(n => (n + 1) % 12))}
      label={onPress ? `Calendar: ${full}. Open Calendar` : `Calendar: ${ahead ? `${month} ${y}` : full}. Show the next month`}>
      {day && !ahead ? (
        <div style={{ height: '100%', padding: '15px 17px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 18, lineHeight: '22px', fontWeight: 700, color: red }}>{today.toLocaleDateString('en-US', { weekday: 'long' })}</div>
          <div style={{ marginBlock: 'auto', fontSize: 82, lineHeight: 1, fontWeight: 500, letterSpacing: '-.05em' }}>{d}</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: tk.textMuted }}>{month}</div>
        </div>
      ) : (
      <div style={{ height: '100%', padding: '13px 11px 11px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontSize: 12.5, lineHeight: '15px', fontWeight: 700, color: red, padding: '0 4px' }}>
          {month}
        </div>
        <div style={{
          flex: 1, marginTop: 6, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)',
          gridTemplateRows: `12px repeat(${rows}, 1fr)`, alignItems: 'center', justifyItems: 'center',
        }}>
          {DOW.map((l, i) => (
            <span key={i} style={{ fontSize: 8.5, fontWeight: 700, color: tk.textMuted }}>{l}</span>
          ))}
          {cells.map((n, i) => (
            <span key={i} style={{
              width: 18, height: 18, borderRadius: '50%',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 10, fontWeight: n === d ? 700 : 500, fontVariantNumeric: 'tabular-nums',
              background: n === d ? ring : 'transparent',
              color: n === d ? '#fff' : i % 7 === 0 || i % 7 === 6 ? tk.textMuted : tk.text,
            }}>
              {n}
            </span>
          ))}
        </div>
      </div>
      )}
    </WidgetFrame>
  );
}

'use client';
import { useEffect, useState } from 'react';
import s from './classic.module.css';

function monthsBetween(start: string, endY: number, endM: number) {
  const [sy, sm] = start.split('-').map(Number);
  return Math.max(1, (endY - sy) * 12 + (endM - sm) + 1);
}

function formatMonths(total: number) {
  const yrs = Math.floor(total / 12);
  const mos = total % 12;
  if (yrs && mos) return `${yrs} yr ${mos} mo${mos === 1 ? '' : 's'}`;
  if (yrs) return `${yrs} yr${yrs === 1 ? '' : 's'}`;
  return `${mos} mo${mos === 1 ? '' : 's'}`;
}

export default function TenureBadge({ start, end }: { start: string; end: string | null }) {
  const [liveText, setLiveText] = useState<string | null>(null);

  useEffect(() => {
    if (end) return;
    const now = new Date();
    setLiveText(formatMonths(monthsBetween(start, now.getFullYear(), now.getMonth() + 1)));
  }, [start, end]);

  if (end) {
    const [ey, em] = end.split('-').map(Number);
    return <span className={s.tenure}>{formatMonths(monthsBetween(start, ey, em))}</span>;
  }

  return (
    <span className={`${s.tenure} ${s.tenureCurrent}`}>
      {liveText ? `Current · ${liveText}` : 'Current'}
    </span>
  );
}

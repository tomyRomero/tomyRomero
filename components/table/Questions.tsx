'use client';
import { useId, useState } from 'react';
import t from './table.module.css';

export type Question = { title: string; body: string };

// One answer open at a time, the first to begin with
export default function Questions({ items }: { items: Question[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const id = useId();
  return (
    <div className={t.questions}>
      {items.map((q, i) => (
        <div key={q.title} data-open={i === open || undefined}>
          <h3>
            <button type="button" aria-expanded={i === open} aria-controls={`${id}${i}`} onClick={() => setOpen(i === open ? null : i)}>{q.title}</button>
          </h3>
          <div id={`${id}${i}`} className={t.answer}><div>
            <p>{q.body}</p>
          </div></div>
        </div>
      ))}
    </div>
  );
}

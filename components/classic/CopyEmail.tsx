'use client';
import { useRef, useState } from 'react';
import { MailIcon } from '@/components/mac/Icons';
import { CheckIcon, CopyIcon } from '@/components/mac/Native';
import { copyText } from '@/components/copyText';
import s from './classic.module.css';

// If copying fails, the address is selected so it can be copied by hand
export default function CopyEmail({ email }: { email: string }) {
  const [done, setDone] = useState(false);
  const text = useRef<HTMLSpanElement>(null);
  const copy = () => {
    copyText(email, text.current).then(ok => {
      if (!ok) return;
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    });
  };
  return (
    <button type="button" className={s.copy} onClick={copy} aria-label={done ? 'Copied ' + email : `Copy ${email}`}>
      <MailIcon s={15} /><span ref={text}>{email}</span>
      <span className={s.copyMark} aria-hidden="true">{done ? <CheckIcon s={13} /> : <CopyIcon s={13} />}</span>
    </button>
  );
}

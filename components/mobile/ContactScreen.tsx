import { Fragment, useState, useRef } from 'react';
import Image from 'next/image';
import { ME, profilePhoto, contactDetails } from '@/constants';
import { GitHubIcon, LinkedInIcon, MailIcon, PinIcon } from '@/components/mac/Icons';
import { ArrowUpRight, CopyIcon, CheckIcon, SendIcon } from '@/components/mac/Native';
import { copyText } from '@/components/copyText';
import { visit } from '@/components/visit';
import { ResumeButton } from './Group';
import { T } from '@/components/mac/tokens';
import styles from './mobile.module.css';

const SUBJECT = 'Hello from your portfolio';
const ROW_ICON: Record<string, { icon: React.ReactNode; bg: string }> = {
  Email:    { icon: <MailIcon s={16} />,     bg: '#0a7aff' },
  LinkedIn: { icon: <LinkedInIcon s={15} />, bg: '#0a66c2' },
  GitHub:   { icon: <GitHubIcon s={16} />,   bg: '#1d1d1f' },
  Location: { icon: <PinIcon s={16} />,      bg: '#ff3b30' },
};

export default function ContactScreen({ dark }: { dark: boolean }) {
  const tk = T(dark);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState(visit.draft);
  const [copied, setCopied] = useState(false);
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const q = `subject=${encodeURIComponent(subject.trim() || SUBJECT)}${body.trim() ? `&body=${encodeURIComponent(body)}` : ''}`;
    visit.draft = '';
    window.location.href = `mailto:${ME.email}?${q}`;
  };
  const emailRef = useRef<HTMLSpanElement>(null);
  const copy = () => {
    copyText(ME.email, emailRef.current).then(ok => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };
  const line: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, minHeight: 46, marginLeft: 16, paddingRight: 16, borderBottom: `1px solid ${tk.sep}`, fontSize: 15 };

  return (
    <>
      <div style={{ padding: '6px 20px 0' }}>
        <p className="text-pretty" style={{ fontSize: 15, lineHeight: 1.45, color: dark ? '#d1d1d6' : '#3a3a3c' }}>Your message opens in your email app.</p>
      </div>

      <form aria-label="Email Tomy" onSubmit={send} className={styles.group} style={{ marginTop: 16, display: 'flex', flexDirection: 'column' }}>
        <div style={line}>
          <span style={{ color: tk.label2 }}>To:</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px 3px 3px', borderRadius: 14, background: tk.accentBg, color: tk.accent, fontWeight: 500 }}>
            <span style={{ position: 'relative', width: 22, height: 22, borderRadius: '50%', overflow: 'hidden' }}>
              <Image src={profilePhoto} alt="" fill sizes="22px" style={{ objectFit: 'cover' }} />
            </span>
            {ME.name}
          </span>
        </div>
        <label style={line}>
          <span style={{ color: tk.label2 }}>Subject:</span>
          <input value={subject} onChange={e => setSubject(e.target.value)} placeholder={SUBJECT} className="focus-caret"
            style={{ caretColor: tk.accent, flex: 1, minWidth: 0, height: 44, border: 'none', outline: 'none', background: 'transparent', fontSize: 16, color: tk.label }} />
        </label>
        <label style={{ display: 'flex', padding: '12px 16px 0' }}>
          <textarea value={body} onChange={e => { setBody(e.target.value); visit.draft = e.target.value.trim(); }} placeholder="Write your message" aria-label="Message" className="focus-caret"
            style={{ caretColor: tk.accent, flex: 1, height: 110, border: 'none', outline: 'none', resize: 'none', background: 'transparent', fontSize: 16, lineHeight: 1.45, color: tk.label }} />
        </label>
        <div style={{ padding: '10px 12px 12px' }}>
          <button type="submit" style={{
            width: '100%', height: 46, borderRadius: 23, background: tk.select, color: '#fff', fontSize: 16, fontWeight: 600,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            boxShadow: `0 8px 20px ${dark ? 'rgba(10,132,255,.3)' : 'rgba(0,98,204,.3)'}`,
          }}>
            <SendIcon s={17} />Open email draft
          </button>
        </div>
      </form>

      <div className={styles.group} style={{ marginTop: 16 }}>
        {contactDetails.map((c, i) => {
          const m = ROW_ICON[c.type];
          const last = i === contactDetails.length - 1;
          const label = c.type === 'Email' || c.type === 'Location' ? c.value : c.type;
          const inner = (
            <>
              <span style={{
                width: 30, height: 30, flexShrink: 0, borderRadius: 8, color: '#fff',
                background: dark && c.type === 'GitHub' ? '#3a3a3c' : m.bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>{m.icon}</span>
              <span style={{
                flex: 1, minWidth: 0, minHeight: 50, display: 'flex', alignItems: 'center', gap: 10, paddingRight: 14,
                borderBottom: last ? 'none' : `1px solid ${tk.sep}`, fontSize: 15,
              }}>
                <span ref={c.type === 'Email' ? emailRef : null} style={{ userSelect: 'text', flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{label.split('@').map((part, at) => at ? <Fragment key={at}><wbr />@{part}</Fragment> : part)}</span>
                {c.href.startsWith('http') && <span style={{ color: tk.label3, display: 'inline-flex' }}><ArrowUpRight s={12} /></span>}
                {c.type === 'Email' && (
                  <button onClick={copy} aria-label={copied ? 'Email copied' : 'Copy email address'} style={{
                    width: 44, height: 44, flexShrink: 0, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    background: dark ? '#2c2c2e' : '#f2f2f5', color: copied ? (dark ? '#4ade80' : '#166534') : tk.accent,
                  }}>
                    {copied ? <CheckIcon s={14} /> : <CopyIcon s={13} />}
                  </button>
                )}
              </span>
            </>
          );
          const row = { className: styles.row, style: { color: tk.label } };
          return c.href.startsWith('http')
            ? <a key={c.type} href={c.href} target="_blank" rel="noopener noreferrer" {...row}>{inner}</a>
            : <div key={c.type} {...row}>{inner}</div>;
        })}
      </div>

      <div className={styles.group} style={{ marginTop: 16 }}>
        <ResumeButton dark={dark} />
      </div>
    </>
  );
}

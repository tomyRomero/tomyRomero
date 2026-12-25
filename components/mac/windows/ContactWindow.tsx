'use client';
import { useRef, useState } from 'react';
import Image from 'next/image';
import { T } from '../tokens';
import { ME, profilePhoto } from '@/constants';
import { LinkedInLetters, GitHubIcon } from '../Icons';
import { requestResume } from '../ResumeDialog';
import { copyText } from '@/components/copyText';
import { visit } from '@/components/visit';
import { Toolbar, TOOLBAR_H, DocIcon, Envelope, SendIcon } from '../Native';
import s from './contact.module.css';

// Send opens the visitor's mail app with the draft filled in (mailto)

const SUBJECT = 'Hello from your portfolio';
const TOPICS = ['.NET and SQL Server', 'React', 'One of your projects'];

const Mark = ({ from, to, children }: { from: string; to: string; children: React.ReactNode }) => (
  <span className={s.mark} style={{ background: `linear-gradient(${from}, ${to})` }}>{children}</span>
);

export default function ContactWindow({ dark }: { dark: boolean }) {
  const tk = T(dark);
  const [copied, setCopied] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState(visit.draft);
  const emailRef = useRef<HTMLSpanElement>(null);
  const message = useRef<HTMLTextAreaElement>(null);

  const copyEmail = () => {
    copyText(ME.email, emailRef.current).then(ok => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };
  const pickTopic = (topic: string) => {
    const on = subject !== topic;
    setSubject(on ? topic : '');
    if (on) message.current?.focus({ preventScroll: true });
  };
  const send = () => {
    const q = `subject=${encodeURIComponent(subject.trim() || SUBJECT)}${body.trim() ? `&body=${encodeURIComponent(body)}` : ''}`;
    visit.draft = '';
    window.location.href = `mailto:${ME.email}?${q}`;
  };

  const vars = {
    '--glass': tk.sidebar, '--pane': tk.pane, '--fill': tk.fill, '--sep': tk.sep, '--line': tk.sidebarLine,
    '--soft': tk.label2, '--accent': tk.accent, '--chip': tk.accentBg, '--solid': tk.select,
    '--ring': dark ? 'rgba(255,255,255,.2)' : '#fff',
    '--box': dark ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.76)',
    '--boxOver': dark ? 'rgba(255,255,255,.13)' : '#fff',
    '--edge': dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)',
    '--shine': dark ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.5)',
  } as React.CSSProperties;

  return (
    <div className={s.root} style={{ color: tk.label, ...vars }}>
      <aside className={s.card} aria-label="Contact card" data-drag="">
        <div style={{ height: TOOLBAR_H, flexShrink: 0 }} />
        <div className={s.photo}>
          <Image src={profilePhoto} alt="Tomy Romero" fill sizes="150px" />
        </div>
        <h2>{ME.name}</h2>
        <p>
          <span>{ME.title}</span>
          <span>{ME.location}</span>
          <span ref={emailRef} className={s.email} data-no-drag="">{ME.email}</span>
        </p>
        <div className={s.ways}>
          <button className={s.way} onClick={copyEmail}>
            <Mark from="#4fb0ff" to="#0a6be6"><Envelope /></Mark>
            <span><b>Email</b><small>{copied ? 'Copied' : 'Copy address'}</small></span>
          </button>
          <button className={s.way} onClick={requestResume}>
            <Mark from="#ff7b6b" to="#de2f36"><DocIcon /></Mark>
            <span><b>Resume</b><small>Download PDF</small></span>
          </button>
          <a className={s.way} href={ME.linkedin} target="_blank" rel="noopener noreferrer">
            <Mark from="#1b86dc" to="#0a5cb0"><LinkedInLetters /></Mark>
            <span><b>LinkedIn</b><small>{ME.name}</small></span>
          </a>
          <a className={s.way} href={ME.github} target="_blank" rel="noopener noreferrer">
            <Mark from="#444b57" to="#15181d"><GitHubIcon /></Mark>
            <span><b>GitHub</b><small>{ME.github.split('/').pop()}</small></span>
          </a>
        </div>
      </aside>

      <form className={s.sheet} aria-label="New message" onSubmit={e => { e.preventDefault(); send(); }}>
        <Toolbar style={{ padding: '0 24px' }}><h2>New Message</h2></Toolbar>
        <div className={s.field}>
          <span>To:</span>
          <span className={s.to} title={ME.email}>
            <span><Image src={profilePhoto} alt="" fill sizes="26px" /></span>
            {ME.name}
          </span>
        </div>
        <label className={s.field}>
          <span>Subject:</span>
          <input value={subject} onChange={e => setSubject(e.target.value)} placeholder={SUBJECT} />
        </label>
        <div className={s.topics} role="group" aria-label="Subject ideas">
          {TOPICS.map(topic => (
            <button key={topic} type="button" aria-pressed={subject === topic} onClick={() => pickTopic(topic)}>{topic}</button>
          ))}
        </div>
        <textarea ref={message} value={body} onChange={e => { setBody(e.target.value); visit.draft = e.target.value.trim(); }} placeholder="Write in English or Spanish" aria-label="Message" />
        <div className={s.foot}>
          <span>Opens in your mail app, ready to send</span>
          <button type="submit" className={s.send}><SendIcon s={17} />Open email draft</button>
        </div>
      </form>
    </div>
  );
}

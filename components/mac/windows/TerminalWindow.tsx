'use client';
import { useEffect, useRef, useState } from 'react';
import { ME, projects, experiences, skills, education, certifications, coreStack } from '@/constants';
import { Toolbar } from '../Native';
import { requestResume } from '../ResumeDialog';
import { requestProjectDetail } from './windowBus';
import { WALLPAPERS, type WallpaperVariant } from '../wallpaperList';

type Row = Record<string, string>;
type TableResult = { cols: string[]; rows: Row[]; ms: string };

const TABLES: Record<string, Row[]> = {
  projects: projects.map(p => ({
    title:      p.title,
    platform:   p.platform,
    year:       p.year,
    tagline:    p.tagline,
    tech_stack: p.techStack,
  })),
  experience: experiences.map(e => ({
    title:    e.title,
    company:  e.company,
    date:     e.date,
    location: e.location,
    current:  e.end ? 'false' : 'true',
  })),
  skills: Object.entries(skills).flatMap(([category, list]) =>
    list.map(name => ({ name, category })),
  ),
  certifications: certifications.map(c => ({
    name:          c.name,
    issuer:        c.issuer,
    issued:        c.issued,
    credential_id: c.credentialId ?? 'n/a',
  })),
  education: education.map(e => ({
    institution: e.institution,
    degree:      e.degree,
    field:       e.field,
    years:       e.years,
    location:    e.location,
  })),
};

const QUICK = [
  'neofetch',
  'SHOW TABLES;',
  'SELECT * FROM projects;',
  "SELECT name FROM skills WHERE category = 'Backend';",
  'open sketch',
];

const ALL_CMDS = [
  'help', 'whoami', 'about', 'ls', 'cat', 'projects', 'experience', 'skills',
  'education', 'certs', 'contact', 'neofetch', 'open', 'theme', 'wallpaper',
  'clear', 'SHOW TABLES;', 'SELECT * FROM projects;',
];

const SWATCHES = ['#ff5f57', '#ff9f0a', '#ffd60a', '#30d158', '#64d2ff', '#0a84ff', '#bf5af2', '#e6edf3'];

function runSql(raw: string): { table?: TableResult; text?: string; err?: boolean } {
  const t0 = performance.now();
  const done = (cols: string[], rows: Row[]): { table: TableResult } => ({
    table: { cols, rows, ms: Math.max(0.1, performance.now() - t0).toFixed(1) },
  });

  const q = raw.trim().replace(/;+$/, '').trim();
  if (/^show\s+tables$/i.test(q)) {
    return done(
      ['table_name', 'rows'],
      Object.entries(TABLES).map(([table_name, r]) => ({ table_name, rows: String(r.length) })),
    );
  }
  const desc = q.match(/^(?:desc|describe)\s+([a-z_]+)$/i);
  if (desc) {
    const name = desc[1].toLowerCase();
    const rows = TABLES[name];
    if (!rows) return { text: `Unknown table '${name}'. Run SHOW TABLES; to list tables.`, err: true };
    const cols = Object.keys(rows[0] ?? {});
    return done(['column', 'type'], cols.map(column => ({ column, type: 'NVARCHAR' })));
  }

  const m = q.match(
    /^select\s+(.+?)\s+from\s+([a-z_]+)(?:\s+where\s+([a-z_]+)\s*(=|!=|like)\s*(?:'([^']*)'|"([^"]*)"|(\S+)))?(?:\s+order\s+by\s+([a-z_]+)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?$/i,
  );
  if (!m) {
    return {
      text: "Syntax error. Try:\n  SHOW TABLES;\n  SELECT * FROM projects;\n  SELECT name FROM skills WHERE category = 'Backend';",
      err: true,
    };
  }

  const [, colExpr, tblRaw, wColRaw, wOpRaw, wVal1, wVal2, wVal3, ordColRaw, ordDirRaw, limRaw] = m;
  const tbl = tblRaw.toLowerCase();
  const source = TABLES[tbl];
  if (!source) return { text: `Unknown table '${tbl}'. Run SHOW TABLES; to list tables.`, err: true };
  const validCols = Object.keys(source[0] ?? {});

  let rows = [...source];
  if (wColRaw && wOpRaw) {
    const col = wColRaw.toLowerCase();
    if (!validCols.includes(col)) return { text: `Unknown column '${col}' in '${tbl}'.`, err: true };
    const val = (wVal1 ?? wVal2 ?? wVal3 ?? '').toLowerCase();
    const op = wOpRaw.toLowerCase();
    rows = rows.filter(r => {
      const cell = (r[col] ?? '').toLowerCase();
      if (op === '=') return cell === val;
      if (op === '!=') return cell !== val;
      const rx = new RegExp('^' + val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$');
      return rx.test(cell);
    });
  }

  if (ordColRaw) {
    const col = ordColRaw.toLowerCase();
    if (!validCols.includes(col)) return { text: `Unknown column '${col}' in '${tbl}'.`, err: true };
    const descOrder = ordDirRaw?.toLowerCase() === 'desc';
    rows.sort((a, b) => (descOrder ? -1 : 1) * (a[col] ?? '').localeCompare(b[col] ?? ''));
  }

  if (limRaw) rows = rows.slice(0, Number(limRaw));

  if (/^count\(\*\)$/i.test(colExpr.trim())) {
    return done(['count'], [{ count: String(rows.length) }]);
  }

  const picked = colExpr.trim() === '*'
    ? validCols
    : colExpr.split(',').map(c => c.trim().toLowerCase()).filter(Boolean);
  for (const c of picked) {
    if (!validCols.includes(c)) return { text: `Unknown column '${c}' in '${tbl}'.`, err: true };
  }
  return done(picked, rows);
}

type Entry = {
  id: number;
  cmd?: string;
  out?: string;
  table?: TableResult;
  neofetch?: { theme: string };
  tone?: 'normal' | 'accent' | 'err';
};

const WELCOME: Entry = {
  id: 0,
  tone: 'accent',
  out: `Last login: portfolio tty0  ·  zsh + sqlite-style SQL\nType 'help' for commands, or run a query like SELECT * FROM projects;`,
};

function PromptLine({ cmd }: { cmd?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, marginBottom: 5 }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0, userSelect: 'none' }}>
        <span style={{ color: '#34d399', fontWeight: 600 }}>tomy</span>
        <span style={{ color: '#60a5fa', fontWeight: 600 }}>~</span>
        <span style={{ color: 'rgba(148,163,184,.72)' }}>%</span>
      </span>
      {cmd && <span style={{ color: '#f8fafc', wordBreak: 'break-word' }}>{cmd}</span>}
    </div>
  );
}

function SqlTable({ table }: { table: TableResult }) {
  return (
    <div style={{ margin: '4px 0 2px' }}>
      <div style={{
        overflowX: 'auto', borderRadius: 8,
        border: '1px solid rgba(255,255,255,.10)',
        background: 'rgba(255,255,255,.025)',
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(255,255,255,.05)', borderBottom: '1px solid rgba(255,255,255,.10)' }}>
              {table.cols.map(col => (
                <th key={col} style={{
                  padding: '6px 10px', fontWeight: 600, color: '#7dd3fc',
                  whiteSpace: 'nowrap', letterSpacing: '.2px',
                }}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.length > 0 ? table.rows.map((r, ri) => (
              <tr key={ri} style={{
                borderTop: ri === 0 ? 'none' : '1px solid rgba(255,255,255,.06)',
                background: ri % 2 === 1 ? 'rgba(255,255,255,.018)' : 'transparent',
              }}>
                {table.cols.map(col => (
                  <td key={col} style={{
                    padding: '6px 10px', color: 'rgba(230,237,243,.9)',
                    maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }} title={r[col] ?? ''}>
                    {r[col] ?? ''}
                  </td>
                ))}
              </tr>
            )) : (
              <tr>
                <td colSpan={table.cols.length} style={{ padding: '10px', color: 'rgba(148,163,184,.75)' }}>
                  (0 rows matched)
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 5, fontSize: 11.5, color: '#34d399', opacity: 0.85 }}>
        {table.rows.length} row{table.rows.length === 1 ? '' : 's'} in {table.ms} ms
      </div>
    </div>
  );
}

function NeofetchView({ theme }: { theme: string }) {
  const rows: [string, string][] = [
    ['Role', ME.title],
    ['Current', `${experiences[0].title} @ ${experiences[0].short}`],
    ['Stack', coreStack.map(c => c.name).join(' · ')],
    ['Location', ME.location],
    ['Education', `B.S. ${education[0].field}, UVI`],
    ['Theme', theme],
  ];
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 50px', alignItems: 'flex-start', padding: '4px 0' }}>
      <pre style={{ margin: 0, lineHeight: 1.2, color: '#60a5fa', fontSize: 11.5, fontFamily: 'inherit' }}>{[
        '████████╗██████╗ ',
        '╚══██╔══╝██╔══██╗',
        '   ██║   ██████╔╝',
        '   ██║   ██╔══██╗',
        '   ██║   ██║  ██║',
        '   ╚═╝   ╚═╝  ╚═╝',
      ].join('\n')}</pre>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, minWidth: 220 }}>
        <div style={{ fontWeight: 700, color: '#34d399' }}>tomy@portfolio</div>
        <div style={{ height: 1, background: 'rgba(255,255,255,.12)', margin: '2px 0 4px' }} />
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: 'flex', gap: 8 }}>
            <span style={{ color: '#7dd3fc', fontWeight: 600, minWidth: 74 }}>{k}:</span>
            <span style={{ color: 'rgba(230,237,243,.92)' }}>{v}</span>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 5, marginTop: 8 }}>
          {SWATCHES.map(c => <span key={c} style={{ width: 14, height: 10, borderRadius: 2, background: c }} />)}
        </div>
      </div>
    </div>
  );
}

export default function TerminalWindow({
  dark,
  setDark,
  setWallpaper,
  onOpen,
  takesKeys,
}: {
  dark: boolean;
  setDark: (v: boolean | ((p: boolean) => boolean)) => void;
  setWallpaper: (w: WallpaperVariant) => void;
  onOpen: (id: string) => void;
  takesKeys: () => boolean;
}) {
  const [entries, setEntries] = useState<Entry[]>(() => [
    WELCOME,
    { id: 1, cmd: 'neofetch', neofetch: { theme: dark ? 'Dark' : 'Light' } },
  ]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const nextId = useRef(2);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [entries]);

  useEffect(() => {
    if (takesKeys()) inputRef.current?.focus({ preventScroll: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const push = (entry: Omit<Entry, 'id'>) => {
    setEntries(prev => [...prev, { ...entry, id: nextId.current++ }]);
  };

  const exec = (raw: string) => {
    const line = raw.trim();
    if (!line) return;
    setHistory(h => [line, ...h.slice(0, 49)]);
    setHistIdx(-1);
    setInput('');

    // SQL statements
    if (/^(select|show|desc|describe)\b/i.test(line)) {
      const res = runSql(line);
      if (res.table) push({ cmd: line, table: res.table });
      else push({ cmd: line, out: res.text, tone: res.err ? 'err' : 'normal' });
      return;
    }

    const [headRaw, ...rest] = line.split(/\s+/);
    const cmd = headRaw.toLowerCase();
    const arg = rest.join(' ').trim();

    switch (cmd) {
      case 'clear':
      case 'cls':
        setEntries([]);
        return;
      case 'help':
        push({
          cmd: line,
          out: [
            'Shell commands',
            '  whoami          basic profile',
            '  about           full bio',
            '  ls / cat <file> browse portfolio files',
            '  projects        list shipped projects',
            '  experience      work history',
            '  skills          grouped tech stack',
            '  education       degree and certifications',
            '  contact         email and links',
            '  neofetch        stack summary',
            '  open <app>      open window (sketch, desk, photos, projects, resume)',
            '  theme [l|d]     switch light or dark mode',
            `  wallpaper <id>  ${WALLPAPERS.map(w => w.id).join(' | ')}`,
            '  clear           clear output',
            '',
            'SQL queries (projects, experience, skills, certifications, education)',
            '  SHOW TABLES;',
            '  DESCRIBE projects;',
            '  SELECT * FROM projects;',
            "  SELECT name FROM skills WHERE category = 'Backend';",
          ].join('\n'),
        });
        return;
      case 'whoami':
        push({ cmd: line, out: `${ME.name} (${ME.title})\n${ME.location} · ${experiences[0].title} at ${experiences[0].company}` });
        return;
      case 'about':
        push({ cmd: line, out: ME.bio });
        return;
      case 'ls':
        push({ cmd: line, out: 'about.txt   projects/   experience.log   skills.json   resume.pdf' });
        return;
      case 'cat': {
        const f = arg.toLowerCase();
        if (f === 'about.txt') { push({ cmd: line, out: ME.bio }); return; }
        if (f === 'experience.log') {
          push({ cmd: line, out: experiences.map(e => `[${e.date}] ${e.title} @ ${e.company} (${e.location})`).join('\n') });
          return;
        }
        if (f === 'skills.json') { push({ cmd: line, out: JSON.stringify(skills, null, 2) }); return; }
        if (f === 'resume.pdf') {
          requestResume();
          push({ cmd: line, out: 'Opening resume download dialog...', tone: 'accent' });
          return;
        }
        push({ cmd: line, out: `cat: ${arg || '(missing file)'}: No such file. Try: ls`, tone: 'err' });
        return;
      }
      case 'projects': {
        const res = runSql('SELECT title, platform, year, tagline FROM projects');
        push({ cmd: line, table: res.table });
        return;
      }
      case 'experience': {
        const res = runSql('SELECT title, company, date, location FROM experience');
        push({ cmd: line, table: res.table });
        return;
      }
      case 'skills':
        push({ cmd: line, out: Object.entries(skills).map(([k, v]) => `${k.padEnd(13)} ${v.join(', ')}`).join('\n') });
        return;
      case 'education':
      case 'certs':
        push({
          cmd: line,
          out: [
            ...education.map(e => `${e.institution} (${e.years})\n  ${e.degree} in ${e.field}`),
            '',
            'Certifications:',
            ...certifications.map(c => `  - ${c.name} (${c.issuer}, ${c.issued})`),
          ].join('\n'),
        });
        return;
      case 'contact':
        push({ cmd: line, out: `Email:    ${ME.email}\nGitHub:   ${ME.github}\nLinkedIn: ${ME.linkedin}\nLocation: ${ME.location}` });
        return;
      case 'neofetch':
        push({ cmd: line, neofetch: { theme: dark ? 'Dark' : 'Light' } });
        return;
      case 'open': {
        const target = arg.toLowerCase();
        const winIds = ['about', 'projects', 'experience', 'skills', 'contact', 'photos', 'weather', 'sketch', 'terminal', 'desk'];
        if (target === 'resume') {
          requestResume();
          push({ cmd: line, out: 'Opened Resume dialog.', tone: 'accent' });
          return;
        }
        if (target === 'paint') {
          onOpen('sketch');
          push({ cmd: line, out: 'Opened Sketch.', tone: 'accent' });
          return;
        }
        if (winIds.includes(target)) {
          onOpen(target);
          push({ cmd: line, out: `Opened ${target}.`, tone: 'accent' });
          return;
        }
        const proj = projects.find(p => p.title.toLowerCase() === target);
        if (proj) {
          requestProjectDetail(proj.title);
          onOpen('projects');
          push({ cmd: line, out: `Opened project ${proj.title}.`, tone: 'accent' });
          return;
        }
        push({ cmd: line, out: `Unknown target '${arg}'. Try: open sketch | open artifyme | open resume`, tone: 'err' });
        return;
      }
      case 'theme': {
        const t = arg.toLowerCase();
        if (t === 'dark' || t === 'd') { setDark(true); push({ cmd: line, out: 'Switched to dark mode.', tone: 'accent' }); }
        else if (t === 'light' || t === 'l') { setDark(false); push({ cmd: line, out: 'Switched to light mode.', tone: 'accent' }); }
        else { setDark(d => !d); push({ cmd: line, out: `Switched to ${dark ? 'light' : 'dark'} mode.`, tone: 'accent' }); }
        return;
      }
      case 'wallpaper': {
        const wp = WALLPAPERS.find(w => w.id === arg.toLowerCase());
        if (!wp) {
          push({ cmd: line, out: `Available wallpapers: ${WALLPAPERS.map(w => w.id).join(', ')}`, tone: 'err' });
          return;
        }
        setWallpaper(wp.id);
        push({ cmd: line, out: `Wallpaper set to ${wp.label}.`, tone: 'accent' });
        return;
      }
      default:
        push({ cmd: line, out: `zsh: command not found: ${cmd}. Type 'help' to list commands.`, tone: 'err' });
    }
  };

  // The Mac's own demo in the home page's tile. A real keystroke takes over.
  const run = useRef(exec);
  run.current = exec;
  const typing = useRef(0);
  useEffect(() => {
    const onType = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      let n = 0;
      const step = () => {
        n++;
        setInput(text.slice(0, n));
        typing.current = window.setTimeout(n < text.length ? step : () => run.current(text), n < text.length ? 38 : 260);
      };
      step();
    };
    window.addEventListener('typeInTerminal', onType);
    return () => { window.removeEventListener('typeInTerminal', onType); clearTimeout(typing.current); };
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    clearTimeout(typing.current);
    if (e.key === 'Enter') {
      exec(input);
    } else if (e.key === 'ArrowUp') {
      if (!history.length) return;
      e.preventDefault();
      const next = Math.min(history.length - 1, histIdx + 1);
      setHistIdx(next);
      setInput(history[next]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx <= 0) { setHistIdx(-1); setInput(''); }
      else { setHistIdx(histIdx - 1); setInput(history[histIdx - 1]); }
    } else if (e.key === 'Tab' && !e.shiftKey) {
      // With nothing to complete, Tab moves on as it does anywhere
      const q = input.trim().toLowerCase();
      const hit = q && ALL_CMDS.find(c => c.toLowerCase().startsWith(q));
      if (!hit || hit === input) return;
      e.preventDefault();
      setInput(hit);
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setEntries([]);
    }
  };

  return (
    <div
      onClick={() => {
        if (!window.getSelection()?.toString()) inputRef.current?.focus({ preventScroll: true });
      }}
      style={{
        flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column',
        background: 'linear-gradient(180deg, #101319 0%, #0b0e13 100%)',
        color: '#e6edf3', fontFamily: 'var(--font-mono), monospace',
      }}
    >
      {/* Native macOS Terminal titlebar */}
      <Toolbar style={{
        padding: '0 14px 0 84px',
        background: '#181b22',
        borderBottom: '1px solid rgba(255,255,255,.08)',
        justifyContent: 'space-between',
      }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 7,
          fontSize: 12.5, fontWeight: 500, color: 'rgba(230,237,243,.80)',
          fontFamily: 'var(--font-sans), sans-serif',
        }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z" />
          </svg>
          tomy · ~ · zsh
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); exec('SHOW TABLES;'); inputRef.current?.focus({ preventScroll: true }); }}
            style={{
              height: 24, padding: '0 9px', borderRadius: 6, fontSize: 11.5, fontWeight: 500,
              fontFamily: 'var(--font-sans), sans-serif', color: 'rgba(230,237,243,.78)',
              background: 'rgba(255,255,255,.07)', border: '1px solid rgba(255,255,255,.07)',
            }}
          >
            SQL Tables
          </button>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); setEntries([WELCOME]); inputRef.current?.focus({ preventScroll: true }); }}
            style={{
              height: 24, padding: '0 9px', borderRadius: 6, fontSize: 11.5, fontWeight: 500,
              fontFamily: 'var(--font-sans), sans-serif', color: 'rgba(230,237,243,.72)',
              background: 'rgba(255,255,255,.06)',
            }}
          >
            Clear
          </button>
        </div>
      </Toolbar>

      {/* Scrollback */}
      <div
        ref={scrollRef}
        style={{
          flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 20px 18px',
          fontSize: 12.8, lineHeight: 1.58, ['--thumb' as string]: 'rgba(255,255,255,.26)',
        }}
      >
        {entries.map(e => (
          <div key={e.id} style={{ marginBottom: 14 }}>
            {e.cmd && <PromptLine cmd={e.cmd} />}
            {e.table && <SqlTable table={e.table} />}
            {e.neofetch && <NeofetchView theme={e.neofetch.theme} />}
            {e.out && (
              <pre style={{
                margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'inherit',
                color: e.tone === 'err' ? '#fda4af' : e.tone === 'accent' ? 'rgba(148,163,184,.92)' : 'rgba(230,237,243,.88)',
              }}>
                {e.out}
              </pre>
            )}
          </div>
        ))}

        {/* Active prompt */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0, userSelect: 'none' }}>
            <span style={{ color: '#34d399', fontWeight: 600 }}>tomy</span>
            <span style={{ color: '#60a5fa', fontWeight: 600 }}>~</span>
            <span style={{ color: 'rgba(148,163,184,.72)' }}>%</span>
          </span>
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            className="terminal-command focus-caret"
            aria-label="Terminal command input"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="help, neofetch, or SELECT * FROM projects;"
            style={{
              flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent',
              color: '#f8fafc', fontSize: 12.8, fontFamily: 'inherit', caretColor: '#34d399',
            }}
          />
        </div>
      </div>

      {/* Subtle command suggestion strip */}
      <div
        onClick={e => e.stopPropagation()}
        style={{
          height: 36, flexShrink: 0, padding: '0 26px 0 14px',
          maskImage: 'linear-gradient(90deg, #000 calc(100% - 26px), transparent)', WebkitMaskImage: 'linear-gradient(90deg, #000 calc(100% - 26px), transparent)',
          borderTop: '1px solid rgba(255,255,255,.07)',
          background: '#13161d', display: 'flex', alignItems: 'center', gap: 6,
          overflowX: 'auto', scrollbarWidth: 'none',
        }}
      >
        {QUICK.map(q => (
          <button
            key={q}
            type="button"
            onClick={() => { exec(q); inputRef.current?.focus({ preventScroll: true }); }}
            style={{
              padding: '3px 8px', borderRadius: 5, flexShrink: 0, fontSize: 11.2,
              background: 'rgba(255,255,255,.045)', color: 'rgba(203,213,225,.82)',
              border: '1px solid rgba(255,255,255,.07)', transition: 'background .12s, color .12s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,.10)'; e.currentTarget.style.color = '#fff'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,.045)'; e.currentTarget.style.color = 'rgba(203,213,225,.82)'; }}
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

const PATHS = {
  download: <path d="M12 4v11m-4.5-4 4.5 4.5 4.5-4.5M5 20h14" />,
  mac:      <><rect x="4" y="5" width="16" height="11" rx="1.8" /><path d="M2 19.5h20" /></>,
  iphone:   <><rect x="6.5" y="2.5" width="11" height="19" rx="3" /><path d="M10.5 5.5h3" /></>,
  ipad:     <><rect x="4.5" y="2.5" width="15" height="19" rx="2.6" /><path d="M10 18.4h4" /></>,
  grow:     <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />,
  close:    <path d="M6 6l12 12M18 6 6 18" />,
  back:     <path d="M15 5l-7 7 7 7" />,
  next:     <path d="M9 5l7 7-7 7" />,
  mail:     <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7.5 8 6 8-6" /></>,
  out:      <path d="M7 17 17 7M9 7h8v8" />,
  copy:     <><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" /></>,
  check:    <path d="m5 12.5 4.5 4.5L19 7.5" />,
  pin:      <><path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.4" /></>,
  moon:     <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  sun:      <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>,
  code:     <><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" /><path d="M9 18c-4.51 2-5-2-7-2" /></>,
  server:   <><rect x="4" y="4.5" width="16" height="6.5" rx="2" /><rect x="4" y="13" width="16" height="6.5" rx="2" /><path d="M7.5 7.75h.01M7.5 16.25h.01" /></>,
  window:   <><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="M3.5 9.5h17" /></>,
  data:     <><ellipse cx="12" cy="6" rx="7" ry="2.8" /><path d="M5 6v12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8" /></>,
  branch:   <><circle cx="7" cy="6" r="2.3" /><circle cx="7" cy="18" r="2.3" /><circle cx="17" cy="9" r="2.3" /><path d="M7 8.3v7.4M17 11.3c0 3-4.5 3-8.2 4.5" /></>,
};

export type IconName = keyof typeof PATHS;

export default function Icon({ name, s = 19, w = 1.9, className }: { name: IconName; s?: number; w?: number; className?: string }) {
  return (
    <svg className={className} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

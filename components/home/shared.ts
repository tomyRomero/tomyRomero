// Runs before paint on every page, so whatever CSS colors is right from the
// start. The Mac's windows are colored in React and follow a moment later.
export const THEME = `(function(){var d=null;try{d=localStorage.getItem('dark')}catch(e){}document.documentElement.dataset.theme=(d===null?matchMedia('(prefers-color-scheme: dark)').matches:d==='true')?'dark':'light'})()`;

// The window's shape, before paint, so the Mac's tile has its final height.
// Stage keeps it current.
export const RATIO = `document.documentElement.style.setProperty('--ratio',innerWidth/innerHeight)`;

// Before paint on a full Back/Forward load; Stage saves the position
export const SCROLL_KEY = 'home-scroll';
export const KEEP_SCROLL = `(function(){var p=document.currentScript.parentElement;try{var n=performance.getEntriesByType('navigation')[0],y=JSON.parse(sessionStorage.getItem('${SCROLL_KEY}')||'{}')['/'];if(n&&n.type==='back_forward'&&y!=null)p.scrollTo({top:y,behavior:'instant'})}catch(e){}})()`;

export const SECTIONS = [
  { id: 'experience', label: 'Experience' },
  { id: 'projects',   label: 'Projects' },
  { id: 'skills',     label: 'Skills' },
  { id: 'contact',    label: 'Contact' },
] as const;

// The two tiles that grow into the Mac and the desk
export const MAC_SCREEN = 'mac-screen';
export const DESK_TILE = 'desk-tile';

// Closes a modal dialog and puts the focus where it came from. Safari counts the
// page as inert until its next layout, and ignores a focus call before that.
export function closeDialog(dialog: HTMLDialogElement, opener?: HTMLElement | null) {
  dialog.close();
  opener?.getBoundingClientRect();
  opener?.focus({ preventScroll: true });
}

// Some embedded browsers deny both clipboard APIs. Leave visible text
// selected, or expose a link that otherwise exists only behind a button.
export async function copyText(text: string, source?: HTMLElement | null): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  if (legacyCopy(text)) return true;
  if (source?.isConnected) {
    const range = document.createRange();
    range.selectNodeContents(source);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  } else if (source === undefined) {
    window.prompt('Copy this text', text);
  }
  return false;
}

function legacyCopy(text: string) {
  const active = document.activeElement as HTMLElement | null;
  const ta = document.createElement('textarea');
  ta.value = text;
  // readonly keeps the iPhone keyboard down; 16px stops it zooming
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:-9999px;font-size:16px';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  ta.remove();
  getSelection()?.removeAllRanges();
  active?.focus({ preventScroll: true });
  return ok;
}

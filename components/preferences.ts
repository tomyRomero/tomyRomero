// Fall back to this tab when browser policy or quota prevents persistence.
const unsaved = new Map<string, string>();

export function readPreference(key: string) {
  if (unsaved.has(key)) return unsaved.get(key)!;
  try { return localStorage.getItem(key); } catch { return null; }
}

export function writePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
}

export function prefersDark() {
  const saved = readPreference('dark');
  return saved === null ? matchMedia('(prefers-color-scheme: dark)').matches : saved === 'true';
}

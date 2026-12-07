import { useEffect } from 'react';

export type ShortcutMap = Record<string, () => void>;

/**
 * Binds single-key shortcuts.
 *
 * Ignores keystrokes aimed at inputs so typing in the debug panel's number
 * fields does not toggle fullscreen, and ignores anything with a modifier so
 * browser shortcuts keep working.
 */
export function useKeyboardShortcuts(map: ShortcutMap): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      const handler = map[e.key.toLowerCase()];
      if (handler) {
        e.preventDefault();
        handler();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [map]);
}

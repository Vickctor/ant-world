import { useEffect } from 'react';

/** Whether the player is typing somewhere, where a letter is a letter and not a shortcut. */
function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * Calls `onKey` when the player presses `key` (a letter, either case) on its own: not while
 * typing in a field, nor with Ctrl, Alt or Cmd held. Null listens to nothing.
 */
export function useKey(key: string, onKey: (() => void) | null): void {
  useEffect(() => {
    if (!onKey) return;
    const wanted = key.toLowerCase();
    const onDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key.toLowerCase() !== wanted || typing(event.target)) return;
      event.preventDefault();
      onKey();
    };
    window.addEventListener('keydown', onDown);
    return () => window.removeEventListener('keydown', onDown);
  }, [key, onKey]);
}

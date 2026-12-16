import { useEffect } from 'react';

/** Whether the player is typing somewhere, where a letter is a letter and not a shortcut. */
function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * A button the player went to with the keyboard: the space bar presses it, and is no shortcut
 * there. One just clicked (`clicked`) keeps the focus too, but does not want the space bar.
 */
function pressing(key: string, target: EventTarget | null, clicked: Element | null): boolean {
  return key === ' ' && target instanceof HTMLButtonElement && target !== clicked;
}

/**
 * Calls `onKey` when the player presses `key` (a letter, either case) on its own: not while
 * typing in a field, nor with Ctrl, Alt or Cmd held. Null listens to nothing.
 */
export function useKey(key: string, onKey: (() => void) | null): void {
  useEffect(() => {
    if (!onKey) return;
    const wanted = key.toLowerCase();
    let clicked: Element | null = null;
    const onPoint = ({ target }: PointerEvent) => {
      clicked = target instanceof Element ? target.closest('button') : null;
    };
    const onDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key.toLowerCase() !== wanted || typing(event.target)) return;
      if (pressing(wanted, event.target, clicked)) return;
      event.preventDefault();
      onKey();
    };
    window.addEventListener('pointerdown', onPoint, true);
    window.addEventListener('keydown', onDown);
    return () => {
      window.removeEventListener('pointerdown', onPoint, true);
      window.removeEventListener('keydown', onDown);
    };
  }, [key, onKey]);
}

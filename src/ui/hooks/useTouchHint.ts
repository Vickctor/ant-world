import { useEffect, useState } from 'react';

/** A hint by the finger: the text and where the finger was (CSS px). */
export interface TouchHint {
  readonly text: string;
  readonly x: number;
  readonly y: number;
}

/** Held this long (ms), a finger asks what the thing is. */
const HOLD_MS = 450;
/** Moved farther than this (px), it scrolls or drags instead. */
const SLOP_PX = 10;
/** The hint stays this long (ms), or until the next touch. */
const SHOWN_MS = 7_000;

const CONTROLS = 'button, a, input, select, textarea, label, summary, [data-holds]';

/**
 * The hints a mouse gets by hovering (`title`), for a finger (M8-16): a button's is told while it
 * is held, and the button is not pressed then; a tap is enough on what cannot be pressed.
 */
export function useTouchHint(on: boolean): TouchHint | null {
  const [hint, setHint] = useState<TouchHint | null>(null);
  useEffect(() => {
    if (!on) return;
    let asked: TouchHint | null = null;
    let onControl = false;
    let told = false;
    let timer = 0;
    let hiding = 0;
    const show = () => {
      setHint(asked);
      told = true;
      hiding = window.setTimeout(() => setHint(null), SHOWN_MS);
    };
    const down = (event: PointerEvent) => {
      clearTimeout(timer);
      clearTimeout(hiding);
      setHint(null);
      told = false;
      asked = event.pointerType === 'mouse' || !event.isPrimary ? null : hintOf(event);
      if (!asked) return;
      onControl = event.target instanceof Element && event.target.closest(CONTROLS) !== null;
      timer = window.setTimeout(show, HOLD_MS);
    };
    const drop = () => {
      clearTimeout(timer);
      asked = null;
    };
    const move = (event: PointerEvent) => {
      if (asked && Math.hypot(event.clientX - asked.x, event.clientY - asked.y) > SLOP_PX) drop();
    };
    const up = () => {
      clearTimeout(timer);
      if (asked && !onControl && !told) show();
      asked = null;
    };
    const click = (event: MouseEvent) => {
      if (!told || !onControl) return;
      told = false;
      event.preventDefault();
      event.stopPropagation();
    };
    // A long press would open the browser's own menu.
    const menu = (event: Event) => {
      if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
    };
    const listeners = {
      ...{ pointerdown: down, pointermove: move, pointerup: up, pointercancel: drop },
      ...{ click, contextmenu: menu },
    };
    for (const [type, listener] of Object.entries(listeners)) {
      window.addEventListener(type, listener as EventListener, true);
    }
    return () => {
      drop();
      clearTimeout(hiding);
      for (const [type, listener] of Object.entries(listeners)) {
        window.removeEventListener(type, listener as EventListener, true);
      }
    };
  }, [on]);
  return hint;
}

/** What the thing under the finger says of itself; null where it says nothing, or repeats. */
function hintOf({ target, clientX, clientY }: PointerEvent): TouchHint | null {
  if (!(target instanceof Element) || target.closest('[data-holds]')) return null;
  const text = target.closest('[title]')?.getAttribute('title');
  return text ? { text, x: clientX, y: clientY } : null;
}

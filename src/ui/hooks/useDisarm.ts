import type { DigController } from '@application/controllers/DigController';
import { useEffect } from 'react';

/** While the chamber tool is `armed`, Esc puts it away, before any card's own Esc. */
export function useDisarm(armed: boolean, controller: Pick<DigController, 'arm'>): void {
  useEffect(() => {
    if (!armed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      controller.arm(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [armed, controller]);
}

import { useEffect, useState } from 'react';

/**
 * Whether something that is `on` should still be drawn: right away when it comes on, and for
 * `ms` more after it goes off, so it can slide away before it is gone.
 */
export function useLingering(on: boolean, ms: number): boolean {
  const [lingering, setLingering] = useState(on);
  useEffect(() => {
    if (on) {
      setLingering(true);
      return;
    }
    const timer = setTimeout(() => setLingering(false), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
  return on || lingering;
}

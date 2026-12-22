import { useEffect, useState } from 'react';

/** How long the selection panel shows why a mark was refused (real ms). */
export const REJECTION_SHOW_MS = 8_000;

/**
 * A value for a while after it came, then null (ADR-0105): a refused mark's reason may not
 * cover the selection panel's cards for good. The same value counts as new after a null.
 */
export function useBriefly<T>(value: T | null, ms: number): T | null {
  const [over, setOver] = useState<T | null>(null);
  useEffect(() => {
    setOver(null);
    if (value === null) return;
    const timer = setTimeout(() => setOver(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return value !== null && over === value ? null : value;
}

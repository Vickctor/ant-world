import { vi } from 'vitest';

/** Modules imported after this see the page opened with `?look=film` (ADR-0173). */
export function openInFilmLook(): void {
  vi.resetModules();
  vi.stubGlobal('location', { search: '?debug&look=film' });
}

/** Back to the usual look for the modules imported next. */
export function closeFilmLook(): void {
  vi.unstubAllGlobals();
  vi.resetModules();
}

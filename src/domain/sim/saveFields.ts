const TWO_POW_32 = 0x1_0000_0000;

/** A save that does not match the current schema; `path` names the offending field. */
export class SaveFormatError extends Error {
  readonly path: string;

  constructor(path: string, problem: string) {
    super(`${path}: ${problem}`);
    this.name = 'SaveFormatError';
    this.path = path;
  }
}

/** The save parser's field checks (M2-02b): each names the offending field when it refuses. */
export function finiteInteger(raw: unknown, path: string): number {
  if (!Number.isInteger(raw)) throw new SaveFormatError(path, 'must be a whole number');
  return raw as number;
}

export function list(raw: unknown, path: string): unknown[] {
  if (!Array.isArray(raw)) throw new SaveFormatError(path, 'must be a list');
  return raw;
}

export function finite(raw: unknown, path: string): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new SaveFormatError(path, 'must be a finite number');
  }
  return raw;
}

export function record(raw: unknown, path: string): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new SaveFormatError(path, 'must be an object');
  }
  return raw as Record<string, unknown>;
}

export function nonNegative(raw: unknown, path: string): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
    throw new SaveFormatError(path, 'must be a finite, non-negative number');
  }
  return raw;
}

export function nonNegativeInteger(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) < 0) {
    throw new SaveFormatError(path, 'must be a non-negative integer');
  }
  return raw as number;
}

export function positiveInteger(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) <= 0) {
    throw new SaveFormatError(path, 'must be a positive integer');
  }
  return raw as number;
}

export function uint32(raw: unknown, path: string): number {
  if (!Number.isInteger(raw) || (raw as number) < 0 || (raw as number) >= TWO_POW_32) {
    throw new SaveFormatError(path, 'must be a 32-bit unsigned integer');
  }
  return raw as number;
}

export function flag(raw: unknown, path: string): boolean {
  if (typeof raw !== 'boolean') throw new SaveFormatError(path, 'must be true or false');
  return raw;
}

/** A share: a number from 0 to 1. */
export function share(raw: unknown, path: string): number {
  const value = nonNegative(raw, path);
  if (value > 1) throw new SaveFormatError(path, 'must be at most 1');
  return value;
}

/** One of `values`, the names a list of the model knows. */
export function oneOf<T extends string>(raw: unknown, values: readonly T[], path: string): T {
  if (!values.includes(raw as T)) {
    throw new SaveFormatError(path, `unknown value ${String(raw)}`);
  }
  return raw as T;
}

/**
 * `next` with every part that says the same as in `previous` replaced by the previous part, or
 * `previous` itself when all of it does. So a view model built anew at every refresh re-renders
 * only what really changed. Looks into plain objects and arrays; anything else (a typed array, a
 * map, a class) is the same only if it is the same object.
 */
export function keepSame<T extends object>(previous: T, next: T): T {
  if (sameData(previous, next)) return previous;
  if (!isPlain(previous) || !isPlain(next) || Array.isArray(next)) return next;
  const kept: Record<string, unknown> = { ...next };
  for (const key of Object.keys(kept)) {
    if (sameData(previous[key], kept[key])) kept[key] = previous[key];
  }
  return kept as T;
}

function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, k) => sameData(item, b[k]));
  }
  if (!isPlain(a) || !isPlain(b)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && sameData(a[key], b[key]))
  );
}

function isPlain(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype
  );
}

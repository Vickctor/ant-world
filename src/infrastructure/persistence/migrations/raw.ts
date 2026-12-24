/** A saved object as it was read, of any schema: nothing about it is known yet. */
export type Raw = Record<string, unknown>;

export const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null;

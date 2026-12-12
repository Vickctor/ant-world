import { hu } from './hu';

type Leaves<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` : Leaves<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

/** Every valid message key, e.g. `'hud.colonyDay'`. A typo is a compile error. */
export type MessageKey = Leaves<typeof hu>;

export type MessageParams = Readonly<Record<string, string | number>>;

const messages = flatten(hu);

/** The Hungarian text for `key`, with `{placeholders}` filled from `params`. */
export function t(key: MessageKey, params?: MessageParams): string {
  const template = messages.get(key) ?? key;
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

function flatten(tree: object, prefix = '', out = new Map<string, string>()): Map<string, string> {
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === 'string') {
      out.set(`${prefix}${key}`, value);
    } else if (typeof value === 'object' && value !== null) {
      flatten(value, `${prefix}${key}.`, out);
    }
  }
  return out;
}

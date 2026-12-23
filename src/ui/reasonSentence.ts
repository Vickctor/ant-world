import type { AntReason } from '@application/presenters/antReason';
import { formatInteger } from './i18n/format';
import { t } from './i18n/t';

/** The one sentence of why (M10-12). */
export function reasonSentence(reason: AntReason): string {
  if (reason.code !== 'rule') return t(`reasons.${reason.code}`);
  const count = formatInteger(reason.count);
  return t('reasons.rule', { count, when: t(`rules.when.${reason.when}`) });
}

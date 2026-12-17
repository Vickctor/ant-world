import type { EntranceViewModel } from '@application/presenters/EntrancePresenter';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';

/** The rescue button's tooltip (MS-07b, ADR-0075): where the young would go. */
export function rescueHint({ rescueTo }: EntranceViewModel): string {
  if (!rescueTo) return t('rescue.startHint');
  const where = t(`rescue.to.${rescueTo.purpose}`);
  return `${t('rescue.startHint')} ${t(rescueTo.safe ? 'rescue.where' : 'rescue.whereShallow', { where })}`;
}

/** While the young are carried down, or wait below: how far, and until when. */
export function rescueText({ rescue, rescueTo }: EntranceViewModel): string {
  if (!rescue) return '';
  const where = rescueTo ? t(`rescue.to.${rescueTo.purpose}`) : '';
  const first = rescue.byColony ? 'rescue.state.byColony' : 'rescue.state.carrying';
  const head =
    rescue.left > 0
      ? t(first, { where, count: formatInteger(rescue.left) })
      : t('rescue.state.down', { where });
  const tail =
    rescue.minutesLeft === null
      ? t('rescue.state.whileRain')
      : t('rescue.state.back', { minutes: formatInteger(rescue.minutesLeft) });
  return `${head} ${tail}`;
}

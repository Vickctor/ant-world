import type { NeedMeter } from '@application/presenters/HudPresenter';
import { formatDecimal, formatInteger, formatRoughDuration, formatSpan } from '../../i18n/format';
import { t } from '../../i18n/t';

/** How long a store lasts, as a sentence for the tooltip. */
function leftSentence({ kind, minutesLeft }: NeedMeter): string {
  if (minutesLeft === null) return t('hud.needNotUsed');
  if (minutesLeft < 1) return t('hud.needLeftSoon');
  const time = formatRoughDuration(minutesLeft);
  return kind === 'water' ? t('hud.needLeftWater', { time }) : t('hud.needLeft', { time });
}

/** The meter's tooltip: its level, its store and how long it lasts. */
export function needHint(need: NeedMeter): string {
  const name = t(`hud.need.${need.kind}`);
  const level = formatInteger(need.level);
  const status = t(`hud.needStatus.${need.status}`);
  if (need.kind === 'humidity') {
    return need.level === 0
      ? t('hud.humidityEmpty', { need: name })
      : t('hud.humidityHint', { need: name, level, status });
  }
  if (need.kind === 'cleanliness') {
    if (need.level === 0) return t('hud.cleanlinessEmpty', { need: name });
    if (need.wasteTenthsMg === 0) return t('hud.cleanlinessClean', { need: name, level });
    const waste = formatDecimal(need.wasteTenthsMg / 10);
    return t('hud.cleanlinessHint', { need: name, level, waste });
  }
  return need.level === 0
    ? t('hud.needEmpty', { need: name })
    : t('hud.needHint', {
        ...{ need: name, level, status, left: leftSentence(need) },
        mg: formatInteger(need.storeMg ?? 0),
      });
}

/** The meter's last column, in a word or two: how long, or how clean. */
export function needLeft(need: NeedMeter): string {
  if (need.kind === 'humidity') return t(`hud.needStatus.${need.status}`);
  if (need.kind === 'cleanliness') {
    return need.wasteTenthsMg === 0
      ? t('layout.console.clean')
      : t('layout.console.waste', { waste: formatDecimal(need.wasteTenthsMg / 10) });
  }
  if (need.minutesLeft === null) return t('layout.console.notUsed');
  if (need.minutesLeft < 1) return t('layout.console.soon');
  // One unit will do here; the explanation has the exact time.
  return formatSpan(need.minutesLeft);
}

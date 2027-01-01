import { isStored, type NestChamber, type NestGauge } from '@application/presenters/nestOverview';
import { formatDecimal, formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';

/** From this much of its room on (%) a chamber is told to be full: the rest is rounding. */
const FULL_PERCENT = 99;

type Held = Pick<NestChamber, 'kind' | 'gauges' | 'restRoom' | 'wasteMg'>;

/** What a chamber holds: "12%", "cukor 90 mg, tele", or that it is empty. */
export function heldIn({ kind, gauges, restRoom, wasteMg }: Held): string {
  if (restRoom !== null) return t('nest.restRoom', { count: formatInteger(restRoom) });
  if (wasteMg !== null) return t('nest.wasteMg', { mg: formatDecimal(wasteMg) });
  if (kind === 'hollow') return t('nest.hollow');
  if (kind === 'queen') return t('nest.queens');
  if (gauges.length === 0) return t('nest.resting');
  const held = gauges.filter(({ used }) => used > 0);
  if (held.length === 0) return t('nest.empty');
  return held.map((gauge) => gaugeText(gauge, held.length > 1)).join(' · ');
}

/** `named`: beside others, so it says of what it is. */
function gaugeText({ kind, used, percent }: NestGauge, named: boolean): string {
  const name = t(`nest.gauge.${kind}`).toLowerCase();
  if (isStored(kind)) {
    return t(percent >= FULL_PERCENT ? 'nest.heldFull' : 'nest.held', {
      name,
      mg: formatInteger(used),
    });
  }
  const share = t('nest.percent', { percent: formatInteger(percent) });
  return named ? `${name} ${share}` : share;
}

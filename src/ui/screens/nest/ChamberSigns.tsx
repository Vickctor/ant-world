import type { ChamberSigns as SignPlaces } from '@application/ChamberSigns';
import type { NestViewModel } from '@application/presenters/NestPresenter';
import { isStored, type NestChamber } from '@application/presenters/nestOverview';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import type { ScreenAnchor } from '@application/ScreenAnchor';
import { useEffect, useRef } from 'react';
import { useViewModel } from '../../hooks/useViewModel';
import { formatInteger } from '../../i18n/format';
import { t } from '../../i18n/t';
import { CommandGlyph } from '../console/CommandGlyph';
import styles from './ChamberSigns.module.css';
import { CHAMBER_ICONS } from './chamberIcons';

export interface ChamberSignsProps {
  readonly overview: ViewModelSource<NestViewModel>;
  readonly signs: SignPlaces;
}

/**
 * The signs over the nest's chambers (M8-22, ADR-0168): what each is for and how full it is. Only
 * the open chamber has one, unless the player asked for all of them on the nest's page. The scene moves them; clicks go through them to the scene, which knows whose sign it is.
 */
export function ChamberSigns({ overview, signs }: ChamberSignsProps) {
  const { groups, opened, allSigns } = useViewModel(overview);
  return groups
    .flatMap(({ chambers }) => chambers)
    .filter(({ id }) => allSigns || id === opened)
    .map((chamber) => (
      <Sign
        key={chamber.id}
        chamber={chamber}
        anchor={signs.of(chamber.id)}
        open={chamber.id === opened}
      />
    ));
}

function Sign(props: { chamber: NestChamber; anchor: ScreenAnchor; open: boolean }) {
  const { chamber, anchor, open } = props;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      anchor.attach((x, y, visible) => {
        const sign = ref.current;
        if (!sign) return;
        sign.style.visibility = visible ? 'visible' : 'hidden';
        if (visible) sign.style.translate = `${x}px ${y}px`;
      }),
    [anchor],
  );
  return (
    <div ref={ref} className={styles.sign}>
      <div
        className={styles.badge}
        data-testid={`chamber-sign-${chamber.id}`}
        data-kind={chamber.kind}
        data-state={chamber.state}
        data-open={open || undefined}
      >
        <CommandGlyph icon={CHAMBER_ICONS[chamber.kind]} size={16} />
        {chamber.queen && chamber.kind !== 'queen' && <CommandGlyph icon="queen" size={14} />}
        {chamber.gauges.length > 0 && (
          <span className={styles.gauges}>
            {chamber.gauges.map(({ kind, used, percent, state }) => (
              <span key={kind} className={styles.gauge} data-gauge={kind} data-state={state}>
                {isStored(kind)
                  ? t('nest.storedMg', { mg: formatInteger(used) })
                  : t('nest.percent', { percent: formatInteger(percent) })}
              </span>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

import type { ChamberController } from '@application/controllers/ChamberController';
import type { ChamberCardModel, ChamberViewModel } from '@application/presenters/ChamberPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { useKey } from '../hooks/useKey';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import styles from './ChamberCard.module.css';
import { DigMarkCard } from './DigMarkCard';

export interface ChamberCardProps {
  readonly card: ViewModelSource<ChamberViewModel>;
  readonly controller: ChamberController;
}

/**
 * A nest chamber's card (M3-02c, ADR-0056), opened by a click on it in the slice: what it is
 * for, how full it is, how moist and warm; a marked one's shows how its digging gets on. Esc or the close mark closes it.
 */
export function ChamberCard({ card: source, controller }: ChamberCardProps) {
  const { card, mark } = useViewModel(source);
  const close = useCallback(() => controller.close(), [controller]);
  useKey('Escape', card || mark ? close : null);
  if (mark) {
    return <DigMarkCard mark={mark} onRemove={() => controller.removeMark()} onClose={close} />;
  }
  if (!card) return null;
  const kind = card.sunny ? 'sun' : card.use;
  return (
    <section
      className={styles.card}
      aria-label={t('chamber.label')}
      data-testid="chamber-card"
      data-use={kind}
      data-state={card.state}
    >
      <button
        type="button"
        className={styles.close}
        aria-label={t('chamber.close')}
        title={t('chamber.close')}
        onClick={close}
      >
        ×
      </button>
      <h2 className={styles.name}>{t(`chamber.name.${kind}`)}</h2>
      <p className={styles.about}>
        {t(`chamber.about.${kind}`)} {card.queen && t('chamber.queen')}{' '}
        {card.winter && <span data-testid="chamber-card-winter">{t('chamber.winter')}</span>}
      </p>
      <dl className={styles.facts}>
        <Contents card={card} />
        {card.winter && (
          <Fact
            name={t('chamber.wintering')}
            value={t('chamber.used', {
              used: formatInteger(card.winter.ants),
              room: formatInteger(card.winter.room),
            })}
            share={card.winter.ants / Math.max(1, card.winter.room)}
          />
        )}
        {card.moisturePercent !== null && (
          <Fact
            name={t('chamber.moisture')}
            value={t('chamber.percent', { percent: formatInteger(card.moisturePercent) })}
          />
        )}
        {card.tempC !== null && (
          <Fact
            name={t('chamber.temp')}
            value={t('chamber.degrees', { degrees: formatInteger(card.tempC) })}
          />
        )}
        <Fact
          name={t('chamber.depth')}
          value={t('chamber.cm', { cm: formatInteger(card.depthCm) })}
        />
      </dl>
      {card.winter && card.winter.ants > card.winter.room && (
        <p className={styles.state} data-testid="chamber-card-winter-crowded">
          {t('chamber.winterCrowded')}
        </p>
      )}
      {card.mouldy && (
        <p className={styles.state} data-testid="chamber-card-mould">
          {t('chamber.mouldy')}
        </p>
      )}
      {card.pickable && <WinterPick chosen={card.chosen} controller={controller} />}
      {(card.use === 'brood' || card.use === 'store' || card.use === 'founding') && (
        <p className={styles.state} data-testid="chamber-card-state">
          {t(`chamber.state.${card.use}.${card.state}`)}
        </p>
      )}
    </section>
  );
}

/** Has the colony winter in this chamber, or in the warmest one again (M10-02). */
function WinterPick(props: { readonly chosen: boolean; readonly controller: ChamberController }) {
  const { chosen, controller } = props;
  return (
    <button
      type="button"
      className={styles.pick}
      aria-pressed={chosen}
      data-testid="chamber-card-pick-winter"
      onClick={() => controller.pickWinter(!chosen)}
    >
      {t(chosen ? 'chamber.unpickWinter' : 'chamber.pickWinter')}
    </button>
  );
}

/** What lies in the chamber, against what fits: young, food, or both (M3-04). */
function Contents({ card }: { readonly card: ChamberCardModel }) {
  return (
    <>
      <Young card={card} />
      <Food card={card} />
      <Materials card={card} />
    </>
  );
}

function Young({ card }: { readonly card: ChamberCardModel }) {
  const { young } = card;
  if (young) {
    const used = young.egg + young.larva + young.pupa;
    return (
      <>
        <Fact
          name={t('chamber.young')}
          value={t('chamber.used', { used: formatInteger(used), room: formatInteger(young.room) })}
          share={used / young.room}
        />
        <dd className={styles.stages}>
          {t('chamber.stages', {
            egg: formatInteger(young.egg),
            larva: formatInteger(young.larva),
            pupa: formatInteger(young.pupa),
          })}
        </dd>
      </>
    );
  }
  return null;
}

function Food({ card }: { readonly card: ChamberCardModel }) {
  const { food } = card;
  if (!food) return null;
  const mg = (used: number, room: number) =>
    t('chamber.mg', { used: formatInteger(used), room: formatInteger(room) });
  return (
    <>
      <Fact
        name={t('chamber.sugar')}
        value={mg(food.sugarMg, food.sugarRoomMg)}
        share={food.sugarMg / food.sugarRoomMg}
      />
      <Fact
        name={t('chamber.protein')}
        value={mg(food.proteinMg, food.proteinRoomMg)}
        share={food.proteinMg / food.proteinRoomMg}
      />
    </>
  );
}

/** A treasury's rare materials (M5-05a): each kind, then all of them against the room. */
function Materials({ card }: { readonly card: ChamberCardModel }) {
  const { treasury } = card;
  if (!treasury) return null;
  const { resinMg, needlesMg, violetSeedMg, chitinMg, roomMg } = treasury;
  const used = resinMg + needlesMg + violetSeedMg + chitinMg;
  const amount = (mg: number) => t('chamber.materialMg', { mg: formatDecimal(mg) });
  return (
    <>
      <Fact
        name={t('chamber.treasuryRoom')}
        value={t('chamber.mg', { used: formatInteger(used), room: formatInteger(roomMg) })}
        share={used / roomMg}
      />
      <Fact name={t('nature.food.name.resin')} value={amount(resinMg)} />
      <Fact name={t('nature.food.name.needles')} value={amount(needlesMg)} />
      <Fact name={t('nature.food.name.violetSeed')} value={amount(violetSeedMg)} />
      <Fact name={t('nature.food.name.chitin')} value={amount(chitinMg)} />
    </>
  );
}

/** A line of the card; `share` (0 … 1) draws a bar under it. */
function Fact(props: { readonly name: string; readonly value: string; readonly share?: number }) {
  const { name, value, share } = props;
  return (
    <div className={styles.fact}>
      <dt>{name}</dt>
      <dd>{value}</dd>
      {share !== undefined && (
        <span className={styles.bar} aria-hidden="true">
          <span style={{ width: `${Math.min(100, Math.round(share * 100))}%` }} />
        </span>
      )}
    </div>
  );
}

import type { ChamberController } from '@application/controllers/ChamberController';
import type {
  ChamberCardModel,
  ChamberViewModel,
  MouldCause,
} from '@application/presenters/ChamberPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { useCallback } from 'react';
import { Fact, InfoCard } from '../components/InfoCard';
import styles from '../components/InfoCard.module.css';
import { useViewModel } from '../hooks/useViewModel';
import { formatDecimal, formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { ChamberTurnPick } from './ChamberTurnPick';
import { DigMarkCard } from './DigMarkCard';
import { StoreKeepsPick } from './StoreKeepsPick';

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
  if (mark) {
    return <DigMarkCard mark={mark} onRemove={() => controller.removeMark()} onClose={close} />;
  }
  if (!card) return null;
  const kind = card.sunny ? 'sun' : card.use;
  return (
    <InfoCard
      // Another chamber's card begins at its top.
      key={card.id}
      label={t('chamber.label')}
      testId="chamber-card"
      data={{ 'data-use': kind, 'data-state': card.state }}
      title={t(`chamber.name.${kind}`)}
      onClose={close}
    >
      <p className={styles.about}>
        {t(`chamber.about.${kind}`)} {card.queen && t('chamber.queen')}{' '}
        {card.winter && <span data-testid="chamber-card-winter">{t('chamber.winter')}</span>}
      </p>
      {card.mould && <Mould mould={card.mould} />}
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
        {card.restRoom !== null && (
          <Fact
            name={t('chamber.restRoom')}
            value={t('chamber.ants', { count: formatInteger(card.restRoom) })}
          />
        )}
        {card.wasteMg !== null && (
          <Fact
            name={t('chamber.waste')}
            value={t('chamber.materialMg', { mg: formatDecimal(card.wasteMg) })}
          />
        )}
      </dl>
      {card.winter && card.winter.ants > card.winter.room && (
        <p className={styles.state} data-testid="chamber-card-winter-crowded">
          {t('chamber.winterCrowded')}
        </p>
      )}
      <StoreKeepsPick card={card} controller={controller} />
      <ChamberTurnPick card={card} controller={controller} />
      {card.pickable && <WinterPick chosen={card.chosen} controller={controller} />}
      <State card={card} />
      <Surroundings card={card} />
    </InfoCard>
  );
}

/** The soil round the chamber: below the choices, as it only explains. */
function Surroundings({ card }: { readonly card: ChamberCardModel }) {
  return (
    <dl className={styles.facts}>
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
  );
}

/** How full the chamber is, and whether what is to leave it has nowhere to go. */
function State({ card }: { readonly card: ChamberCardModel }) {
  const { use, state, turning, stuck } = card;
  if (stuck) {
    return (
      <p className={styles.state} data-testid="chamber-card-stuck">
        {t('chamber.stuck')}
      </p>
    );
  }
  if (turning || (use !== 'brood' && use !== 'store' && use !== 'founding')) return null;
  return (
    <p className={styles.state} data-testid="chamber-card-state">
      {state === 'plenty' ? t('chamber.state.plenty') : t(`chamber.state.${use}.${state}`)}
    </p>
  );
}

/** Why mould grows in the nest, and what helps against it (M10-03). */
function Mould({ mould }: { readonly mould: MouldCause }) {
  const { wet, waste } = mould;
  const from = formatInteger(mould.wetFromPercent);
  return (
    <p className={styles.state} data-testid="chamber-card-mould">
      {wet &&
        t(wet.here ? 'chamber.mould.wetHere' : 'chamber.mould.wetOther', {
          name: t(`chamber.name.${wet.sunny ? 'sun' : wet.use}`),
          cm: formatInteger(wet.depthCm),
          percent: formatInteger(wet.percent),
          from,
        })}{' '}
      {waste &&
        t('chamber.mould.waste', {
          waste: formatInteger(waste.mg),
          from: formatInteger(waste.fromMg),
        })}
      {!wet && !waste && t('chamber.mould.left')}
    </p>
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
          share={used / Math.max(1, young.room)}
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
  const { food, plan } = card;
  if (!food) return null;
  // In plain mg (M8-27): the one percent of a food is the console's, how long it lasts.
  const stored = (kind: 'sugar' | 'protein', mg: number, room: number, leaving: number) => {
    const used = formatInteger(mg);
    // What the chamber does not keep, or has too much of, is on its way out (M8-25b).
    if (leaving > 0 && mg > 0) return t('chamber.leaving', { used });
    if (plan && plan.keeps !== 'mixed' && plan.keeps !== kind) return t('chamber.noneKept');
    if (mg >= room) return t('chamber.storedFull', { used });
    return t('chamber.stored', { used, left: formatInteger(room - mg) });
  };
  const { sugarMg, sugarRoomMg, sugarLeavingMg } = food;
  const { proteinMg, proteinRoomMg, proteinLeavingMg } = food;
  return (
    <>
      <Fact
        name={t('chamber.sugar')}
        value={stored('sugar', sugarMg, sugarRoomMg, sugarLeavingMg)}
      />
      <Fact
        name={t('chamber.protein')}
        value={stored('protein', proteinMg, proteinRoomMg, proteinLeavingMg)}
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

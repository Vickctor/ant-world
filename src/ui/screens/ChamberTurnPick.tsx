import type { ChamberController } from '@application/controllers/ChamberController';
import type { ChamberCardModel } from '@application/presenters/ChamberPresenter';
import type { ChamberPurpose } from '@domain/world/Zone';
import { useState } from 'react';
import styles from '../components/InfoCard.module.css';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';

interface ChamberTurnPickProps {
  readonly card: ChamberCardModel;
  readonly controller: ChamberController;
}

/**
 * Making the chamber into another kind (M8-23, ADR-0182): a button opens the kinds it could be;
 * while it is being emptied, what is left in it and a way back.
 */
export function ChamberTurnPick({ card, controller }: ChamberTurnPickProps) {
  const [open, setOpen] = useState(false);
  const { turning, turns, use } = card;
  if (turning) {
    return <Turning card={card} onCancel={() => controller.turnInto(use as ChamberPurpose)} />;
  }
  if (turns.length === 0) return null;
  const pick = (purpose: ChamberPurpose) => {
    setOpen(false);
    controller.turnInto(purpose);
  };
  return (
    <>
      <button
        type="button"
        className={styles.pick}
        aria-expanded={open}
        data-testid="chamber-card-turn"
        onClick={() => setOpen(!open)}
      >
        {t(use === 'hollow' ? 'chamber.turn.openHollow' : 'chamber.turn.open')}
      </button>
      {open && (
        <fieldset className={styles.choice} ref={showAll}>
          <legend>{t(use === 'hollow' ? 'chamber.turn.hintHollow' : 'chamber.turn.hint')}</legend>
          {turns.map(({ purpose, refused }) => (
            <button
              key={purpose}
              type="button"
              className={styles.pick}
              disabled={refused !== null}
              title={refused ? t(`chamber.turn.refused.${refusedKey(refused)}`) : undefined}
              data-testid={`chamber-card-turn-${purpose}`}
              onClick={() => pick(purpose)}
            >
              {t(`chamber.name.${purpose}`)}
            </button>
          ))}
        </fieldset>
      )}
    </>
  );
}

/** The card is short: the kinds it just opened may lie below its edge. */
const showAll = (opened: HTMLElement | null) => opened?.scrollIntoView({ block: 'nearest' });

/** The reasons that can stand in the way here; any other is told in general. */
function refusedKey(refused: string) {
  return refused === 'last-room' || refused === 'rescuing' || refused === 'too-many'
    ? refused
    : 'other';
}

function Turning(props: { readonly card: ChamberCardModel; readonly onCancel: () => void }) {
  const { card, onCancel } = props;
  const { turning, food } = card;
  if (!turning) return null;
  const mg = (food?.sugarLeavingMg ?? 0) + (food?.proteinLeavingMg ?? 0);
  const left = [
    turning.young > 0 && t('chamber.turn.young', { count: formatInteger(turning.young) }),
    mg > 0 && t('chamber.turn.food', { mg: formatInteger(mg) }),
  ].filter(Boolean);
  return (
    <>
      <p className={styles.state} role="status" data-testid="chamber-card-turning">
        {t('chamber.turn.now', { name: t(`chamber.name.${turning.to}`) })}{' '}
        {left.length > 0 && t('chamber.turn.left', { left: left.join(', ') })}
      </p>
      <button
        type="button"
        className={styles.pick}
        data-testid="chamber-card-turn-cancel"
        onClick={onCancel}
      >
        {t('chamber.turn.cancel')}
      </button>
    </>
  );
}

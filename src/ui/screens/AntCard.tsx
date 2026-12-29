import type { SelectionController } from '@application/controllers/SelectionController';
import {
  ANT_NAME_MAX_LENGTH,
  type AntCardModel,
  type AntCardViewModel,
} from '@application/presenters/AntCardPresenter';
import type { ViewModelSource } from '@application/presenters/ViewModelSource';
import { type FormEvent, type KeyboardEvent, useEffect, useState } from 'react';
import { ObservationFact } from '../components/ObservationFact';
import { Stamp } from '../components/Stamp';
import { useKey } from '../hooks/useKey';
import { useTouch } from '../hooks/useTouch';
import { useViewModel } from '../hooks/useViewModel';
import { formatInteger } from '../i18n/format';
import { t } from '../i18n/t';
import { reasonSentence } from '../reasonSentence';
import styles from './AntCard.module.css';
import { AntLifeStory } from './AntLifeStory';

export interface AntCardProps {
  readonly card: ViewModelSource<AntCardViewModel>;
  readonly selection: SelectionController;
  /** Gets into the ant (M9-02). */
  readonly onTake: () => void;
}

const DAYS_PER_YEAR = 365;

/**
 * The picked ant's journal card (M1-03): its name (click to rename), caste, age, what it is
 * doing and its life story (M2-03). Esc or the close mark lets go of it; "Kövesd" follows it
 * again after a drag. The card of an ant that is gone is its memorial: nothing to rename or
 * follow.
 */
export function AntCard({ card: source, selection, onTake }: AntCardProps) {
  const { card, following, observed } = useViewModel(source);
  useEffect(() => {
    if (!card) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) selection.clear();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, selection]);
  const touch = useTouch();
  if (!card) return null;
  return (
    <section
      className={styles.card}
      aria-label={t('antCard.label')}
      data-testid="ant-card"
      data-gone={card.gone !== null}
    >
      <button
        type="button"
        className={styles.close}
        aria-label={t('antCard.close')}
        title={t('antCard.close')}
        onClick={() => selection.clear()}
      >
        ×
      </button>
      <div className={styles.nameRow}>
        {card.gone ? (
          <h2 className={styles.name} data-testid="ant-card-name">
            {card.name}
          </h2>
        ) : (
          <AntName key={card.id} name={card.name} onRename={(name) => selection.rename(name)} />
        )}
        <FavouriteStar card={card} selection={selection} />
      </div>
      <p className={styles.entry} data-testid="ant-card-entry">
        {card.gone ? farewell(card, card.gone) : entry(card)}
      </p>
      {!card.gone && card.reason && (
        <p className={styles.entry} data-testid="ant-card-reason">
          {reasonSentence(card.reason)}
        </p>
      )}
      {!card.gone && card.biggerPercent > 0 && (
        <p className={styles.entry} data-testid="ant-card-bigger">
          {t(card.soldier ? 'antCard.soldier' : 'antCard.bigger', {
            percent: formatInteger(card.biggerPercent),
          })}
        </p>
      )}
      {observed && (
        <section className={styles.observed} aria-live="polite" data-testid="ant-card-observed">
          <h3 className={styles.observedTitle}>
            {t('observations.card.title')} {t(`observations.what.${observed}`)}
          </h3>
          <ObservationFact id={observed} />
        </section>
      )}
      <AntLifeStory card={card} />
      <div className={styles.actions}>
        {/* Riding her takes a mouse and a keyboard yet (M8-16). */}
        {!touch && !card.gone && card.caste !== 'queen' && <TakeButton onTake={onTake} />}
        <Actions gone={card.gone !== null} following={following} selection={selection} />
      </div>
    </section>
  );
}

/** Into her eye (M9-02). */
function TakeButton({ onTake }: { onTake: () => void }) {
  useKey('i', onTake);
  return (
    <button
      type="button"
      className={styles.follow}
      title={t('antMode.takeHint')}
      data-testid="ant-card-take"
      onClick={onTake}
    >
      {t('antMode.take')}
    </button>
  );
}

/** The star (M2-07d): given or taken away; a memory shows the one it had. */
function FavouriteStar(props: { card: AntCardModel; selection: SelectionController }) {
  const { card, selection } = props;
  if (card.gone) {
    return card.favourite ? (
      <span className={styles.star} data-on="true" title={t('favourites.memory')}>
        ★
      </span>
    ) : null;
  }
  const hint = card.favourite
    ? t('favourites.unstar')
    : card.canStar
      ? t('favourites.star')
      : t('favourites.full');
  return (
    <button
      type="button"
      className={styles.star}
      data-on={card.favourite}
      aria-pressed={card.favourite}
      aria-label={hint}
      title={hint}
      disabled={!card.canStar}
      onClick={() => selection.star(!card.favourite)}
      data-testid="ant-card-star"
    >
      {card.favourite ? '★' : '☆'}
    </button>
  );
}

/** A memorial's stamp; for a living ant whether the camera follows it, or the button for it. */
function Actions(props: { gone: boolean; following: boolean; selection: SelectionController }) {
  if (props.gone) {
    return <Stamp text={t('antCard.memorial')} title={t('antCard.memorialHint')} />;
  }
  if (props.following) {
    return <Stamp text={t('antCard.following')} title={t('antCard.followingHint')} />;
  }
  return (
    <button
      type="button"
      className={styles.follow}
      title={t('antCard.followHint')}
      data-testid="ant-card-follow"
      onClick={() => props.selection.follow()}
    >
      {t('antCard.follow')}
    </button>
  );
}

/** The name, and a field in its place while renaming. */
function AntName(props: { name: string; onRename: (name: string) => void }) {
  const { name, onRename } = props;
  const [draft, setDraft] = useState<string | null>(null);
  // The new name shows at once, until the model's name changes (it took the new one).
  const [sent, setSent] = useState<{ readonly to: string; readonly over: string } | null>(null);
  const shown = sent && sent.over === name ? sent.to : name;

  const finish = () => {
    const next = draft?.trim() ?? '';
    setDraft(null);
    if (next.length > 0 && next !== shown) {
      setSent({ to: next, over: name });
      onRename(next);
    }
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    finish();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      // Cancels the edit only; the card stays open.
      event.preventDefault();
      event.nativeEvent.preventDefault();
      setDraft(null);
    }
  };

  if (draft !== null) {
    return (
      <form className={styles.nameForm} onSubmit={onSubmit}>
        <input
          className={styles.nameField}
          aria-label={t('antCard.renameField')}
          data-testid="ant-card-name-field"
          value={draft}
          maxLength={ANT_NAME_MAX_LENGTH}
          // biome-ignore lint/a11y/noAutofocus: the field opens on the player's click
          autoFocus
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={finish}
        />
      </form>
    );
  }
  return (
    <h2 className={styles.name}>
      <button
        type="button"
        className={styles.nameButton}
        title={t('antCard.rename')}
        data-testid="ant-card-name"
        onClick={() => setDraft(shown)}
      >
        {shown}
        <span className={styles.pencil} aria-hidden="true">
          ✎
        </span>
      </button>
    </h2>
  );
}

/** A memorial's line: "dolgozó, 31 napot élt. Megöregedett, és elpusztult (3 napja)." */
function farewell(card: AntCardModel, gone: NonNullable<AntCardModel['gone']>): string {
  const lived =
    card.ageDays < 1
      ? t('antCard.gone.lived.new')
      : card.ageDays < DAYS_PER_YEAR
        ? t('antCard.gone.lived.days', { days: formatInteger(card.ageDays) })
        : t('antCard.gone.lived.years', {
            years: formatInteger(Math.floor(card.ageDays / DAYS_PER_YEAR)),
          });
  const ago =
    gone.daysAgo < 1
      ? t('antCard.gone.ago.today')
      : t('antCard.gone.ago.days', { days: formatInteger(gone.daysAgo) });
  return t(`antCard.gone.${gone.cause}`, { caste: t(`antCard.caste.${card.caste}`), lived, ago });
}

/** "dolgozó, 4 napos, épp pihen a fiókakamrában." */
function entry(card: AntCardModel): string {
  const caste = t(`antCard.caste.${card.soldier ? 'soldier' : card.caste}`);
  const age =
    card.ageDays < 1
      ? t('antCard.ageNew')
      : card.ageDays < DAYS_PER_YEAR
        ? t('antCard.ageDays', { days: formatInteger(card.ageDays) })
        : t('antCard.ageYears', { years: formatInteger(Math.floor(card.ageDays / DAYS_PER_YEAR)) });
  if (card.activity === null || card.place === null) {
    return t('antCard.entryIdle', { caste, age });
  }
  const place = t(`antCard.place.${card.place}`);
  return t('antCard.entry', { caste, age, doing: doing(card, place) });
}

/** What the ant is doing, with the food it is busy with. */
function doing(card: AntCardModel, place: string): string {
  const food = card.food ?? 'any';
  switch (card.activity) {
    case 'toFood':
      return t(`antCard.toFood.${food}`);
    case 'gathering':
      return t(`antCard.gathering.${food}`);
    case 'carrying':
      return t(`antCard.carrying.${food}`);
    case 'carryingBrood':
      return t(`antCard.carryingBrood.${card.young ?? 'any'}`);
    case null:
      return '';
    default:
      return t(`antCard.doing.${card.activity}`, { place });
  }
}

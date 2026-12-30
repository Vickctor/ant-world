import {
  ANT_NAME_MAX_LENGTH,
  CALENDAR_MODES,
  type CalendarMode,
  COLONY_NAME_MAX_LENGTH,
  DIFFICULTY_IDS,
  type DifficultyId,
  isAntName,
  isColonyName,
  type NameOffers,
  type NewGameChoice,
} from '@application/newGame';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { t } from '../i18n/t';
import styles from './NewGameDialog.module.css';

export interface NewGameDialogProps {
  /** Offers kind names; the player may ask for another, or write their own. */
  readonly names: NameOffers;
  /** The mode marked at first. */
  readonly difficulty: DifficultyId;
  readonly onStart: (choice: NewGameChoice) => void;
  /** Closes the dialog; absent where there is no colony to go back to. */
  readonly onCancel?: (() => void) | undefined;
  /** The way to a colony on another device (ADR-0169), where the player may have one. */
  readonly onSignIn?: (() => void) | undefined;
}

/**
 * The new-game dialog (M2-03, ADR-0035): the colony's and the queen's name, the mode and the
 * year (M4-01: a garden year or the real calendar), which hold for the colony's whole life.
 */
export function NewGameDialog(props: NewGameDialogProps) {
  const { names, difficulty: first, onStart, onCancel, onSignIn } = props;
  const [colony, setColony] = useState(() => names.colony());
  const [queen, setQueen] = useState(() => names.queen());
  const [difficulty, setDifficulty] = useState(first);
  const [year, setYear] = useState<CalendarMode>('garden');
  const titleId = useId();
  useEffect(() => {
    if (!onCancel) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  const colonyName = colony.trim();
  const queenName = queen.trim();
  const colonyOk = colonyName.length > 0 && isColonyName(colonyName);
  const queenOk = isAntName(queenName);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (colonyOk && queenOk) onStart({ colonyName, queenName, difficulty, year });
  };
  return (
    <div className={styles.backdrop}>
      <form
        className={styles.card}
        aria-labelledby={titleId}
        onSubmit={onSubmit}
        data-testid="new-game"
      >
        <h1 id={titleId} className={styles.title}>
          {t('newGame.title')}
        </h1>
        <p className={styles.intro}>{t('newGame.intro')}</p>
        <NameField
          label={t('newGame.colonyName')}
          value={colony}
          max={COLONY_NAME_MAX_LENGTH}
          ok={colonyOk}
          onChange={setColony}
          onAnother={() => setColony(names.colony())}
          testId="new-game-colony"
        />
        <NameField
          label={t('newGame.queenName')}
          value={queen}
          max={ANT_NAME_MAX_LENGTH}
          ok={queenOk}
          onChange={setQueen}
          onAnother={() => setQueen(names.queen())}
          testId="new-game-queen"
        />
        <DifficultyChoice value={difficulty} onChange={setDifficulty} />
        <YearChoice value={year} onChange={setYear} />
        <Actions ready={colonyOk && queenOk} onCancel={onCancel} onSignIn={onSignIn} />
      </form>
    </div>
  );
}

function Actions(props: {
  ready: boolean;
  onCancel: NewGameDialogProps['onCancel'];
  onSignIn: NewGameDialogProps['onSignIn'];
}) {
  return (
    <div className={styles.actions}>
      <button
        type="submit"
        className={styles.start}
        disabled={!props.ready}
        data-testid="new-game-start"
      >
        {t('newGame.start')}
      </button>
      {props.onCancel && (
        <button type="button" className={styles.cancel} onClick={props.onCancel}>
          {t('newGame.cancel')}
        </button>
      )}
      {props.onSignIn && (
        <button
          type="button"
          className={styles.cancel}
          onClick={props.onSignIn}
          data-testid="new-game-sign-in"
        >
          {t('cloud.haveColony')}
        </button>
      )}
    </div>
  );
}

/** A name with the button that offers another. */
function NameField(props: {
  label: string;
  value: string;
  max: number;
  ok: boolean;
  onChange: (value: string) => void;
  onAnother: () => void;
  testId: string;
}) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {props.label}
      </label>
      <div className={styles.nameRow}>
        <input
          id={id}
          className={styles.name}
          value={props.value}
          maxLength={props.max}
          aria-invalid={!props.ok}
          autoComplete="off"
          onChange={(event) => props.onChange(event.target.value)}
          data-testid={props.testId}
        />
        <button
          type="button"
          className={styles.another}
          title={t('newGame.anotherHint')}
          onClick={props.onAnother}
          data-testid={`${props.testId}-another`}
        >
          {t('newGame.another')}
        </button>
      </div>
      {!props.ok && (
        <p className={styles.problem}>{t('newGame.nameProblem', { max: props.max })}</p>
      )}
    </div>
  );
}

/** The three modes, each with what it means. */
function DifficultyChoice(props: {
  value: DifficultyId;
  onChange: (difficulty: DifficultyId) => void;
}) {
  const name = useId();
  return (
    <fieldset className={styles.modes}>
      <legend className={styles.label}>{t('newGame.difficulty')}</legend>
      {DIFFICULTY_IDS.map((id) => (
        <label key={id} className={styles.mode} data-chosen={props.value === id}>
          <input
            type="radio"
            name={name}
            checked={props.value === id}
            onChange={() => props.onChange(id)}
            data-testid={`new-game-difficulty-${id}`}
          />
          <span>
            <strong>{t(`difficulty.name.${id}`)}</strong>
            <span className={styles.about}>{t(`difficulty.about.${id}`)}</span>
          </span>
        </label>
      ))}
      <p className={styles.hint}>{t('newGame.difficultyHint')}</p>
    </fieldset>
  );
}

/** The garden year or the real calendar (M4-01), each with what it means. */
function YearChoice(props: { value: CalendarMode; onChange: (year: CalendarMode) => void }) {
  const name = useId();
  return (
    <fieldset className={styles.modes}>
      <legend className={styles.label}>{t('newGame.year')}</legend>
      {CALENDAR_MODES.map((mode) => (
        <label key={mode} className={styles.mode} data-chosen={props.value === mode}>
          <input
            type="radio"
            name={name}
            checked={props.value === mode}
            onChange={() => props.onChange(mode)}
            data-testid={`new-game-year-${mode}`}
          />
          <span>
            <strong>{t(`newGame.yearName.${mode}`)}</strong>
            <span className={styles.about}>{t(`newGame.yearAbout.${mode}`)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

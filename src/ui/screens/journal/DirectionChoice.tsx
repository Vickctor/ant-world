import type { ReactNode } from 'react';
import styles from './QueenTab.module.css';

export interface DirectionChoiceProps<T extends string> {
  /** The radio group's name, and the start of its test ids. */
  readonly name: string;
  readonly testId: string;
  readonly label: string;
  readonly options: readonly {
    readonly value: T;
    readonly label: string;
    readonly off?: boolean;
  }[];
  readonly chosen: T;
  readonly onChoose: (value: T) => void;
  /** What the choice means and what comes of it. */
  readonly children: ReactNode;
}

/** One of the player's directions for the young, on the queen's page (M8-01, ADR-0110). */
export function DirectionChoice<T extends string>(props: DirectionChoiceProps<T>) {
  const { name, testId, label, options, chosen, onChoose, children } = props;
  return (
    <fieldset className={styles.pace} data-testid={testId}>
      <legend className={styles.paceLabel}>{label}</legend>
      <div className={styles.paces}>
        {options.map((option) => (
          <label
            key={option.value}
            className={styles.paceOption}
            data-on={option.value === chosen}
            data-off={option.off ?? false}
          >
            <input
              type="radio"
              name={name}
              checked={option.value === chosen}
              disabled={option.off}
              onChange={() => onChoose(option.value)}
              data-testid={`${testId}-${option.value}`}
            />
            {option.label}
          </label>
        ))}
      </div>
      <p className={styles.hint} data-testid={`${testId}-hint`}>
        {children}
      </p>
    </fieldset>
  );
}

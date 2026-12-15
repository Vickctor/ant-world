import { useState } from 'react';
import styles from './SavesPage.module.css';

export interface ConfirmTwiceProps {
  /** The button that starts asking. */
  readonly label: string;
  readonly first: string;
  readonly second: string;
  readonly yes: string;
  readonly finalYes: string;
  readonly no: string;
  readonly disabled?: boolean;
  readonly onConfirm: () => void;
  /** `<id>`, `<id>-yes` and `<id>-confirm` for the tests. */
  readonly testId: string;
}

/**
 * A button that changes the colony being played (M2-04): it asks twice, like the new colony
 * (ADR-0035, ADR-0036). "Mégse" at either question puts the button back.
 */
export function ConfirmTwice(props: ConfirmTwiceProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  if (step === 0) {
    return (
      <button
        type="button"
        className={styles.button}
        disabled={props.disabled}
        onClick={() => setStep(1)}
        data-testid={props.testId}
      >
        {props.label}
      </button>
    );
  }
  const last = step === 2;
  return (
    <div className={styles.confirm} role="alert" data-testid={`${props.testId}-confirm`}>
      <p className={styles.question}>{last ? props.second : props.first}</p>
      <button
        type="button"
        className={styles.button}
        disabled={props.disabled}
        onClick={() => (last ? props.onConfirm() : setStep(2))}
        data-testid={`${props.testId}-yes`}
      >
        {last ? props.finalYes : props.yes}
      </button>{' '}
      <button type="button" className={styles.link} onClick={() => setStep(0)}>
        {props.no}
      </button>
    </div>
  );
}

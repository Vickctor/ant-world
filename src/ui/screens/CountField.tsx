import { type KeyboardEvent, useRef, useState } from 'react';

/**
 * A whole number between two arrows that can be typed over (MS-01c): Enter or leaving the field
 * takes it, Esc or an empty field keeps the old one. The caller limits it to what there is.
 */
export function CountField(props: {
  value: number;
  label: string;
  className: string | undefined;
  testId: string;
  onCount: (count: number) => void;
}) {
  const { value, label, className, testId, onCount } = props;
  /** What is being typed; null while the field shows the value. */
  const [draft, setDraft] = useState<string | null>(null);
  const dropped = useRef(false);
  const take = () => {
    if (draft && !dropped.current) onCount(Number(draft));
    dropped.current = false;
    setDraft(null);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    // Esc drops the number only, not the panel around it.
    event.stopPropagation();
    dropped.current = event.key === 'Escape';
    event.currentTarget.blur();
  };
  return (
    <input
      className={className}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      maxLength={4}
      aria-label={label}
      title={label}
      value={draft ?? String(value)}
      data-testid={testId}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.currentTarget.value.replace(/\D/g, ''))}
      onKeyDown={onKeyDown}
      onBlur={take}
    />
  );
}

import { useTouch } from '../../hooks/useTouch';
import { t } from '../../i18n/t';
import { CommandGlyph } from './CommandGlyph';
import styles from './CommandGrid.module.css';
import type { CommandIcon } from './commandIcons';

/** One button of the grid. */
export interface Command {
  readonly label: string;
  readonly hint: string;
  readonly icon: CommandIcon;
  readonly testId: string;
  readonly onClick: () => void;
  readonly key?: string;
  readonly pressed?: boolean;
  readonly disabled?: boolean;
  /** The bottom row's emergencies, red; `hot` while the colony is in danger. */
  readonly tone?: 'danger' | 'hot';
}

export interface CommandGridProps {
  readonly commands: readonly Command[];
  /** The self-closing entrance's switch beside „Bejárat lezárása”; omitted while locked. */
  readonly auto?: { readonly on: boolean; readonly onToggle: () => void };
}

/**
 * The console's commands (ADR-0105): three by three, the bottom row the three emergencies. The
 * key of a command stands in its corner; the keys themselves are bound where the actions are.
 */
export function CommandGrid({ commands, auto }: CommandGridProps) {
  return (
    <section
      className={styles.grid}
      aria-label={t('layout.console.commands')}
      data-testid="actions"
    >
      {commands.map((command) => (
        <CommandButton key={command.testId} command={command} />
      ))}
      {auto && (
        <label className={styles.auto} title={t('layout.cmd.autoHint')}>
          <input
            type="checkbox"
            checked={auto.on}
            onChange={auto.onToggle}
            data-testid="auto-seal-toggle"
          />
          {t('layout.cmd.auto')}
        </label>
      )}
    </section>
  );
}

function CommandButton({ command }: { command: Command }) {
  const touch = useTouch();
  const hint =
    command.key && !touch
      ? `${command.hint} (${t('layout.cmd.key', { key: command.key })})`
      : command.hint;
  return (
    <button
      type="button"
      className={styles.button}
      data-tone={command.tone}
      aria-pressed={command.pressed}
      disabled={command.disabled}
      title={hint}
      data-testid={command.testId}
      onClick={command.onClick}
    >
      <CommandGlyph icon={command.icon} size={24} />
      <span className={styles.label}>{command.label}</span>
      {command.key && (
        <span className={styles.key} aria-hidden="true">
          {command.key}
        </span>
      )}
    </button>
  );
}
